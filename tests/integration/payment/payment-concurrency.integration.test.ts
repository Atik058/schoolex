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
  createOrReusePaymentRecord,
  type SerializableTransactionRunner,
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

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return {
    promise,
    resolve,
  };
}

describe("payment concurrency integration", { concurrency: false }, () => {
  it("serializes simultaneous creation requests for one application", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);
    const provider = new MockPaymentProvider();
    const gate = deferred();

    try {
      const input = {
        applicationId: fixture.applicationId,
        amount: "600",
        currency: "BDT",
        customerName: "Concurrent Applicant",
        successUrl: "https://example.test/success",
        cancelUrl: "https://example.test/cancel",
        failureUrl: "https://example.test/failure",
      };

      const first = gate.promise.then(() =>
        createAndInitiatePaymentService(input, provider, testPrisma),
      );
      const second = gate.promise.then(() =>
        createAndInitiatePaymentService(input, provider, testPrisma),
      );

      gate.resolve();

      const results = await Promise.all([first, second]);
      assert.equal(results[0].paymentId, results[1].paymentId);

      const activePayments = await testPrisma.admissionPayment.findMany({
        where: {
          applicationId: fixture.applicationId,
          status: {
            in: ["PENDING", "INITIATED"],
          },
        },
      });

      assert.equal(activePayments.length, 1);
      assert.equal(activePayments[0]?.id, results[0].paymentId);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("serializes competing gateways and preserves the partial unique index", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);
    const gate = deferred();

    try {
      const input = {
        applicationId: fixture.applicationId,
        amount: "600",
        currency: "BDT",
        customerName: "Concurrent Applicant",
        successUrl: "https://example.test/success",
        cancelUrl: "https://example.test/cancel",
        failureUrl: "https://example.test/failure",
      };

      const mockRequest = gate.promise.then(() =>
        createAndInitiatePaymentService(
          input,
          new MockPaymentProvider(),
          testPrisma,
        ),
      );
      const sslRequest = gate.promise.then(() =>
        createAndInitiatePaymentService(
          input,
          sslCommerzTestProvider,
          testPrisma,
        ),
      );

      gate.resolve();

      const settled = await Promise.allSettled([mockRequest, sslRequest]);
      const fulfilled = settled.filter(
        (result): result is PromiseFulfilledResult<
          Awaited<typeof mockRequest>
        > => result.status === "fulfilled",
      );
      const rejected = settled.filter(
        (result): result is PromiseRejectedResult =>
          result.status === "rejected",
      );

      assert.equal(fulfilled.length, 1);
      assert.equal(rejected.length, 1);
      assert.ok(
        rejected[0].reason instanceof PaymentServiceError &&
          rejected[0].reason.code === "PAYMENT_ACTIVE_ATTEMPT_CONFLICT",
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
      assert.equal(activePayments[0]?.id, fulfilled[0].value.paymentId);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("keeps application locks isolated across different applications", async () => {
    const firstFixture =
      await createAdmissionApplicationFixture(testPrisma);
    const secondFixture =
      await createAdmissionApplicationFixture(testPrisma);

    try {
      const gate = deferred();
      const firstRequest = gate.promise.then(() =>
        createAndInitiatePaymentService(
          {
            applicationId: firstFixture.applicationId,
            amount: "600",
            currency: "BDT",
            customerName: "First Applicant",
            successUrl: "https://example.test/success",
            cancelUrl: "https://example.test/cancel",
            failureUrl: "https://example.test/failure",
          },
          new MockPaymentProvider(),
          testPrisma,
        ),
      );
      const secondRequest = gate.promise.then(() =>
        createAndInitiatePaymentService(
          {
            applicationId: secondFixture.applicationId,
            amount: "600",
            currency: "BDT",
            customerName: "Second Applicant",
            successUrl: "https://example.test/success",
            cancelUrl: "https://example.test/cancel",
            failureUrl: "https://example.test/failure",
          },
          new MockPaymentProvider(),
          testPrisma,
        ),
      );

      gate.resolve();

      const results = await Promise.all([firstRequest, secondRequest]);
      assert.notEqual(results[0].paymentId, results[1].paymentId);

      const payments = await testPrisma.admissionPayment.findMany({
        where: {
          applicationId: {
            in: [
              firstFixture.applicationId,
              secondFixture.applicationId,
            ],
          },
          status: {
            in: ["PENDING", "INITIATED"],
          },
        },
      });

      assert.equal(payments.length, 2);
      assert.deepEqual(
        new Set(payments.map((payment) => payment.applicationId)),
        new Set([
          firstFixture.applicationId,
          secondFixture.applicationId,
        ]),
      );
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, firstFixture);
      await cleanupAdmissionApplicationFixture(testPrisma, secondFixture);
    }
  });

  it("retries P2034 and does not duplicate the active payment", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      let attempts = 0;
      const runner: SerializableTransactionRunner = async (operation) => {
        attempts += 1;

        if (attempts === 1) {
          throw Object.assign(new Error("deterministic serialization conflict"), {
            code: "P2034",
          });
        }

        return testPrisma.$transaction(operation, {
          isolationLevel: "Serializable",
        });
      };

      const payment = await createOrReusePaymentRecord(
        {
          applicationId: fixture.applicationId,
          gateway: "MOCK",
          amount: "600",
          currency: "BDT",
        },
        testPrisma,
        runner,
      );

      assert.equal(attempts, 2);

      const activePayments = await testPrisma.admissionPayment.findMany({
        where: {
          applicationId: fixture.applicationId,
          status: {
            in: ["PENDING", "INITIATED"],
          },
        },
      });

      assert.equal(activePayments.length, 1);
      assert.equal(activePayments[0]?.id, payment.id);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("does not retry non-P2034 errors", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      let attempts = 0;
      const runner: SerializableTransactionRunner = async () => {
        attempts += 1;
        throw Object.assign(new Error("deterministic non-retryable error"), {
          code: "P2025",
        });
      };

      await assert.rejects(
        createOrReusePaymentRecord(
          {
            applicationId: fixture.applicationId,
            gateway: "MOCK",
            amount: "600",
            currency: "BDT",
          },
          testPrisma,
          runner,
        ),
        (error: unknown) =>
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2025",
      );

      assert.equal(attempts, 1);

      const payments = await testPrisma.admissionPayment.findMany({
        where: {
          applicationId: fixture.applicationId,
        },
      });

      assert.equal(payments.length, 0);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });

  it("propagates P2034 after retry exhaustion", async () => {
    const fixture = await createAdmissionApplicationFixture(testPrisma);

    try {
      let attempts = 0;
      const runner: SerializableTransactionRunner = async () => {
        attempts += 1;
        throw Object.assign(new Error("deterministic serialization conflict"), {
          code: "P2034",
        });
      };

      await assert.rejects(
        createOrReusePaymentRecord(
          {
            applicationId: fixture.applicationId,
            gateway: "MOCK",
            amount: "600",
            currency: "BDT",
          },
          testPrisma,
          runner,
        ),
        (error: unknown) =>
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === "P2034",
      );

      assert.equal(attempts, 3);

      const payments = await testPrisma.admissionPayment.findMany({
        where: {
          applicationId: fixture.applicationId,
        },
      });

      assert.equal(payments.length, 0);
    } finally {
      await cleanupAdmissionApplicationFixture(testPrisma, fixture);
    }
  });
});
