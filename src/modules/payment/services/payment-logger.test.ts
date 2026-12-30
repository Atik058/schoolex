import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatPaymentLogEntry } from "./payment-logger";

describe("formatPaymentLogEntry", () => {
  it("formats structured payment lifecycle fields without undefined entries", () => {
    const fixedDate = new Date("2026-12-31T00:00:00.000Z");
    const entry = formatPaymentLogEntry(
      "info",
      {
        event: "admission_finalized",
        paymentId: "pay-1",
        applicationId: "app-1",
        gateway: "SSLCOMMERZ",
        tran_id: "SC-123456",
        val_id: "VAL-123",
        previousStatus: "INITIATED",
        newStatus: "PAID",
        outcome: "finalized",
      },
      fixedDate,
    );

    assert.equal(entry.scope, "payment");
    assert.equal(entry.level, "info");
    assert.equal(entry.event, "admission_finalized");
    assert.equal(entry.timestamp, "2026-12-31T00:00:00.000Z");
    assert.equal(entry.paymentId, "pay-1");
    assert.equal(entry.applicationId, "app-1");
    assert.equal(entry.gateway, "SSLCOMMERZ");
    assert.equal(entry.tran_id, "SC-123456");
    assert.equal(entry.val_id, "VAL-123");
    assert.equal(entry.previousStatus, "INITIATED");
    assert.equal(entry.newStatus, "PAID");
    assert.equal(entry.outcome, "finalized");
    assert.equal("reason" in entry, false);
  });

  it("redacts sensitive metadata keys such as store_passwd and card fields", () => {
    const entry = formatPaymentLogEntry("warn", {
      event: "verification_failed",
      paymentId: "pay-2",
      metadata: {
        store_passwd: "super-secret",
        authorization: "Bearer xyz",
        card_no: "411111******1111",
        cvv: "123",
        safeFlag: true,
      },
    });

    const metadata = entry.metadata as Record<string, unknown>;
    assert.equal(metadata.store_passwd, "[REDACTED]");
    assert.equal(metadata.authorization, "[REDACTED]");
    assert.equal(metadata.card_no, "[REDACTED]");
    assert.equal(metadata.cvv, "[REDACTED]");
    assert.equal(metadata.safeFlag, true);
  });
});
