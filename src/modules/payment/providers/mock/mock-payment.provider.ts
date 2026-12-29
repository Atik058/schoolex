import "server-only";

import { randomUUID } from "node:crypto";

import type {
  CreateProviderPaymentInput,
  CreateProviderPaymentResult,
  PaymentProvider,
  VerifyProviderPaymentInput,
  VerifyProviderPaymentResult,
} from "../payment-provider.types";

export class MockPaymentProvider implements PaymentProvider {
  readonly name = "MOCK" as const;

  async createPayment(
    input: CreateProviderPaymentInput,
  ): Promise<CreateProviderPaymentResult> {
    // Generate a unique reference for this mock payment attempt.
    const providerReference = `MOCK-${input.paymentId}-${randomUUID()}`;

    return {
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
      providerTransactionId: input.providerReference,
      responseCode: "MOCK_SUCCESS",
    };
  }
}