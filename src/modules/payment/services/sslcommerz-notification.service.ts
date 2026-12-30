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
    console.warn("[sslcommerz-ipn] Payment record not found", {
      tranId: payload.tran_id,
      valId: payload.val_id,
    });

    return {
      outcome: "payment_not_found",
      httpStatus: 200,
      message: "Notification received.",
    };
  }

  if (payment.gateway !== "SSLCOMMERZ") {
    console.warn("[sslcommerz-ipn] Payment gateway mismatch", {
      paymentId: payment.id,
      gateway: payment.gateway,
      tranId: payload.tran_id,
    });

    return {
      outcome: "verification_failed",
      httpStatus: 400,
      message: "Payment verification failed.",
    };
  }

  // Fast-path idempotent handling for already-processed notifications.
  if (
    payment.status === "PAID" &&
    payment.application.status === "PAYMENT_COMPLETED"
  ) {
    return {
      outcome: "already_finalized",
      httpStatus: 200,
      message: "Payment already processed.",
    };
  }

  if (payment.status === "REFUND_PENDING") {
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

      console.warn("[sslcommerz-ipn] Server-side verification rejected", {
        paymentId: payment.id,
        tranId: payload.tran_id,
        valId: payload.val_id,
        code: error.code,
        incomingStatus,
      });

      return {
        outcome: "verification_failed",
        httpStatus: 400,
        message: "Payment verification failed.",
      };
    }

    console.error("[sslcommerz-ipn] Provider verification request failed", {
      paymentId: payment.id,
      tranId: payload.tran_id,
      valId: payload.val_id,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return {
      outcome: "provider_error",
      httpStatus: 502,
      message: "Unable to verify payment right now.",
    };
  }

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
    console.warn("[sslcommerz-ipn] Duplicate verified charge recorded", {
      paymentId: finalized.paymentId,
      applicationId: finalized.applicationId,
      tranId: payload.tran_id,
      valId: verification.validationId,
    });

    return {
      outcome: "duplicate_charge",
      httpStatus: 200,
      message: "Duplicate verified charge recorded for manual review.",
    };
  }

  if (finalized.alreadyFinalized) {
    return {
      outcome: "already_finalized",
      httpStatus: 200,
      message: "Payment already processed.",
    };
  }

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
    console.warn("[sslcommerz-success] Invalid callback payload");
    return null;
  }

  // Only attempt server-side verification if a val_id or tran_id is present.
  // Never treat the browser redirect itself as proof of payment.
  try {
    return await handleSSLCommerzIpnService(parsed.data, options);
  } catch (error) {
    console.error("[sslcommerz-success] Verification attempt failed", {
      tranId: parsed.data.tran_id,
      valId: parsed.data.val_id,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return null;
  }
}

