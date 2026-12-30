import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  PaymentProvider,
  VerifyProviderPaymentInput,
  VerifyProviderPaymentResult,
} from "@/src/modules/payment/providers/payment-provider.types";
import { createAndInitiatePaymentService } from "@/src/modules/payment/services/payment.service";
import {
  handleSSLCommerzIpnService,
  handleSSLCommerzSuccessCallbackService,
} from "@/src/modules/payment/services/sslcommerz-notification.service";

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

function createFakeSSLCommerzProvider(
  verifyHandler: (
    input: VerifyProviderPaymentInput,
  ) => Promise<VerifyProviderPaymentResult> | VerifyProviderPaymentResult,
): PaymentProvider {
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
      return verifyHandler(input);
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

describe("payment phase 4 sslcommerz ipn and callback integration", { concurrency: false }, () => {
  it("handles duplicate IPN calls idempotently with a single finalization and no Enrollment", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);
    const provider = createFakeSSLCommerzProvider((input) => ({
      verified: true,
      providerReference: input.providerReference,
      amount: input.amount,
      currency: input.currency,
      status: "VALID",
      providerTransactionId: "BANK-DUP-001",
      validationId: "VAL-DUP-001",
      bankTranId: "BANK-DUP-001",
      responseCode: "VALID",
    }));

    try {
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase 4 Applicant",
          successUrl: "https://example.test/api/payment/sslcommerz/success",
          cancelUrl: "https://example.test/api/payment/sslcommerz/cancel",
          failureUrl: "https://example.test/api/payment/sslcommerz/fail",
          ipnUrl: "https://example.test/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      assert.ok(initiated.providerReference);

      const first = await handleSSLCommerzIpnService(
        {
          tran_id: initiated.providerReference,
          val_id: "VAL-DUP-001",
          status: "VALID",
        },
        { repositoryClient: testPrisma, providerOverride: provider },
      );

      assert.equal(first.httpStatus, 200);
      assert.equal(first.outcome, "finalized");

      const application = await testPrisma.admissionApplication.findUniqueOrThrow({
        where: { id: fixture.applicationId },
      });
      assert.equal(application.status, "PAYMENT_COMPLETED");
      assert.ok(application.userId);

      const students = await testPrisma.student.findMany({
        where: { admissionApplicationId: fixture.applicationId },
        include: { guardians: true },
      });
      assert.equal(students.length, 1);

      recordAdmissionFixtureOwnership(fixture, {
        userId: application.userId,
        studentId: students[0].id,
        guardianId: students[0].guardians[0]?.guardianId,
      });

      const enrollments = await testPrisma.enrollment.findMany({
        where: { studentId: students[0].id },
      });
      assert.equal(enrollments.length, 0);

      // Second duplicate IPN call returns 200 already_finalized without duplicating records.
      const second = await handleSSLCommerzIpnService(
        {
          tran_id: initiated.providerReference,
          val_id: "VAL-DUP-001",
          status: "VALID",
        },
        { repositoryClient: testPrisma, providerOverride: provider },
      );

      assert.equal(second.httpStatus, 200);
      assert.equal(second.outcome, "already_finalized");

      const studentsAfterRetry = await testPrisma.student.findMany({
        where: { admissionApplicationId: fixture.applicationId },
      });
      assert.equal(studentsAfterRetry.length, 1);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("rejects forged IPN with fake status=VALID when server-side validation fails", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);
    const rejectingProvider = createFakeSSLCommerzProvider(() => ({
      verified: false,
      status: "FAILED",
      responseCode: "FAILED",
    }));

    try {
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase 4 Applicant",
          successUrl: "https://example.test/api/payment/sslcommerz/success",
          cancelUrl: "https://example.test/api/payment/sslcommerz/cancel",
          failureUrl: "https://example.test/api/payment/sslcommerz/fail",
          ipnUrl: "https://example.test/api/payment/sslcommerz/ipn",
        },
        rejectingProvider,
        testPrisma,
      );

      assert.ok(initiated.providerReference);

      const result = await handleSSLCommerzIpnService(
        {
          tran_id: initiated.providerReference,
          val_id: "FORGED-VAL",
          status: "VALID",
        },
        { repositoryClient: testPrisma, providerOverride: rejectingProvider },
      );

      assert.equal(result.httpStatus, 400);
      assert.equal(result.outcome, "verification_failed");

      const payment = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: initiated.paymentId },
      });
      assert.equal(payment.status, "INITIATED");

      const application = await testPrisma.admissionApplication.findUniqueOrThrow({
        where: { id: fixture.applicationId },
      });
      assert.equal(application.status, "APPROVED_AWAITING_PAYMENT");
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("never downgrades a PAID payment on out-of-order FAILED or CANCELLED IPN", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);
    const provider = createFakeSSLCommerzProvider((input) => ({
      verified: true,
      providerReference: input.providerReference,
      amount: input.amount,
      currency: input.currency,
      status: "VALID",
      providerTransactionId: "BANK-OOO-001",
      validationId: "VAL-OOO-001",
      bankTranId: "BANK-OOO-001",
      responseCode: "VALID",
    }));

    try {
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase 4 Applicant",
          successUrl: "https://example.test/api/payment/sslcommerz/success",
          cancelUrl: "https://example.test/api/payment/sslcommerz/cancel",
          failureUrl: "https://example.test/api/payment/sslcommerz/fail",
          ipnUrl: "https://example.test/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      assert.ok(initiated.providerReference);

      const finalized = await handleSSLCommerzIpnService(
        {
          tran_id: initiated.providerReference,
          val_id: "VAL-OOO-001",
          status: "VALID",
        },
        { repositoryClient: testPrisma, providerOverride: provider },
      );
      assert.equal(finalized.outcome, "finalized");

      const application = await testPrisma.admissionApplication.findUniqueOrThrow({
        where: { id: fixture.applicationId },
      });
      const student = await testPrisma.student.findUniqueOrThrow({
        where: { admissionApplicationId: fixture.applicationId },
        include: { guardians: true },
      });
      recordAdmissionFixtureOwnership(fixture, {
        userId: application.userId ?? undefined,
        studentId: student.id,
        guardianId: student.guardians[0]?.guardianId,
      });

      const lateFailed = await handleSSLCommerzIpnService(
        {
          tran_id: initiated.providerReference,
          status: "FAILED",
        },
        { repositoryClient: testPrisma, providerOverride: provider },
      );
      assert.equal(lateFailed.httpStatus, 200);
      assert.equal(lateFailed.outcome, "already_finalized");

      const lateCancelled = await handleSSLCommerzIpnService(
        {
          tran_id: initiated.providerReference,
          status: "CANCELLED",
        },
        { repositoryClient: testPrisma, providerOverride: provider },
      );
      assert.equal(lateCancelled.httpStatus, 200);
      assert.equal(lateCancelled.outcome, "already_finalized");

      const payment = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: initiated.paymentId },
      });
      assert.equal(payment.status, "PAID");
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("finalizes exactly once under concurrent success callback and IPN calls", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);
    const provider = createFakeSSLCommerzProvider(async (input) => {
      await new Promise((resolve) => setTimeout(resolve, 25));
      return {
        verified: true,
        providerReference: input.providerReference,
        amount: input.amount,
        currency: input.currency,
        status: "VALIDATED",
        providerTransactionId: "BANK-CONC-001",
        validationId: "VAL-CONC-001",
        bankTranId: "BANK-CONC-001",
        responseCode: "VALIDATED",
      };
    });

    try {
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase 4 Applicant",
          successUrl: "https://example.test/api/payment/sslcommerz/success",
          cancelUrl: "https://example.test/api/payment/sslcommerz/cancel",
          failureUrl: "https://example.test/api/payment/sslcommerz/fail",
          ipnUrl: "https://example.test/api/payment/sslcommerz/ipn",
        },
        provider,
        testPrisma,
      );

      assert.ok(initiated.providerReference);

      const callbackForm = new FormData();
      callbackForm.set("tran_id", initiated.providerReference);
      callbackForm.set("val_id", "VAL-CONC-001");
      callbackForm.set("status", "VALID");

      const [ipnResult, successResult] = await Promise.all([
        handleSSLCommerzIpnService(
          {
            tran_id: initiated.providerReference,
            val_id: "VAL-CONC-001",
            status: "VALID",
          },
          { repositoryClient: testPrisma, providerOverride: provider },
        ),
        handleSSLCommerzSuccessCallbackService(callbackForm, {
          repositoryClient: testPrisma,
          providerOverride: provider,
        }),
      ]);

      assert.equal(ipnResult.httpStatus, 200);
      assert.ok(successResult !== null);
      assert.equal(successResult.httpStatus, 200);

      const outcomes = [ipnResult.outcome, successResult.outcome].sort();
      assert.deepEqual(outcomes, ["already_finalized", "finalized"]);

      const application = await testPrisma.admissionApplication.findUniqueOrThrow({
        where: { id: fixture.applicationId },
      });
      const students = await testPrisma.student.findMany({
        where: { admissionApplicationId: fixture.applicationId },
        include: { guardians: true },
      });
      assert.equal(students.length, 1);

      recordAdmissionFixtureOwnership(fixture, {
        userId: application.userId ?? undefined,
        studentId: students[0].id,
        guardianId: students[0].guardians[0]?.guardianId,
      });
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("conservatively marks INITIATED payment FAILED/CANCELLED only after server verification fails, and returns 502 on provider error", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);
    const notFoundProvider = createFakeSSLCommerzProvider(() => ({
      verified: false,
      responseCode: "SSLCOMMERZ_NOT_FOUND",
    }));
    const errorProvider = createFakeSSLCommerzProvider(() => {
      throw new Error("SSLCOMMERZ timeout");
    });

    try {
      const initiated = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600.00",
          currency: "BDT",
          customerName: "Phase 4 Applicant",
          successUrl: "https://example.test/api/payment/sslcommerz/success",
          cancelUrl: "https://example.test/api/payment/sslcommerz/cancel",
          failureUrl: "https://example.test/api/payment/sslcommerz/fail",
          ipnUrl: "https://example.test/api/payment/sslcommerz/ipn",
        },
        notFoundProvider,
        testPrisma,
      );

      assert.ok(initiated.providerReference);

      // Transient provider error returns 502 without changing payment status.
      const transient = await handleSSLCommerzIpnService(
        {
          tran_id: initiated.providerReference,
          status: "FAILED",
        },
        { repositoryClient: testPrisma, providerOverride: errorProvider },
      );
      assert.equal(transient.httpStatus, 502);
      assert.equal(transient.outcome, "provider_error");

      const stillInitiated = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: initiated.paymentId },
      });
      assert.equal(stillInitiated.status, "INITIATED");

      // Confirmed unverified FAILED IPN marks INITIATED -> FAILED.
      const marked = await handleSSLCommerzIpnService(
        {
          tran_id: initiated.providerReference,
          status: "FAILED",
        },
        { repositoryClient: testPrisma, providerOverride: notFoundProvider },
      );
      assert.equal(marked.httpStatus, 200);
      assert.equal(marked.outcome, "marked_failed");

      const failedRow = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: { id: initiated.paymentId },
      });
      assert.equal(failedRow.status, "FAILED");
      assert.equal(failedRow.providerResponseCode, "FAILED");
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });
});
