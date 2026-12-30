import "server-only";

import { Prisma, type PrismaClient } from "@/generated/prisma/client";

import { finalizeAdmissionAfterPayment } from "@/src/modules/admission/repositories/admission-finalization.repository";

import type { PaymentProvider } from "../providers/payment-provider.types";
import {
  findPaymentForAdminAction,
  markPaymentAsRefunded,
} from "../repositories/payment.repository";
import {
  formatRefundAuditNote,
  getAdminPaymentAttentionState,
} from "./admin-payment.utils";
import {
  PaymentServiceError,
  verifyPaymentForFinalizationService,
} from "./payment.service";
import { logPaymentEvent } from "./payment-logger";

export type AdminPaymentServiceErrorCode =
  | "PAYMENT_NOT_FOUND"
  | "PAYMENT_APPLICATION_MISMATCH"
  | "PAYMENT_NOT_REVERIFIABLE"
  | "PAYMENT_PROVIDER_MISMATCH"
  | "PAYMENT_REFERENCE_MISSING"
  | "PAYMENT_VERIFICATION_FAILED"
  | "PAYMENT_NOT_REFUND_PENDING"
  | "INVALID_REFUND_AMOUNT"
  | "INVALID_REFUND_REFERENCE";

export class AdminPaymentServiceError extends Error {
  constructor(
    public readonly code: AdminPaymentServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AdminPaymentServiceError";
  }
}

export async function reverifyAdminAdmissionPaymentService(
  input: {
    applicationId: string;
    paymentId: string;
  },
  options?: {
    repositoryClient?: PrismaClient;
    providerOverride?: PaymentProvider;
  },
) {
  const repositoryClient = options?.repositoryClient;
  const providerOverride = options?.providerOverride;

  const payment = await findPaymentForAdminAction(
    input.paymentId,
    repositoryClient,
  );

  if (!payment) {
    throw new AdminPaymentServiceError(
      "PAYMENT_NOT_FOUND",
      "Payment record was not found.",
    );
  }

  if (payment.applicationId !== input.applicationId) {
    throw new AdminPaymentServiceError(
      "PAYMENT_APPLICATION_MISMATCH",
      "Payment does not belong to this admission application.",
    );
  }

  if (payment.gateway !== "SSLCOMMERZ") {
    throw new AdminPaymentServiceError(
      "PAYMENT_PROVIDER_MISMATCH",
      "Only SSLCOMMERZ payments can be re-verified with SSLCOMMERZ.",
    );
  }

  if (!payment.providerReference) {
    throw new AdminPaymentServiceError(
      "PAYMENT_REFERENCE_MISSING",
      "Payment provider reference (tran_id) is missing.",
    );
  }

  const attention = getAdminPaymentAttentionState(
    payment,
    payment.application.status,
  );

  if (!attention.canReverify) {
    throw new AdminPaymentServiceError(
      "PAYMENT_NOT_REVERIFIABLE",
      "This payment is not in a re-verifiable state.",
    );
  }

  let verified: Awaited<ReturnType<typeof verifyPaymentForFinalizationService>>;

  try {
    verified = await verifyPaymentForFinalizationService(
      payment.id,
      repositoryClient,
      providerOverride,
      {
        validationId: payment.validationId ?? undefined,
      },
    );
  } catch (error) {
    if (error instanceof PaymentServiceError) {
      if (error.code === "PAYMENT_PROVIDER_MISMATCH") {
        throw new AdminPaymentServiceError(
          "PAYMENT_PROVIDER_MISMATCH",
          error.message,
        );
      }

      if (error.code === "PAYMENT_REFERENCE_MISSING") {
        throw new AdminPaymentServiceError(
          "PAYMENT_REFERENCE_MISSING",
          error.message,
        );
      }

      if (error.code === "PAYMENT_NOT_PAYABLE") {
        throw new AdminPaymentServiceError(
          "PAYMENT_NOT_REVERIFIABLE",
          error.message,
        );
      }

      logPaymentEvent("warn", {
        event: "admin_reverify_failed",
        paymentId: payment.id,
        applicationId: payment.applicationId,
        gateway: payment.gateway,
        tran_id: payment.providerReference,
        previousStatus: payment.status,
        code: error.code,
        outcome: "verification_failed",
        reason: error.message,
      });

      throw new AdminPaymentServiceError(
        "PAYMENT_VERIFICATION_FAILED",
        error.message,
      );
    }

    throw error;
  }

  const finalization = await finalizeAdmissionAfterPayment(
    {
      paymentId: verified.paymentId,
      applicationId: payment.applicationId,
      providerReference: verified.providerReference,
      providerTransactionId: verified.providerTransactionId,
      responseCode: verified.responseCode,
      validationId: verified.validationId,
      bankTranId: verified.bankTranId,
    },
    repositoryClient,
  );

  const message = finalization.duplicateCharge
    ? "Payment verified as a duplicate charge and marked REFUND_PENDING for manual refund."
    : finalization.alreadyFinalized
      ? "Payment is verified and this admission is already finalized."
      : "Payment verified with SSLCOMMERZ and admission finalized.";

  logPaymentEvent(finalization.duplicateCharge ? "warn" : "info", {
    event: finalization.duplicateCharge
      ? "duplicate_charge_detected"
      : "admin_reverify_succeeded",
    paymentId: finalization.paymentId,
    applicationId: finalization.applicationId,
    gateway: payment.gateway,
    tran_id: verified.providerReference,
    val_id: verified.validationId,
    previousStatus: payment.status,
    newStatus: finalization.duplicateCharge ? "REFUND_PENDING" : "PAID",
    outcome: finalization.duplicateCharge
      ? "duplicate_charge"
      : finalization.alreadyFinalized
        ? "already_finalized"
        : "finalized",
  });

  return {
    paymentId: finalization.paymentId,
    applicationId: finalization.applicationId,
    status: finalization.duplicateCharge ? "REFUND_PENDING" : "PAID",
    alreadyFinalized: finalization.alreadyFinalized,
    duplicateCharge: finalization.duplicateCharge,
    message,
  };
}

