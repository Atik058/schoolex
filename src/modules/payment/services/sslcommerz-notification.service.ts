import "server-only";

import type { PrismaClient } from "@/generated/prisma/client";

import { finalizeAdmissionAfterPayment } from "@/src/modules/admission/repositories/admission-finalization.repository";
import type { PaymentProvider } from "../providers/payment-provider.types";
import {
  findPaymentByProviderReference,
  recordNonFinalPaymentStatus,
} from "../repositories/payment.repository";
import {
  PaymentServiceError,
  verifyPaymentForFinalizationService,
} from "./payment.service";
import { logPaymentEvent } from "./payment-logger";
import {
  buildSSLCommerzStatusRedirectUrl,
  parseSSLCommerzFormData,
  sslcommerzCallbackPayloadSchema,
  type SSLCommerzCallbackPayload,
} from "./sslcommerz-callback.utils";

export {
  buildSSLCommerzStatusRedirectUrl,
  parseSSLCommerzFormData,
  sslcommerzCallbackPayloadSchema,
  type SSLCommerzCallbackPayload,
};

// -----------------------------------------------------------------------------
// RESULT TYPES
// -----------------------------------------------------------------------------

export type SSLCommerzNotificationOutcome =
  | "finalized"
  | "already_finalized"
  | "duplicate_charge"
  | "marked_failed"
  | "marked_cancelled"
  | "ignored_non_final"
  | "payment_not_found"
  | "verification_failed"
  | "provider_error";

export type SSLCommerzNotificationResult = {
  outcome: SSLCommerzNotificationOutcome;
  httpStatus: 200 | 400 | 502;
  message: string;
};

export type SSLCommerzNotificationOptions = {
  repositoryClient?: PrismaClient;
  providerOverride?: PaymentProvider;
};

// -----------------------------------------------------------------------------
// AUTHORITATIVE IPN HANDLER
// -----------------------------------------------------------------------------

