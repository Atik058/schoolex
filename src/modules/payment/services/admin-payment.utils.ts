import type {
  AdmissionApplicationStatus,
  AdmissionPaymentStatus,
  CheckoutCreationState,
  PaymentGateway,
} from "@/generated/prisma/enums";

export type AdminPaymentAttentionInput = {
  gateway: PaymentGateway;
  status: AdmissionPaymentStatus;
  checkoutCreationState: CheckoutCreationState;
  providerReference: string | null;
};

export type AdminPaymentAttentionState = {
  isUnknownCheckout: boolean;
  isRefundPending: boolean;
  isExpired: boolean;
  isPaidWithoutFinalization: boolean;
  canReverify: boolean;
  canResolveRefund: boolean;
  needsAttention: boolean;
  attentionLabel: string | null;
};

export function getAdminPaymentAttentionState(
  payment: AdminPaymentAttentionInput,
  applicationStatus: AdmissionApplicationStatus,
): AdminPaymentAttentionState {
  const isUnknownCheckout = payment.checkoutCreationState === "UNKNOWN";
  const isRefundPending = payment.status === "REFUND_PENDING";
  const isExpired = payment.status === "EXPIRED";
  const isPaidWithoutFinalization =
    payment.status === "PAID" && applicationStatus !== "PAYMENT_COMPLETED";

  const canReverify =
    payment.gateway === "SSLCOMMERZ" &&
    Boolean(payment.providerReference) &&
    (payment.status === "PENDING" ||
      payment.status === "INITIATED" ||
      payment.status === "EXPIRED" ||
      isPaidWithoutFinalization);

  const canResolveRefund = payment.status === "REFUND_PENDING";
  const needsAttention =
    isUnknownCheckout || isRefundPending || isPaidWithoutFinalization;

  let attentionLabel: string | null = null;
  if (isRefundPending) {
    attentionLabel = "Duplicate charge — manual refund required";
  } else if (isPaidWithoutFinalization) {
    attentionLabel = "Paid but admission not finalized";
  } else if (isUnknownCheckout) {
    attentionLabel = "Checkout outcome unknown";
  } else if (isExpired) {
    attentionLabel = "Attempt expired";
  }

  return {
    isUnknownCheckout,
    isRefundPending,
    isExpired,
    isPaidWithoutFinalization,
    canReverify,
    canResolveRefund,
    needsAttention,
    attentionLabel,
  };
}

export function formatRefundAuditNote(
  existingNote: string | null | undefined,
  details: {
    actorLabel: string;
    adminId: string;
    refundReference: string;
    currency: string;
    refundAmount: string;
    refundedAt: Date;
    note?: string;
  },
): string {
  const cleanNote = details.note?.trim();
  const auditParts = [
    `Manually marked REFUNDED by ${details.actorLabel} (${details.adminId}) at ${details.refundedAt.toISOString()}`,
    `ref: ${details.refundReference}`,
    `amount: ${details.currency} ${details.refundAmount}`,
  ];

  if (cleanNote) {
    auditParts.push(`note: ${cleanNote}`);
  }

  const auditLine = auditParts.join(" | ");
  const previous = existingNote?.trim();

  const combined = previous ? `${previous}\n${auditLine}` : auditLine;
  return combined.slice(0, 4000);
}
