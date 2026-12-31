import type {
  CheckoutCreationProviderCapabilities,
  ReconcileProviderPaymentResult,
} from "../providers/payment-provider.types";

export type CheckoutRecoveryDecision =
  | { kind: "complete"; result: Extract<ReconcileProviderPaymentResult, { kind: "found" }> }
  | { kind: "create" }
  | { kind: "unknown"; message: string };

export function resolveCheckoutRecovery(
  result: ReconcileProviderPaymentResult,
  capabilities: CheckoutCreationProviderCapabilities,
): CheckoutRecoveryDecision {
  if (result.kind === "found") {
    return { kind: "complete", result };
  }

  if (result.kind === "unknown") {
    return {
      kind: "unknown",
      message:
        result.message ?? "Provider checkout reconciliation result is unknown.",
    };
  }

  if (capabilities.safeToCreateAfterDefiniteNotFound) {
    return { kind: "create" };
  }

  return {
    kind: "unknown",
    message:
      "Provider did not explicitly authorize safe checkout recreation.",
  };
}
