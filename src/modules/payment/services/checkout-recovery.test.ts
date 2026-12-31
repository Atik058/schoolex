import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveCheckoutRecovery } from "./checkout-recovery";

const capabilities = {
  createIsIdempotent: true,
  reconciliation: "idempotency_key",
  safeToCreateAfterDefiniteNotFound: false,
} as const;

describe("resolveCheckoutRecovery", () => {
  it("completes from a provider-confirmed FOUND result", () => {
    const result = resolveCheckoutRecovery(
      {
        kind: "found",
        providerReference: "provider-reference",
      },
      capabilities,
    );

    assert.equal(result.kind, "complete");
  });

  it("does not authorize creation from a normal reconciliation result", () => {
    const result = resolveCheckoutRecovery(
      {
        kind: "definitely_not_found_and_safe_to_create",
      },
      capabilities,
    );

    assert.equal(result.kind, "unknown");
  });

  it("allows creation only with an explicit provider guarantee", () => {
    const result = resolveCheckoutRecovery(
      {
        kind: "definitely_not_found_and_safe_to_create",
      },
      {
        ...capabilities,
        safeToCreateAfterDefiniteNotFound: true,
      },
    );

    assert.equal(result.kind, "create");
  });

  it("preserves UNKNOWN outcomes", () => {
    const result = resolveCheckoutRecovery(
      {
        kind: "unknown",
        message: "lookup timed out",
      },
      capabilities,
    );

    assert.equal(result.kind, "unknown");
  });
});
