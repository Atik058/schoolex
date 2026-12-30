import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  adminReverifyPaymentSchema,
  adminResolveRefundSchema,
} from "../schemas/admin-payment.schema";
import {
  formatRefundAuditNote,
  getAdminPaymentAttentionState,
} from "./admin-payment.utils";

describe("admin payment attention state", () => {
  it("allows re-verify for initiated SSLCOMMERZ payments with a reference", () => {
    const state = getAdminPaymentAttentionState(
      {
        gateway: "SSLCOMMERZ",
        status: "INITIATED",
        checkoutCreationState: "CREATED",
        providerReference: "SC-123456",
      },
      "APPROVED_AWAITING_PAYMENT",
    );

    assert.equal(state.canReverify, true);
    assert.equal(state.canResolveRefund, false);
    assert.equal(state.needsAttention, false);
    assert.equal(state.attentionLabel, null);
  });

  it("flags REFUND_PENDING for manual refund and blocks re-verify", () => {
    const state = getAdminPaymentAttentionState(
      {
        gateway: "SSLCOMMERZ",
        status: "REFUND_PENDING",
        checkoutCreationState: "CREATED",
        providerReference: "SC-DUP-1",
      },
      "PAYMENT_COMPLETED",
    );

    assert.equal(state.isRefundPending, true);
    assert.equal(state.canResolveRefund, true);
    assert.equal(state.canReverify, false);
    assert.equal(state.needsAttention, true);
    assert.match(state.attentionLabel ?? "", /manual refund/i);
  });

  it("flags PAID payment when application is not yet PAYMENT_COMPLETED", () => {
    const state = getAdminPaymentAttentionState(
      {
        gateway: "SSLCOMMERZ",
        status: "PAID",
        checkoutCreationState: "CREATED",
        providerReference: "SC-PAID-UNFINALIZED",
      },
      "APPROVED_AWAITING_PAYMENT",
    );

    assert.equal(state.isPaidWithoutFinalization, true);
    assert.equal(state.canReverify, true);
    assert.equal(state.needsAttention, true);
    assert.match(state.attentionLabel ?? "", /not finalized/i);
  });

  it("flags UNKNOWN checkout state and disables re-verify when reference is missing", () => {
    const state = getAdminPaymentAttentionState(
      {
        gateway: "SSLCOMMERZ",
        status: "PENDING",
        checkoutCreationState: "UNKNOWN",
        providerReference: null,
      },
      "APPROVED_AWAITING_PAYMENT",
    );

    assert.equal(state.isUnknownCheckout, true);
    assert.equal(state.canReverify, false);
    assert.equal(state.needsAttention, true);
    assert.match(state.attentionLabel ?? "", /unknown/i);
  });

  it("disables re-verify for MOCK payments", () => {
    const state = getAdminPaymentAttentionState(
      {
        gateway: "MOCK",
        status: "INITIATED",
        checkoutCreationState: "CREATED",
        providerReference: "MOCK-123",
      },
      "APPROVED_AWAITING_PAYMENT",
    );

    assert.equal(state.canReverify, false);
  });
});

describe("formatRefundAuditNote", () => {
  it("preserves existing duplicate-charge text and appends structured refund audit info", () => {
    const refundedAt = new Date("2026-12-31T01:45:00.000Z");
    const result = formatRefundAuditNote(
      "Duplicate verified charge: manual refund required.",
      {
        actorLabel: "admin_user",
        adminId: "11111111-1111-4111-8111-111111111111",
        refundReference: "SSL-REF-001",
        currency: "BDT",
        refundAmount: "600.00",
        refundedAt,
        note: "Issued via merchant portal",
      },
    );

    assert.match(result, /Duplicate verified charge: manual refund required\./);
    assert.match(result, /Manually marked REFUNDED by admin_user/);
    assert.match(result, /11111111-1111-4111-8111-111111111111/);
    assert.match(result, /2026-12-31T01:45:00\.000Z/);
    assert.match(result, /ref: SSL-REF-001/);
    assert.match(result, /amount: BDT 600\.00/);
    assert.match(result, /note: Issued via merchant portal/);
  });
});

describe("admin payment schemas", () => {
  const validAppId = "11111111-1111-4111-8111-111111111111";
  const validPaymentId = "22222222-2222-4222-8222-222222222222";

  it("validates re-verify input UUIDs", () => {
    assert.equal(
      adminReverifyPaymentSchema.safeParse({
        applicationId: validAppId,
        paymentId: validPaymentId,
      }).success,
      true,
    );
    assert.equal(
      adminReverifyPaymentSchema.safeParse({
        applicationId: "bad-id",
        paymentId: validPaymentId,
      }).success,
      false,
    );
  });

  it("validates refund resolution inputs and rejects invalid amounts or empty reference", () => {
    assert.equal(
      adminResolveRefundSchema.safeParse({
        applicationId: validAppId,
        paymentId: validPaymentId,
        refundReference: "REF-100",
        refundAmount: "600.00",
      }).success,
      true,
    );

    assert.equal(
      adminResolveRefundSchema.safeParse({
        applicationId: validAppId,
        paymentId: validPaymentId,
        refundReference: "   ",
        refundAmount: "600.00",
      }).success,
      false,
    );

    assert.equal(
      adminResolveRefundSchema.safeParse({
        applicationId: validAppId,
        paymentId: validPaymentId,
        refundReference: "REF-100",
        refundAmount: "0",
      }).success,
      false,
    );

    assert.equal(
      adminResolveRefundSchema.safeParse({
        applicationId: validAppId,
        paymentId: validPaymentId,
        refundReference: "REF-100",
        refundAmount: "600.123",
      }).success,
      false,
    );
  });
});
