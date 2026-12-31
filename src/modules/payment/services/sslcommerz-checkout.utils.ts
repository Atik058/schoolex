import type {
  AdmissionPaymentStatus,
  CheckoutCreationState,
} from "@/generated/prisma/enums";

export type SSLCommerzCheckoutViewState =
  | "awaiting_finalization"
  | "expired"
  | "unknown"
  | "failed"
  | "claimed"
  | "ready"
  | "unavailable";

export type SSLCommerzCheckoutStateInput = {
  status: AdmissionPaymentStatus;
  checkoutCreationState: CheckoutCreationState;
  checkoutUrl: string | null;
  checkoutExpiresAt: Date | null;
};

/**
 * Validates that a checkout URL is a safe HTTPS SSLCOMMERZ gateway URL.
 * Prevents open redirects and unsafe protocols (e.g. javascript:, http:).
 */
export function isSafeSSLCommerzCheckoutUrl(
  url: string | null | undefined,
): url is string {
  if (!url) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase();
  return hostname === "sslcommerz.com" || hostname.endsWith(".sslcommerz.com");
}

/**
 * Derives the UI view state for an SSLCOMMERZ admission payment attempt.
 */
export function getSSLCommerzCheckoutViewState(
  payment: SSLCommerzCheckoutStateInput,
  now: Date = new Date(),
): SSLCommerzCheckoutViewState {
  if (payment.status === "PAID") {
    return "awaiting_finalization";
  }

  if (payment.status === "EXPIRED") {
    return "expired";
  }

  if (
    payment.checkoutExpiresAt &&
    payment.checkoutExpiresAt.getTime() <= now.getTime()
  ) {
    return "expired";
  }

  if (payment.checkoutCreationState === "UNKNOWN") {
    return "unknown";
  }

  if (payment.checkoutCreationState === "FAILED") {
    return "failed";
  }

  if (payment.checkoutCreationState === "CLAIMED") {
    return "claimed";
  }

  if (
    payment.checkoutCreationState === "CREATED" &&
    isSafeSSLCommerzCheckoutUrl(payment.checkoutUrl)
  ) {
    return "ready";
  }

  return "unavailable";
}

export type PaymentStatusBanner = {
  tone: "info" | "warning" | "success";
  title: string;
  description: string;
};

/**
 * Builds an informational banner for `/admission/status?payment=...`.
 * Redirect query parameters are never treated as proof of payment.
 */
export function getPaymentStatusBanner(
  paymentParam: string | string[] | undefined,
  applicationStatus: string,
): PaymentStatusBanner | null {
  const raw = Array.isArray(paymentParam) ? paymentParam[0] : paymentParam;
  const normalized = raw?.trim().toLowerCase();

  if (!normalized) {
    return null;
  }

  if (applicationStatus === "PAYMENT_COMPLETED") {
    if (normalized === "success") {
      return {
        tone: "success",
        title: "Payment Verified",
        description:
          "Your admission fee payment has been verified and confirmed by our server.",
      };
    }

    return null;
  }

  switch (normalized) {
    case "success":
      return {
        tone: "info",
        title: "Payment Confirmation Pending",
        description:
          "You returned from the payment gateway. Final confirmation depends on server-side verification, not this browser redirect. Please refresh in a moment if your status has not updated yet.",
      };

    case "failed":
      return {
        tone: "warning",
        title: "Payment Did Not Complete",
        description:
          "The payment gateway reported that the payment was not completed. Final status is always confirmed server-side. You may check your status or retry when ready.",
      };

    case "cancelled":
      return {
        tone: "warning",
        title: "Payment Cancelled",
        description:
          "You cancelled the payment window before completing checkout. No admission confirmation has been recorded from this redirect. If you already submitted a payment, server-side verification will update your status automatically.",
      };

    default:
      return null;
  }
}
