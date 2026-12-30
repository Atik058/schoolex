import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

import type { PrismaClient } from "@/generated/prisma/client";
import {
  createAndInitiatePaymentService,
  PaymentServiceError,
} from "@/src/modules/payment/services/payment.service";
import { MockPaymentProvider } from "@/src/modules/payment/providers/mock/mock-payment.provider";
import type { PaymentProvider } from "@/src/modules/payment/providers/payment-provider.types";
import {
  isExpectedActivePaymentConflict,
  markPaymentAsPaid,
} from "@/src/modules/payment/repositories/payment.repository";

import {
  assertTestDatabaseSafe,
  createTestPrismaClient,
  disposeTestPrismaClient,
} from "../helpers/test-database";
import {
  cleanupAdmissionApplicationFixture,
  createAdmissionApplicationFixture,
} from "../helpers/admission-fixtures";

const sslCommerzTestProvider: PaymentProvider = {
  name: "SSLCOMMERZ",
  checkoutCreationCapabilities: {
    createIsIdempotent: false,
    reconciliation: "none",
    safeToCreateAfterDefiniteNotFound: false,
  },
  async createPayment() {
    throw new Error("SSLCOMMERZ test provider must not be called.");
  },
  async verifyPayment() {
    throw new Error("SSLCOMMERZ test provider must not be called.");
  },
};

let testPrisma: PrismaClient;

before(async () => {
  testPrisma = createTestPrismaClient();
  await assertTestDatabaseSafe(testPrisma);
});

after(async () => {
  await disposeTestPrismaClient(testPrisma);
});

describe("basic payment repository integration", { concurrency: false }, () => {
  it("creates a payment with the expected PostgreSQL state", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const result = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600",
          currency: "BDT",
          customerName: "Integration Applicant",
          successUrl: "https://example.test/success",
          cancelUrl: "https://example.test/cancel",
          failureUrl: "https://example.test/failure",
        },
        new MockPaymentProvider(),
        testPrisma,
      );

      const payment = await testPrisma.admissionPayment.findUniqueOrThrow({
        where: {
          id: result.paymentId,
        },
      });

      assert.equal(payment.applicationId, fixture.applicationId);
      assert.equal(payment.gateway, "MOCK");
      assert.equal(payment.amount.toString(), "600");
      assert.equal(payment.currency, "BDT");
      assert.equal(payment.status, "INITIATED");
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("reuses one active attempt for repeated payment creation", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const input = {
        applicationId: fixture.applicationId,
        amount: "600",
        currency: "BDT",
        customerName: "Integration Applicant",
        successUrl: "https://example.test/success",
        cancelUrl: "https://example.test/cancel",
        failureUrl: "https://example.test/failure",
      };

      const first = await createAndInitiatePaymentService(
        input,
        new MockPaymentProvider(),
        testPrisma,
      );
      const second = await createAndInitiatePaymentService(
        input,
        new MockPaymentProvider(),
        testPrisma,
      );

      assert.equal(first.paymentId, second.paymentId);

      const activePayments = await testPrisma.admissionPayment.findMany({
        where: {
          applicationId: fixture.applicationId,
          status: {
            in: ["PENDING", "INITIATED"],
          },
        },
      });

      assert.equal(activePayments.length, 1);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("prevents competing active gateways and enforces the partial unique index", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600",
          currency: "BDT",
          customerName: "Integration Applicant",
          successUrl: "https://example.test/success",
          cancelUrl: "https://example.test/cancel",
          failureUrl: "https://example.test/failure",
        },
        new MockPaymentProvider(),
        testPrisma,
      );

      await assert.rejects(
        createAndInitiatePaymentService(
          {
            applicationId: fixture.applicationId,
            amount: "600",
            currency: "BDT",
            customerName: "Integration Applicant",
            successUrl: "https://example.test/success",
            cancelUrl: "https://example.test/cancel",
            failureUrl: "https://example.test/failure",
          },
          sslCommerzTestProvider,
          testPrisma,
        ),
        (error: unknown) =>
          error instanceof PaymentServiceError &&
          error.code === "PAYMENT_ACTIVE_ATTEMPT_CONFLICT",
      );

      await assert.rejects(
        testPrisma.admissionPayment.create({
          data: {
            applicationId: fixture.applicationId,
            gateway: "SSLCOMMERZ",
            amount: "600",
            currency: "BDT",
            status: "PENDING",
          },
        }),
        (error: unknown) =>
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2002",
      );

      const activePayments = await testPrisma.admissionPayment.findMany({
        where: {
          applicationId: fixture.applicationId,
          status: {
            in: ["PENDING", "INITIATED"],
          },
        },
      });

      assert.equal(activePayments.length, 1);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("rejects replacement creation after a payment becomes paid", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      const created = await createAndInitiatePaymentService(
        {
          applicationId: fixture.applicationId,
          amount: "600",
          currency: "BDT",
          customerName: "Integration Applicant",
          successUrl: "https://example.test/success",
          cancelUrl: "https://example.test/cancel",
          failureUrl: "https://example.test/failure",
        },
        new MockPaymentProvider(),
        testPrisma,
      );

      const marked = await markPaymentAsPaid(
        {
          paymentId: created.paymentId,
          providerReference: created.providerReference!,
          providerTransactionId: created.providerReference ?? undefined,
          responseCode: "MOCK_SUCCESS",
        },
        testPrisma,
      );

      assert.equal(marked.payment.status, "PAID");

      await assert.rejects(
        createAndInitiatePaymentService(
          {
            applicationId: fixture.applicationId,
            amount: "600",
            currency: "BDT",
            customerName: "Integration Applicant",
            successUrl: "https://example.test/success",
            cancelUrl: "https://example.test/cancel",
            failureUrl: "https://example.test/failure",
          },
          new MockPaymentProvider(),
          testPrisma,
        ),
        (error: unknown) =>
          error instanceof PaymentServiceError &&
          error.code === "PAYMENT_ALREADY_COMPLETED",
      );

      const paidPayment =
        await testPrisma.admissionPayment.findUniqueOrThrow({
          where: {
            id: created.paymentId,
          },
        });

      assert.equal(paidPayment.status, "PAID");
      assert.equal(paidPayment.providerReference, created.providerReference);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("does not classify an unrelated P2002 violation as an active-payment conflict", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      await assert.rejects(
        testPrisma.class.create({
          data: {
            name: fixture.className,
            sortOrder: 999_998,
          },
        }),
        (error: unknown) => {
          assert.equal(
            typeof error === "object" &&
              error !== null &&
              "code" in error &&
              error.code,
            "P2002",
          );

          assert.equal(isExpectedActivePaymentConflict(error), false);
          return true;
        },
      );
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });
});
