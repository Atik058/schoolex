import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import type { PrismaClient } from "@/generated/prisma/client";
import type { PaymentProvider } from "@/src/modules/payment/providers/payment-provider.types";
import {
  AdminPaymentServiceError,
  reverifyAdminAdmissionPaymentService,
  resolveAdminManualRefundService,
} from "@/src/modules/payment/services/admin-payment.service";
import { createAndInitiatePaymentService } from "@/src/modules/payment/services/payment.service";

import {
  cleanupAdmissionApplicationFixture,
  createAdmissionApplicationFixture,
} from "../helpers/admission-fixtures";
import {
  assertTestDatabaseSafe,
  createTestPrismaClient,
  disposeTestPrismaClient,
} from "../helpers/test-database";

function createFakeSSLCommerzProvider(options?: {
  verifyResult?: {
    verified: boolean;
    status?: string;
    amount?: string;
    currency?: string;
    providerReference?: string;
    validationId?: string;
    bankTranId?: string;
    providerTransactionId?: string;
    responseCode?: string;
  };
}): PaymentProvider {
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
    async verifyPayment(input) {
      if (options?.verifyResult) {
        return {
          ...options.verifyResult,
          providerReference:
            options.verifyResult.providerReference ?? input.providerReference,
        };
      }

      return {
        verified: true,
        status: "VALIDATED",
        amount: input.amount,
        currency: input.currency,
        providerReference: input.providerReference,
        validationId: `VAL-${input.paymentId.slice(0, 8)}`,
        bankTranId: `BANK-${input.paymentId.slice(0, 8)}`,
        providerTransactionId: `TX-${input.paymentId.slice(0, 8)}`,
        responseCode: "VALIDATED",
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

describe("payment phase 6 admin payment management integration", { concurrency: false }, () => {
  it("re-verifies an initiated SSLCOMMERZ payment and finalizes admission", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const provider = createFakeSSLCommerzProvider();
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase Six Parent",
          customerEmail: "phase6@example.test",
          customerPhone: "01700000006",
          successUrl: "http://localhost:3000/api/payment/sslcommerz/success",
          cancelUrl: "http://localhost:3000/api/payment/sslcommerz/cancel",
          failureUrl: "http://localhost:3000/api/payment/sslcommerz/fail",
          ipnUrl: "http://localhost:3000/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      const result = await reverifyAdminAdmissionPaymentService(
        {
          applicationId: fixture.applicationId,
          paymentId: initiated.paymentId,
        },
        {
          repositoryClient: testPrisma,
          providerOverride: provider,
        },
      );

      assert.equal(result.status, "PAID");
      assert.equal(result.alreadyFinalized, false);
      assert.equal(result.duplicateCharge, false);

      const payment = await testPrisma.admissionPayment.findUnique({
        where: { id: initiated.paymentId },
      });
      const application = await testPrisma.admissionApplication.findUnique({
        where: { id: fixture.applicationId },
      });
      const student = await testPrisma.student.findUnique({
        where: { admissionApplicationId: fixture.applicationId },
      });

      assert.equal(payment?.status, "PAID");
      assert.ok(payment?.validationId);
      assert.ok(payment?.bankTranId);
      assert.equal(application?.status, "PAYMENT_COMPLETED");
      assert.ok(student);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("records a second verified expired SSLCOMMERZ payment as REFUND_PENDING and allows manual refund resolution with audit trail", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const provider = createFakeSSLCommerzProvider();

      // First attempt: expire it, then create a second attempt and finalize via re-verify.
      const firstAttempt = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase Six Parent",
          customerEmail: "phase6-dup@example.test",
          customerPhone: "01700000006",
          successUrl: "http://localhost:3000/api/payment/sslcommerz/success",
          cancelUrl: "http://localhost:3000/api/payment/sslcommerz/cancel",
          failureUrl: "http://localhost:3000/api/payment/sslcommerz/fail",
          ipnUrl: "http://localhost:3000/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      await testPrisma.admissionPayment.update({
        where: { id: firstAttempt.paymentId },
        data: {
          status: "EXPIRED",
          checkoutExpiresAt: new Date(Date.now() - 60_000),
        },
      });

      const secondAttempt = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase Six Parent",
          customerEmail: "phase6-dup@example.test",
          customerPhone: "01700000006",
          successUrl: "http://localhost:3000/api/payment/sslcommerz/success",
          cancelUrl: "http://localhost:3000/api/payment/sslcommerz/cancel",
          failureUrl: "http://localhost:3000/api/payment/sslcommerz/fail",
          ipnUrl: "http://localhost:3000/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      const secondResult = await reverifyAdminAdmissionPaymentService(
        {
          applicationId: fixture.applicationId,
          paymentId: secondAttempt.paymentId,
        },
        {
          repositoryClient: testPrisma,
          providerOverride: provider,
        },
      );
      assert.equal(secondResult.status, "PAID");
      assert.equal(secondResult.duplicateCharge, false);

      // Now admin re-verifies the late first attempt -> Option A marks REFUND_PENDING.
      const dupResult = await reverifyAdminAdmissionPaymentService(
        {
          applicationId: fixture.applicationId,
          paymentId: firstAttempt.paymentId,
        },
        {
          repositoryClient: testPrisma,
          providerOverride: provider,
        },
      );

      assert.equal(dupResult.status, "REFUND_PENDING");
      assert.equal(dupResult.alreadyFinalized, true);
      assert.equal(dupResult.duplicateCharge, true);

      // Manual refund exceeding payment amount is rejected.
      await assert.rejects(
        () =>
          resolveAdminManualRefundService(
            {
              applicationId: fixture.applicationId,
              paymentId: firstAttempt.paymentId,
              refundReference: "SSL-REF-BAD",
              refundAmount: "650.00",
            },
            {
              id: "99999999-9999-4999-8999-999999999999",
              username: "school_admin",
            },
            testPrisma,
          ),
        (error: unknown) =>
          error instanceof AdminPaymentServiceError &&
          error.code === "INVALID_REFUND_AMOUNT",
      );

      // Manual refund on the PAID payment is rejected.
      await assert.rejects(
        () =>
          resolveAdminManualRefundService(
            {
              applicationId: fixture.applicationId,
              paymentId: secondAttempt.paymentId,
              refundReference: "SSL-REF-WRONG-ROW",
              refundAmount: "600.00",
            },
            {
              id: "99999999-9999-4999-8999-999999999999",
              username: "school_admin",
            },
            testPrisma,
          ),
        (error: unknown) =>
          error instanceof AdminPaymentServiceError &&
          error.code === "PAYMENT_NOT_REFUND_PENDING",
      );

      // Valid manual refund transitions REFUND_PENDING -> REFUNDED with audit trail.
      const refundResult = await resolveAdminManualRefundService(
        {
          applicationId: fixture.applicationId,
          paymentId: firstAttempt.paymentId,
          refundReference: "SSL-REF-20261231-001",
          refundAmount: "600.00",
          auditNote: "Refunded via merchant portal",
        },
        {
          id: "99999999-9999-4999-8999-999999999999",
          username: "school_admin",
        },
        testPrisma,
      );

      assert.equal(refundResult.status, "REFUNDED");
      assert.equal(refundResult.refundReference, "SSL-REF-20261231-001");
      assert.equal(refundResult.refundAmount, "600.00");

      const refundedRow = await testPrisma.admissionPayment.findUnique({
        where: { id: firstAttempt.paymentId },
      });
      assert.equal(refundedRow?.status, "REFUNDED");
      assert.equal(refundedRow?.refundReference, "SSL-REF-20261231-001");
      assert.equal(refundedRow?.refundAmount?.toFixed(2), "600.00");
      assert.ok(refundedRow?.refundedAt);
      assert.match(refundedRow?.checkoutLastError ?? "", /Duplicate verified charge/);
      assert.match(refundedRow?.checkoutLastError ?? "", /Manually marked REFUNDED by school_admin/);
      assert.match(refundedRow?.checkoutLastError ?? "", /SSL-REF-20261231-001/);

      // Second refund attempt is rejected.
      await assert.rejects(
        () =>
          resolveAdminManualRefundService(
            {
              applicationId: fixture.applicationId,
              paymentId: firstAttempt.paymentId,
              refundReference: "SSL-REF-DOUBLE",
              refundAmount: "600.00",
            },
            {
              id: "99999999-9999-4999-8999-999999999999",
              username: "school_admin",
            },
            testPrisma,
          ),
        (error: unknown) =>
          error instanceof AdminPaymentServiceError &&
          error.code === "PAYMENT_NOT_REFUND_PENDING",
      );

      const studentCount = await testPrisma.student.count({
        where: { admissionApplicationId: fixture.applicationId },
      });
      assert.equal(studentCount, 1);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("rejects re-verification when payment does not belong to the application or gateway is not SSLCOMMERZ", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);
    const otherFixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const provider = createFakeSSLCommerzProvider();
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase Six Parent",
          customerEmail: "phase6-mismatch@example.test",
          customerPhone: "01700000006",
          successUrl: "http://localhost:3000/api/payment/sslcommerz/success",
          cancelUrl: "http://localhost:3000/api/payment/sslcommerz/cancel",
          failureUrl: "http://localhost:3000/api/payment/sslcommerz/fail",
          ipnUrl: "http://localhost:3000/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      await assert.rejects(
        () =>
          reverifyAdminAdmissionPaymentService(
            {
              applicationId: otherFixture.applicationId,
              paymentId: initiated.paymentId,
            },
            {
              repositoryClient: testPrisma,
              providerOverride: provider,
            },
          ),
        (error: unknown) =>
          error instanceof AdminPaymentServiceError &&
          error.code === "PAYMENT_APPLICATION_MISMATCH",
      );

      const mockPayment = await testPrisma.admissionPayment.create({
        data: {
          applicationId: otherFixture.applicationId,
          gateway: "MOCK",
          status: "INITIATED",
          amount: "600.00",
          currency: "BDT",
          providerReference: `MOCK-REF-${otherFixture.applicationId.slice(0, 8)}`,
          checkoutCreationState: "CREATED",
        },
      });

      await assert.rejects(
        () =>
          reverifyAdminAdmissionPaymentService(
            {
              applicationId: otherFixture.applicationId,
              paymentId: mockPayment.id,
            },
            {
              repositoryClient: testPrisma,
              providerOverride: provider,
            },
          ),
        (error: unknown) =>
          error instanceof AdminPaymentServiceError &&
          error.code === "PAYMENT_PROVIDER_MISMATCH",
      );
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
      await cleanupAdmissionApplicationFixture(testPrisma, otherFixture);
    }
  });
});
