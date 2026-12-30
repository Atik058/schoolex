import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import type { PrismaClient } from "@/generated/prisma/client";
import { findApplicantAdmissionPayment } from "@/src/modules/admission/repositories/admission.repository";
import type { PaymentProvider } from "@/src/modules/payment/providers/payment-provider.types";
import { createAndInitiatePaymentService } from "@/src/modules/payment/services/payment.service";
import {
  getSSLCommerzCheckoutViewState,
  isSafeSSLCommerzCheckoutUrl,
} from "@/src/modules/payment/services/sslcommerz-checkout.utils";

import {
  assertTestDatabaseSafe,
  createTestPrismaClient,
  disposeTestPrismaClient,
} from "../helpers/test-database";
import {
  cleanupAdmissionApplicationFixture,
  createAdmissionApplicationFixture,
} from "../helpers/admission-fixtures";

function createFakeSSLCommerzProvider(): PaymentProvider {
  return {
    name: "SSLCOMMERZ",
    checkoutCreationCapabilities: {
      createIsIdempotent: false,
      reconciliation: "provider_transaction_id",
      safeToCreateAfterDefiniteNotFound: false,
    },
    async createPayment(input) {
      return {
        kind: "created",
        providerReference: `SC-${input.paymentId.replaceAll("-", "").slice(0, 24).toUpperCase()}`,
        sessionId: `SESS-${input.paymentId.slice(0, 8)}`,
        checkoutUrl: `https://sandbox.sslcommerz.com/gwprocess/v4/checkout/${input.paymentId}`,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      };
    },
    async verifyPayment() {
      return {
        verified: false,
        responseCode: "NOT_USED",
      };
    },
  };
}

let testPrisma: PrismaClient;

before(async () => {
  testPrisma = createTestPrismaClient();
  await assertTestDatabaseSafe(testPrisma);
});

after(async () => {
  await disposeTestPrismaClient(testPrisma);
});

describe("payment phase 5 applicant SSLCOMMERZ checkout integration", { concurrency: false }, () => {
  it("loads SSLCOMMERZ checkout fields for the owning applicant and hides them from other users", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const provider = createFakeSSLCommerzProvider();
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase Five Parent",
          customerEmail: "phase5@example.test",
          customerPhone: "01700000005",
          successUrl: "http://localhost:3000/api/payment/sslcommerz/success",
          cancelUrl: "http://localhost:3000/api/payment/sslcommerz/cancel",
          failureUrl: "http://localhost:3000/api/payment/sslcommerz/fail",
          ipnUrl: "http://localhost:3000/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      const ownerPayment = await findApplicantAdmissionPayment(
        initiated.paymentId,
        fixture.applicantClerkId,
        testPrisma,
      );

      assert.ok(ownerPayment);
      assert.equal(ownerPayment.gateway, "SSLCOMMERZ");
      assert.equal(ownerPayment.checkoutCreationState, "CREATED");
      assert.ok(ownerPayment.providerReference);
      assert.ok(ownerPayment.providerSessionId);
      assert.equal(isSafeSSLCommerzCheckoutUrl(ownerPayment.checkoutUrl), true);
      assert.equal(
        getSSLCommerzCheckoutViewState({
          status: ownerPayment.status,
          checkoutCreationState: ownerPayment.checkoutCreationState,
          checkoutUrl: ownerPayment.checkoutUrl,
          checkoutExpiresAt: ownerPayment.checkoutExpiresAt,
        }),
        "ready",
      );

      const otherUserPayment = await findApplicantAdmissionPayment(
        initiated.paymentId,
        "other-clerk-user",
        testPrisma,
      );
      assert.equal(otherUserPayment, null);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("reuses the same active SSLCOMMERZ payment attempt across repeated lookups without duplicates", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const provider = createFakeSSLCommerzProvider();
      const first = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase Five Parent",
          customerEmail: "phase5-reuse@example.test",
          customerPhone: "01700000006",
          successUrl: "http://localhost:3000/api/payment/sslcommerz/success",
          cancelUrl: "http://localhost:3000/api/payment/sslcommerz/cancel",
          failureUrl: "http://localhost:3000/api/payment/sslcommerz/fail",
          ipnUrl: "http://localhost:3000/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      const second = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase Five Parent",
          customerEmail: "phase5-reuse@example.test",
          customerPhone: "01700000006",
          successUrl: "http://localhost:3000/api/payment/sslcommerz/success",
          cancelUrl: "http://localhost:3000/api/payment/sslcommerz/cancel",
          failureUrl: "http://localhost:3000/api/payment/sslcommerz/fail",
          ipnUrl: "http://localhost:3000/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      assert.equal(second.paymentId, first.paymentId);
      assert.equal(second.checkoutUrl, first.checkoutUrl);

      const paymentCount = await testPrisma.admissionPayment.count({
        where: { applicationId: fixture.applicationId },
      });
      assert.equal(paymentCount, 1);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });
});
