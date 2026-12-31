import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import type { PrismaClient } from "@/generated/prisma/client";
import {
  acquireCheckoutCreationClaim,
  createOrReusePaymentRecord,
  recordCheckoutCreationFailure,
} from "@/src/modules/payment/repositories/payment.repository";
import {
  createAndInitiatePaymentService,
  PaymentServiceError,
  verifyPaymentForFinalizationService,
  verifyPaymentService,
} from "@/src/modules/payment/services/payment.service";
import {
  finalizeAdmissionAfterPayment,
} from "@/src/modules/admission/repositories/admission-finalization.repository";
import { MockPaymentProvider } from "@/src/modules/payment/providers/mock/mock-payment.provider";
import type {
  PaymentProvider,
  VerifyProviderPaymentResult,
} from "@/src/modules/payment/providers/payment-provider.types";

import {
  assertTestDatabaseSafe,
  createTestPrismaClient,
  disposeTestPrismaClient,
} from "../helpers/test-database";
import {
  cleanupAdmissionApplicationFixture,
  createAdmissionApplicationFixture,
  recordAdmissionFixtureOwnership,
} from "../helpers/admission-fixtures";

function createCustomVerifyMockProvider(
  verifyResult: (input: {
    paymentId: string;
    providerReference: string;
    amount: string;
    currency: string;
    validationId?: string;
    callbackContext?: Record<string, string | undefined>;
  }) => VerifyProviderPaymentResult,
): PaymentProvider {
  return {
    name: "MOCK",
    checkoutCreationCapabilities: {
      createIsIdempotent: true,
      reconciliation: "none",
      safeToCreateAfterDefiniteNotFound: false,
    },
    async createPayment(input) {
      return {
        kind: "created",
        providerReference: `MOCK-${input.paymentId}-${input.idempotencyKey}`,
      };
    },
    async verifyPayment(input) {
      return verifyResult(input);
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

describe("payment phase 2 verification and finalization integration", { concurrency: false }, () => {
  it("handles checkout claim acquisition, concurrent rejection, FAILED/UNKNOWN recording, and lease expiry reclaim", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const payment = await createOrReusePaymentRecord(
        {
          applicationId: fixture.applicationId,
          gateway: "MOCK",
          amount: "600.00",
          currency: "BDT",
        },
        testPrisma,
      );

      // Concurrent double-claim: exactly one succeeds.
      const [claimA, claimB] = await Promise.all([
        acquireCheckoutCreationClaim(payment.id, testPrisma),
        acquireCheckoutCreationClaim(payment.id, testPrisma),
      ]);

      const claimed = [claimA, claimB].filter((c) => c.kind === "claimed");
      const unavailable = [claimA, claimB].filter((c) => c.kind === "unavailable");
      assert.equal(claimed.length, 1);
      assert.equal(unavailable.length, 1);

      const firstClaim = claimed[0];
      assert.equal(firstClaim.previousState, "IDLE");

      // Record FAILED and verify state.
      await recordCheckoutCreationFailure(
        {
          paymentId: payment.id,
          claimToken: firstClaim.claimToken,
          outcome: "FAILED",
          errorMessage: "Gateway rejected session",
        },
        testPrisma,
      );

      const afterFailed = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: payment.id },
      });
      assert.equal(afterFailed.checkoutCreationState, "FAILED");
      assert.equal(afterFailed.checkoutClaimToken, null);
      assert.equal(afterFailed.checkoutLastError, "Gateway rejected session");

      // Re-claim from FAILED, then record UNKNOWN.
      const secondClaim = await acquireCheckoutCreationClaim(payment.id, testPrisma);
      assert.equal(secondClaim.kind, "claimed");
      assert.equal(secondClaim.previousState, "FAILED");

      await recordCheckoutCreationFailure(
        {
          paymentId: payment.id,
          claimToken: secondClaim.claimToken,
          outcome: "UNKNOWN",
          errorMessage: "Gateway timeout",
        },
        testPrisma,
      );

      const afterUnknown = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: payment.id },
      });
      assert.equal(afterUnknown.checkoutCreationState, "UNKNOWN");
      assert.equal(afterUnknown.checkoutLastError, "Gateway timeout");

      // Re-claim from UNKNOWN, force lease expiry, and verify another worker can reclaim it.
      const thirdClaim = await acquireCheckoutCreationClaim(payment.id, testPrisma);
      assert.equal(thirdClaim.kind, "claimed");
      assert.equal(thirdClaim.previousState, "UNKNOWN");

      await testPrisma.admissionPayment.update({
        where: { id: payment.id },
        data: {
          checkoutClaimedAt: new Date(Date.now() - 5 * 60 * 1000),
          checkoutClaimExpiresAt: new Date(Date.now() - 60 * 1000),
        },
      });

      const reclaimed = await acquireCheckoutCreationClaim(payment.id, testPrisma);
      assert.equal(reclaimed.kind, "claimed");
      assert.equal(reclaimed.previousState, "CLAIMED");
      assert.notEqual(reclaimed.claimToken, thirdClaim.claimToken);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("rejects mismatched amount, currency, or providerReference in verifyPaymentService", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Integration Applicant",
          successUrl: "https://example.test/success",
          cancelUrl: "https://example.test/cancel",
          failureUrl: "https://example.test/failure",
        },
        new MockPaymentProvider(),
        testPrisma,
      );

      // Mismatched amount.
      await assert.rejects(
        verifyPaymentService(
          initiated.paymentId,
          testPrisma,
          createCustomVerifyMockProvider((input) => ({
            verified: true,
            providerReference: input.providerReference,
            amount: "599.99",
            currency: input.currency,
            providerTransactionId: "TXN-BAD-AMOUNT",
          })),
        ),
        (error: unknown) =>
          error instanceof PaymentServiceError &&
          error.code === "PAYMENT_VERIFICATION_FAILED",
      );

      // Mismatched currency.
      await assert.rejects(
        verifyPaymentService(
          initiated.paymentId,
          testPrisma,
          createCustomVerifyMockProvider((input) => ({
            verified: true,
            providerReference: input.providerReference,
            amount: input.amount,
            currency: "USD",
            providerTransactionId: "TXN-BAD-CURRENCY",
          })),
        ),
        (error: unknown) =>
          error instanceof PaymentServiceError &&
          error.code === "PAYMENT_VERIFICATION_FAILED",
      );

      // Mismatched providerReference.
      await assert.rejects(
        verifyPaymentService(
          initiated.paymentId,
          testPrisma,
          createCustomVerifyMockProvider((input) => ({
            verified: true,
            providerReference: "WRONG-REFERENCE",
            amount: input.amount,
            currency: input.currency,
            providerTransactionId: "TXN-BAD-REF",
          })),
        ),
        (error: unknown) =>
          error instanceof PaymentServiceError &&
          error.code === "PAYMENT_VERIFICATION_FAILED",
      );

      // Ensure payment is still INITIATED after failed verifications.
      const stillInitiated = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: initiated.paymentId },
      });
      assert.equal(stillInitiated.status, "INITIATED");

      // Matching decimal amount ("600" vs "600.00") succeeds and saves validationId/bankTranId.
      const verified = await verifyPaymentService(
        initiated.paymentId,
        testPrisma,
        createCustomVerifyMockProvider((input) => {
          assert.equal(input.validationId, "VAL-123");
          return {
            verified: true,
            providerReference: input.providerReference,
            amount: "600",
            currency: "bdt",
            status: "VALID",
            providerTransactionId: `TXN-${input.paymentId}`,
            validationId: "VAL-123",
            bankTranId: "BANK-456",
            responseCode: "VALID",
          };
        }),
        { validationId: "VAL-123" },
      );

      assert.equal(verified.status, "PAID");
      assert.equal(verified.alreadyPaid, false);

      const paidRow = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: initiated.paymentId },
      });
      assert.equal(paidRow.validationId, "VAL-123");
      assert.equal(paidRow.bankTranId, "BANK-456");
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("finalizes admission atomically without Enrollment and handles idempotent retries", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Integration Applicant",
          successUrl: "https://example.test/success",
          cancelUrl: "https://example.test/cancel",
          failureUrl: "https://example.test/failure",
        },
        new MockPaymentProvider(),
        testPrisma,
      );

      const verification = await verifyPaymentForFinalizationService(
        initiated.paymentId,
        testPrisma,
        new MockPaymentProvider(),
      );

      const first = await finalizeAdmissionAfterPayment(
        {
          paymentId: verification.paymentId,
          applicationId: fixture.applicationId,
          providerReference: verification.providerReference,
          providerTransactionId: verification.providerTransactionId,
          responseCode: verification.responseCode,
        },
        testPrisma,
      );

      recordAdmissionFixtureOwnership(fixture, {
        userId: first.userId,
        studentId: first.studentId,
        guardianId: first.guardianId,
      });

      assert.equal(first.alreadyFinalized, false);
      assert.equal(first.duplicateCharge, false);

      // Verify Enrollment was NOT created.
      const enrollments = await testPrisma.enrollment.findMany({
        where: { studentId: first.studentId },
      });
      assert.equal(enrollments.length, 0);

      // Verify StudentGuardian link exists.
      const links = await testPrisma.studentGuardian.findMany({
        where: { studentId: first.studentId },
      });
      assert.equal(links.length, 1);

      // Repeated finalization for the same PAID payment is idempotent.
      const retry = await finalizeAdmissionAfterPayment(
        {
          paymentId: verification.paymentId,
          applicationId: fixture.applicationId,
          providerReference: verification.providerReference,
          providerTransactionId: verification.providerTransactionId,
          responseCode: verification.responseCode,
        },
        testPrisma,
      );

      assert.equal(retry.alreadyFinalized, true);
      assert.equal(retry.duplicateCharge, false);
      assert.equal(retry.studentId, first.studentId);
      assert.equal(retry.userId, first.userId);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("allows late verified payment of an EXPIRED attempt when admission is not yet completed", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Integration Applicant",
          successUrl: "https://example.test/success",
          cancelUrl: "https://example.test/cancel",
          failureUrl: "https://example.test/failure",
        },
        new MockPaymentProvider(),
        testPrisma,
      );

      // Mark attempt as EXPIRED.
      await testPrisma.admissionPayment.update({
        where: { id: initiated.paymentId },
        data: { status: "EXPIRED" },
      });

      const verification = await verifyPaymentForFinalizationService(
        initiated.paymentId,
        testPrisma,
        new MockPaymentProvider(),
      );

      const finalized = await finalizeAdmissionAfterPayment(
        {
          paymentId: verification.paymentId,
          applicationId: fixture.applicationId,
          providerReference: verification.providerReference,
          providerTransactionId: verification.providerTransactionId,
          responseCode: verification.responseCode,
        },
        testPrisma,
      );

      recordAdmissionFixtureOwnership(fixture, {
        userId: finalized.userId,
        studentId: finalized.studentId,
        guardianId: finalized.guardianId,
      });

      assert.equal(finalized.alreadyFinalized, false);
      assert.equal(finalized.duplicateCharge, false);

      const payment = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: initiated.paymentId },
      });
      assert.equal(payment.status, "PAID");
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("records a second verified charge as REFUND_PENDING without re-finalizing admission", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      // First attempt initiated, then expired.
      const firstAttempt = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Integration Applicant",
          successUrl: "https://example.test/success",
          cancelUrl: "https://example.test/cancel",
          failureUrl: "https://example.test/failure",
        },
        new MockPaymentProvider(),
        testPrisma,
      );

      await testPrisma.admissionPayment.update({
        where: { id: firstAttempt.paymentId },
        data: { status: "EXPIRED" },
      });

      // Second (replacement) attempt succeeds and finalizes admission.
      const secondAttempt = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Integration Applicant",
          successUrl: "https://example.test/success",
          cancelUrl: "https://example.test/cancel",
          failureUrl: "https://example.test/failure",
        },
        new MockPaymentProvider(),
        testPrisma,
      );

      assert.notEqual(firstAttempt.paymentId, secondAttempt.paymentId);

      const secondVerification = await verifyPaymentForFinalizationService(
        secondAttempt.paymentId,
        testPrisma,
        new MockPaymentProvider(),
      );

      const finalized = await finalizeAdmissionAfterPayment(
        {
          paymentId: secondVerification.paymentId,
          applicationId: fixture.applicationId,
          providerReference: secondVerification.providerReference,
          providerTransactionId: secondVerification.providerTransactionId,
          responseCode: secondVerification.responseCode,
        },
        testPrisma,
      );

      recordAdmissionFixtureOwnership(fixture, {
        userId: finalized.userId,
        studentId: finalized.studentId,
        guardianId: finalized.guardianId,
      });

      // Now the first (EXPIRED) attempt is independently verified as paid.
      const firstVerification = await verifyPaymentForFinalizationService(
        firstAttempt.paymentId,
        testPrisma,
        createCustomVerifyMockProvider((input) => ({
          verified: true,
          providerReference: input.providerReference,
          amount: input.amount,
          currency: input.currency,
          status: "VALID",
          providerTransactionId: "TXN-LATE-DUP",
          validationId: "VAL-LATE-DUP",
          bankTranId: "BANK-LATE-DUP",
          responseCode: "VALID",
        })),
      );

      const duplicateResult = await finalizeAdmissionAfterPayment(
        {
          paymentId: firstVerification.paymentId,
          applicationId: fixture.applicationId,
          providerReference: firstVerification.providerReference,
          providerTransactionId: firstVerification.providerTransactionId,
          responseCode: firstVerification.responseCode,
          validationId: firstVerification.validationId,
          bankTranId: firstVerification.bankTranId,
        },
        testPrisma,
      );

      assert.equal(duplicateResult.alreadyFinalized, true);
      assert.equal(duplicateResult.duplicateCharge, true);
      assert.equal(duplicateResult.studentId, finalized.studentId);

      const duplicatePayment = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: firstAttempt.paymentId },
      });
      assert.equal(duplicatePayment.status, "REFUND_PENDING");
      assert.equal(duplicatePayment.providerTransactionId, "TXN-LATE-DUP");
      assert.equal(duplicatePayment.validationId, "VAL-LATE-DUP");
      assert.equal(duplicatePayment.bankTranId, "BANK-LATE-DUP");
      assert.equal(duplicatePayment.providerResponseCode, "VALID");
      assert.equal(duplicatePayment.gatewayResponseCode, "VALID");
      assert.ok(duplicatePayment.paidAt !== null);

      // Retrying finalization of the REFUND_PENDING duplicate is idempotent.
      const duplicateRetry = await finalizeAdmissionAfterPayment(
        {
          paymentId: firstVerification.paymentId,
          applicationId: fixture.applicationId,
          providerReference: firstVerification.providerReference,
          providerTransactionId: firstVerification.providerTransactionId,
          responseCode: firstVerification.responseCode,
          validationId: firstVerification.validationId,
          bankTranId: firstVerification.bankTranId,
        },
        testPrisma,
      );

      assert.equal(duplicateRetry.alreadyFinalized, true);
      assert.equal(duplicateRetry.duplicateCharge, true);

      // Exactly one Student record exists for the application.
      const students = await testPrisma.student.findMany({
        where: { admissionApplicationId: fixture.applicationId },
      });
      assert.equal(students.length, 1);

      // Second attempt remains PAID; first attempt remains REFUND_PENDING.
      const paidPayment = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: secondAttempt.paymentId },
      });
      assert.equal(paidPayment.status, "PAID");
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });
});