export async function resolveAdminManualRefundService(
  input: {
    applicationId: string;
    paymentId: string;
    refundReference: string;
    refundAmount: string;
    auditNote?: string;
  },
  admin: {
    id: string;
    username: string;
  },
  repositoryClient?: PrismaClient,
) {
  const refundReference = input.refundReference.trim();

  if (!refundReference || refundReference.length > 100) {
    throw new AdminPaymentServiceError(
      "INVALID_REFUND_REFERENCE",
      "A valid refund reference (1–100 characters) is required.",
    );
  }

  let refundAmount: Prisma.Decimal;
  try {
    refundAmount = new Prisma.Decimal(input.refundAmount.trim());
  } catch {
    throw new AdminPaymentServiceError(
      "INVALID_REFUND_AMOUNT",
      "Refund amount must be a valid decimal value.",
    );
  }

  if (
    !refundAmount.isFinite() ||
    refundAmount.lte(0) ||
    refundAmount.decimalPlaces() > 2
  ) {
    throw new AdminPaymentServiceError(
      "INVALID_REFUND_AMOUNT",
      "Refund amount must be greater than zero with up to 2 decimal places.",
    );
  }

  const existing = await findPaymentForAdminAction(
    input.paymentId,
    repositoryClient,
  );

  if (!existing) {
    throw new AdminPaymentServiceError(
      "PAYMENT_NOT_FOUND",
      "Payment record was not found.",
    );
  }

  if (existing.applicationId !== input.applicationId) {
    throw new AdminPaymentServiceError(
      "PAYMENT_APPLICATION_MISMATCH",
      "Payment does not belong to this admission application.",
    );
  }

  if (existing.status !== "REFUND_PENDING") {
    throw new AdminPaymentServiceError(
      "PAYMENT_NOT_REFUND_PENDING",
      "Only payments with status REFUND_PENDING can be marked as REFUNDED.",
    );
  }

  if (refundAmount.gt(existing.amount)) {
    throw new AdminPaymentServiceError(
      "INVALID_REFUND_AMOUNT",
      `Refund amount cannot exceed the payment amount (${existing.currency} ${existing.amount.toFixed(2)}).`,
    );
  }

  const refundedAt = new Date();
  const formattedAmount = refundAmount.toFixed(2);
  const auditNote = formatRefundAuditNote(existing.checkoutLastError, {
    actorLabel: admin.username,
    adminId: admin.id,
    refundReference,
    currency: existing.currency,
    refundAmount: formattedAmount,
    refundedAt,
    note: input.auditNote,
  });

  const result = await markPaymentAsRefunded(
    {
      paymentId: input.paymentId,
      applicationId: input.applicationId,
      refundReference,
      refundAmount,
      refundedAt,
      auditNote,
    },
    repositoryClient,
  );

  if (result.kind === "not_found") {
    throw new AdminPaymentServiceError(
      "PAYMENT_NOT_FOUND",
      "Payment record was not found.",
    );
  }

  if (result.kind === "application_mismatch") {
    throw new AdminPaymentServiceError(
      "PAYMENT_APPLICATION_MISMATCH",
      "Payment does not belong to this admission application.",
    );
  }

  if (result.kind === "invalid_status") {
    throw new AdminPaymentServiceError(
      "PAYMENT_NOT_REFUND_PENDING",
      "Only payments with status REFUND_PENDING can be marked as REFUNDED.",
    );
  }

  if (result.kind === "amount_exceeds_payment") {
    throw new AdminPaymentServiceError(
      "INVALID_REFUND_AMOUNT",
      `Refund amount cannot exceed the payment amount (${existing.currency} ${result.paymentAmount.toFixed(2)}).`,
    );
  }

  logPaymentEvent("info", {
    event: "manual_refund_recorded",
    paymentId: result.payment.id,
    applicationId: result.payment.applicationId,
    gateway: existing.gateway,
    tran_id: existing.providerReference ?? undefined,
    previousStatus: existing.status,
    newStatus: result.payment.status,
    outcome: "refunded",
    metadata: {
      refundReference,
      refundAmount: formattedAmount,
      currency: existing.currency,
      adminId: admin.id,
    },
  });

  return {
    paymentId: result.payment.id,
    applicationId: result.payment.applicationId,
    status: result.payment.status,
    refundReference,
    refundAmount: formattedAmount,
    refundedAt,
    message: "Manual refund recorded and payment marked as REFUNDED.",
  };
}
