import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { MockPaymentProvider } from "./mock-payment.provider";

describe("MockPaymentProvider checkout creation", () => {
  const input = {
    paymentId: "550e8400-e29b-41d4-a716-446655440000",
    idempotencyKey: "550e8400-e29b-41d4-a716-446655440001",
    amount: "600",
    currency: "BDT",
    customerName: "Test Guardian",
    successUrl: "https://example.test/success",
    cancelUrl: "https://example.test/cancel",
    failureUrl: "https://example.test/failure",
  };

  it("returns the same logical checkout reference for repeated calls", async () => {
    const provider = new MockPaymentProvider();

    const first = await provider.createPayment(input);
    const second = await provider.createPayment(input);

    assert.equal(first.kind, "created");
    assert.equal(second.kind, "created");
    assert.equal(
      first.kind === "created" && second.kind === "created"
        ? first.providerReference
        : null,
      second.kind === "created" ? second.providerReference : null,
    );
  });

  it("does not claim reconciliation support", () => {
    const provider = new MockPaymentProvider();

    assert.equal(
      provider.checkoutCreationCapabilities.reconciliation,
      "none",
    );
    assert.equal("reconcileCheckout" in provider, false);
  });
});