export async function handleSSLCommerzIpnService(
  payload: SSLCommerzCallbackPayload,
  options: SSLCommerzNotificationOptions = {},
): Promise<SSLCommerzNotificationResult> {
  const { repositoryClient, providerOverride } = options;
  const incomingStatus = payload.status?.toUpperCase();

  const payment = await findPaymentByProviderReference(
    payload.tran_id,
    repositoryClient,
  );

  if (!payment) {
    logPaymentEvent("warn", {
      event: "ipn_payment_not_found",
      gateway: "SSLCOMMERZ",
      tran_id: payload.tran_id,
      val_id: payload.val_id,
      outcome: "payment_not_found",
    });

    return {
      outcome: "payment_not_found",
      httpStatus: 200,
      message: "Notification received.",
    };
  }

  if (payment.gateway !== "SSLCOMMERZ") {
    logPaymentEvent("warn", {
      event: "verification_failed",
      paymentId: payment.id,
      applicationId: payment.applicationId,
      gateway: payment.gateway,
      tran_id: payload.tran_id,
      outcome: "gateway_mismatch",
    });

    return {
      outcome: "verification_failed",
      httpStatus: 400,
      message: "Payment verification failed.",
    };
  }

  logPaymentEvent("info", {
    event: "ipn_received",
    paymentId: payment.id,
    applicationId: payment.applicationId,
    gateway: payment.gateway,
    tran_id: payload.tran_id,
    val_id: payload.val_id,
    previousStatus: payment.status,
    outcome: incomingStatus ?? "UNKNOWN",
  });

  // Fast-path idempotent handling for already-processed notifications.
  if (
    payment.status === "PAID" &&
    payment.application.status === "PAYMENT_COMPLETED"
  ) {
    logPaymentEvent("info", {
      event: "ipn_ignored",
      paymentId: payment.id,
      applicationId: payment.applicationId,
      gateway: payment.gateway,
      tran_id: payload.tran_id,
      val_id: payload.val_id,
      previousStatus: payment.status,
      newStatus: payment.status,
      outcome: "already_finalized",
    });

    return {
      outcome: "already_finalized",
      httpStatus: 200,
      message: "Payment already processed.",
    };
  }

  if (payment.status === "REFUND_PENDING") {
    logPaymentEvent("info", {
      event: "ipn_ignored",
      paymentId: payment.id,
      applicationId: payment.applicationId,
      gateway: payment.gateway,
      tran_id: payload.tran_id,
      val_id: payload.val_id,
      previousStatus: payment.status,
      newStatus: payment.status,
      outcome: "duplicate_charge",
    });

    return {
      outcome: "duplicate_charge",
      httpStatus: 200,
      message: "Payment already recorded for review.",
    };
  }

  if (
    payment.status === "REFUNDED" ||
    payment.status === "FAILED" ||
    payment.status === "CANCELLED"
  ) {
    logPaymentEvent("info", {
      event: "ipn_ignored",
      paymentId: payment.id,
      applicationId: payment.applicationId,
      gateway: payment.gateway,
      tran_id: payload.tran_id,
      val_id: payload.val_id,
      previousStatus: payment.status,
      newStatus: payment.status,
      outcome: "ignored_non_final",
    });

    return {
      outcome: "ignored_non_final",
      httpStatus: 200,
      message: "Notification ignored for terminal payment state.",
    };
  }

  // Always verify server-side with SSLCOMMERZ; never trust incoming status alone.
  let verification: Awaited<
    ReturnType<typeof verifyPaymentForFinalizationService>
  >;

  try {
    verification = await verifyPaymentForFinalizationService(
      payment.id,
      repositoryClient,
      providerOverride,
      {
        validationId: payload.val_id,
        callbackContext: {
          status: incomingStatus,
          bank_tran_id: payload.bank_tran_id,
        },
      },
    );
  } catch (error) {
    if (error instanceof PaymentServiceError) {
      if (
        error.code === "PAYMENT_VERIFICATION_FAILED" &&
        (incomingStatus === "FAILED" || incomingStatus === "CANCELLED")
      ) {
        const nonFinalStatus =
          incomingStatus === "CANCELLED" ? "CANCELLED" : "FAILED";

        const update = await recordNonFinalPaymentStatus(
          {
            paymentId: payment.id,
            status: nonFinalStatus,
            responseCode: incomingStatus,
          },
          repositoryClient,
        );

        return {
          outcome: update.updated
            ? nonFinalStatus === "CANCELLED"
              ? "marked_cancelled"
              : "marked_failed"
            : "ignored_non_final",
          httpStatus: 200,
          message: "Notification processed.",
        };
      }

      logPaymentEvent("warn", {
        event: "verification_failed",
        paymentId: payment.id,
        applicationId: payment.applicationId,
        gateway: payment.gateway,
        tran_id: payload.tran_id,
        val_id: payload.val_id,
        previousStatus: payment.status,
        code: error.code,
        outcome: "verification_failed",
        reason: error.message,
        metadata: { incomingStatus },
      });

      return {
        outcome: "verification_failed",
        httpStatus: 400,
        message: "Payment verification failed.",
      };
    }

    logPaymentEvent("error", {
      event: "verification_failed",
      paymentId: payment.id,
      applicationId: payment.applicationId,
      gateway: payment.gateway,
      tran_id: payload.tran_id,
      val_id: payload.val_id,
      previousStatus: payment.status,
      outcome: "provider_error",
      reason: error instanceof Error ? error.message : "Unknown error",
    });

    return {
      outcome: "provider_error",
      httpStatus: 502,
      message: "Unable to verify payment right now.",
    };
  }

  logPaymentEvent("info", {
    event: "verification_succeeded",
    paymentId: verification.paymentId,
    applicationId: payment.applicationId,
    gateway: payment.gateway,
    tran_id: verification.providerReference,
    val_id: verification.validationId,
    previousStatus: payment.status,
    outcome: verification.responseCode,
  });

  const finalized = await finalizeAdmissionAfterPayment(
    {
      paymentId: verification.paymentId,
      applicationId: payment.applicationId,
      providerReference: verification.providerReference,
      providerTransactionId: verification.providerTransactionId,
      responseCode: verification.responseCode,
      validationId: verification.validationId,
      bankTranId: verification.bankTranId,
    },
    repositoryClient,
  );

  if (finalized.duplicateCharge) {
    logPaymentEvent("warn", {
      event: "duplicate_charge_detected",
      paymentId: finalized.paymentId,
      applicationId: finalized.applicationId,
      gateway: payment.gateway,
      tran_id: payload.tran_id,
      val_id: verification.validationId,
      previousStatus: payment.status,
      newStatus: "REFUND_PENDING",
      outcome: "duplicate_charge",
    });

    return {
      outcome: "duplicate_charge",
      httpStatus: 200,
      message: "Duplicate verified charge recorded for manual review.",
    };
  }

  if (finalized.alreadyFinalized) {
    logPaymentEvent("info", {
      event: "admission_finalized",
      paymentId: finalized.paymentId,
      applicationId: finalized.applicationId,
      gateway: payment.gateway,
      tran_id: payload.tran_id,
      val_id: verification.validationId,
      previousStatus: payment.status,
      newStatus: "PAID",
      outcome: "already_finalized",
    });

    return {
      outcome: "already_finalized",
      httpStatus: 200,
      message: "Payment already processed.",
    };
  }

  logPaymentEvent("info", {
    event: "admission_finalized",
    paymentId: finalized.paymentId,
    applicationId: finalized.applicationId,
    gateway: payment.gateway,
    tran_id: payload.tran_id,
    val_id: verification.validationId,
    previousStatus: payment.status,
    newStatus: "PAID",
    outcome: "finalized",
  });

  return {
    outcome: "finalized",
    httpStatus: 200,
    message: "Payment verified and admission finalized.",
  };
}

// -----------------------------------------------------------------------------
// BROWSER RETURN CALLBACK HELPER (SUCCESS)
// -----------------------------------------------------------------------------

export async function handleSSLCommerzSuccessCallbackService(
  formData: FormData,
  options: SSLCommerzNotificationOptions = {},
): Promise<SSLCommerzNotificationResult | null> {
  const parsed = parseSSLCommerzFormData(formData);

  if (!parsed.success) {
    logPaymentEvent("warn", {
      event: "callback_error",
      gateway: "SSLCOMMERZ",
      outcome: "invalid_payload",
      reason: "Invalid success callback payload",
    });
    return null;
  }

  // Only attempt server-side verification if a val_id or tran_id is present.
  // Never treat the browser redirect itself as proof of payment.
  try {
    return await handleSSLCommerzIpnService(parsed.data, options);
  } catch (error) {
    logPaymentEvent("error", {
      event: "callback_error",
      gateway: "SSLCOMMERZ",
      tran_id: parsed.data.tran_id,
      val_id: parsed.data.val_id,
      outcome: "verification_attempt_failed",
      reason: error instanceof Error ? error.message : "Unknown error",
    });

    return null;
  }
}

