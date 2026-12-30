import "server-only";

import type {
  CreateProviderPaymentInput,
  CreateProviderPaymentOutcome,
  PaymentProvider,
  VerifyProviderPaymentInput,
  VerifyProviderPaymentResult,
} from "../payment-provider.types";

export class MockPaymentProvider implements PaymentProvider {
  readonly name = "MOCK" as const;
  readonly checkoutCreationCapabilities = {
    createIsIdempotent: true,
    reconciliation: "none",
    safeToCreateAfterDefiniteNotFound: false,
  } as const;

  async createPayment(
    input: CreateProviderPaymentInput,
  ): Promise<CreateProviderPaymentOutcome> {
    const providerReference =
      `MOCK-${input.paymentId}-${input.idempotencyKey}`;

    return {
      kind: "created",
      providerReference,
    };
  }

  async verifyPayment(
    input: VerifyProviderPaymentInput,
  ): Promise<VerifyProviderPaymentResult> {
    const expectedPrefix = `MOCK-${input.paymentId}-`;

    if (!input.providerReference.startsWith(expectedPrefix)) {
      return {
        verified: false,
        responseCode: "MOCK_INVALID_REFERENCE",
      };
    }

    if (input.currency !== "BDT") {
      return {
        verified: false,
        responseCode: "MOCK_INVALID_CURRENCY",
      };
    }

    return {
      verified: true,
      providerReference: input.providerReference,
      amount: input.amount,
      currency: input.currency,
      status: "VALID",
      providerTransactionId: input.providerReference,
      responseCode: "MOCK_SUCCESS",
    };
  }
}