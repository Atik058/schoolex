import "server-only";

import { randomUUID } from "node:crypto";

import { prisma } from "@/src/lib/prisma";
import type {
  Prisma,
  PrismaClient,
} from "@/generated/prisma/client";

import { lockAdmissionApplication } from "@/src/modules/admission/repositories/admission-payment-lock.repository";

import type { PaymentProviderName } from "../providers/payment-provider.types";

const ACTIVE_PAYMENT_UNIQUE_INDEX =
  "AdmissionPayment_one_active_per_application_key";
const TRANSACTION_RETRY_LIMIT = 3;
const CHECKOUT_CLAIM_LEASE_MS = 2 * 60 * 1000;

export type SerializableTransactionRunner = <T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
) => Promise<T>;

function defaultSerializableTransactionRunner(
  repositoryClient: PrismaClient,
): SerializableTransactionRunner {
  return (operation) =>
    repositoryClient.$transaction(operation, {
      isolationLevel: "Serializable",
    });
}

export type PaymentRepositoryErrorCode =
  | "PAYMENT_ALREADY_COMPLETED"
  | "PAYMENT_ACTIVE_ATTEMPT_CONFLICT";

export class PaymentRepositoryError extends Error {
  constructor(
    public readonly code: PaymentRepositoryErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PaymentRepositoryError";
  }
}

// -----------------------------------------------------------------------------
// PAYMENT SELECT
// -----------------------------------------------------------------------------

const paymentSelect = {
  id: true,
  applicationId: true,
  gateway: true,
  status: true,
  amount: true,
  currency: true,
  providerReference: true,
  providerSessionId: true,
  providerTransactionId: true,
  checkoutUrl: true,
  initiatedAt: true,
  checkoutExpiresAt: true,
  checkoutCreationState: true,
  checkoutIdempotencyKey: true,
  checkoutClaimToken: true,
  checkoutClaimedAt: true,
  checkoutClaimExpiresAt: true,
  checkoutLastError: true,
} satisfies Prisma.AdmissionPaymentSelect;

// -----------------------------------------------------------------------------
// CREATE PAYMENT RECORD
// -----------------------------------------------------------------------------

export async function createPaymentRecord(
  input: {
    applicationId: string;
    gateway: PaymentProviderName;
    amount: Prisma.AdmissionPaymentUncheckedCreateInput["amount"];
    currency: string;
  },
  repositoryClient: PrismaClient = prisma,
) {
  return createOrReusePaymentRecord(input, repositoryClient);
}

// -----------------------------------------------------------------------------
// FIND PAYMENT
// -----------------------------------------------------------------------------

export async function findPaymentById(
  paymentId: string,
  repositoryClient: PrismaClient = prisma,
) {
  return repositoryClient.admissionPayment.findUnique({
    where: { id: paymentId },
    select: paymentSelect,
  });
}

// -----------------------------------------------------------------------------
// PROVIDER CHECKOUT CREATION CLAIM
// -----------------------------------------------------------------------------

export type CheckoutCreationClaim =
  | {
      kind: "claimed";
      payment: SelectedAdmissionPayment;
      claimToken: string;
      previousState: SelectedAdmissionPayment["checkoutCreationState"];
    }
  | {
      kind: "unavailable";
      payment: SelectedAdmissionPayment;
    };

export async function acquireCheckoutCreationClaim(
  paymentId: string,
  repositoryClient: PrismaClient = prisma,
): Promise<CheckoutCreationClaim> {
  const now = new Date();
  const claimToken = randomUUID();
  return repositoryClient.$transaction(async (tx) => {
    const lockedPayments = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "AdmissionPayment"
      WHERE "id" = ${paymentId}::uuid
      FOR UPDATE
    `;

    if (lockedPayments.length === 0) {
      throw new Error("Payment record was not found.");
    }

    const payment = await tx.admissionPayment.findUnique({
      where: { id: paymentId },
      select: paymentSelect,
    });

    if (!payment) {
      throw new Error("Payment record was not found.");
    }

    const canClaim =
      (payment.status === "PENDING" ||
        payment.status === "INITIATED") &&
      payment.providerReference === null &&
      (payment.checkoutCreationState === "IDLE" ||
        payment.checkoutCreationState === "FAILED" ||
        payment.checkoutCreationState === "UNKNOWN" ||
        (payment.checkoutCreationState === "CLAIMED" &&
          payment.checkoutClaimExpiresAt !== null &&
          payment.checkoutClaimExpiresAt.getTime() <= now.getTime()));

    if (!canClaim) {
      return {
        kind: "unavailable",
        payment,
      };
    }

    const previousState = payment.checkoutCreationState;
    const claimedPayment = await tx.admissionPayment.update({
      where: { id: paymentId },
      data: {
        checkoutCreationState: "CLAIMED",
        checkoutClaimToken: claimToken,
        checkoutClaimedAt: now,
        checkoutClaimExpiresAt: new Date(
          now.getTime() + CHECKOUT_CLAIM_LEASE_MS,
        ),
        checkoutLastError: null,
      },
      select: paymentSelect,
    });

    return {
      kind: "claimed",
      payment: claimedPayment,
      claimToken,
      previousState,
    };
  });
}

export async function completeCheckoutCreation(
  input: {
    paymentId: string;
    claimToken: string;
    providerReference: string;
    providerSessionId?: string;
    checkoutUrl?: string;
    checkoutExpiresAt?: Date;
  },
  repositoryClient: PrismaClient = prisma,
) {
  const result = await repositoryClient.admissionPayment.updateMany({
    where: {
      id: input.paymentId,
      status: {
        in: ["PENDING", "INITIATED"],
      },
      providerReference: null,
      checkoutCreationState: "CLAIMED",
      checkoutClaimToken: input.claimToken,
    },
    data: {
      status: "INITIATED",
      providerReference: input.providerReference,
      providerSessionId: input.providerSessionId,
      checkoutUrl: input.checkoutUrl,
      checkoutExpiresAt: input.checkoutExpiresAt ?? null,
      initiatedAt: new Date(),
      checkoutCreationState: "CREATED",
      checkoutClaimToken: null,
      checkoutClaimedAt: null,
      checkoutClaimExpiresAt: null,
      checkoutLastError: null,
    },
  });

  const payment = await findPaymentById(input.paymentId, repositoryClient);

  if (!payment) {
    throw new Error("Payment record was not found.");
  }

  if (result.count === 1) {
    return payment;
  }

  if (payment.providerReference) {
    return payment;
  }

  throw new Error("Unable to complete payment checkout creation.");
}

export async function recordCheckoutCreationFailure(
  input: {
    paymentId: string;
    claimToken: string;
    outcome: "FAILED" | "UNKNOWN";
    errorMessage: string;
  },
  repositoryClient: PrismaClient = prisma,
) {
  await repositoryClient.admissionPayment.updateMany({
    where: {
      id: input.paymentId,
      checkoutCreationState: "CLAIMED",
      checkoutClaimToken: input.claimToken,
    },
    data: {
      checkoutCreationState: input.outcome,
      checkoutClaimToken: null,
      checkoutClaimedAt: null,
      checkoutClaimExpiresAt: null,
      checkoutLastError: input.errorMessage.slice(0, 4000),
    },
  });
}

// -----------------------------------------------------------------------------
// CREATE OR REUSE PAYMENT RECORD
// -----------------------------------------------------------------------------

type CreateOrReusePaymentInput = {
  applicationId: string;
  gateway: PaymentProviderName;
  amount: Prisma.AdmissionPaymentUncheckedCreateInput["amount"];
  currency: string;
};

type SelectedAdmissionPayment = Prisma.AdmissionPaymentGetPayload<{
  select: typeof paymentSelect;
}>;

type ActivePaymentDecision =
  | { kind: "active"; payment: SelectedAdmissionPayment }
  | { kind: "none" }
  | { kind: "paid" }
  | { kind: "gateway-conflict" };

function isPrismaErrorCode(error: unknown, code: string): boolean {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  ) {
    return true;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "cause" in error
  ) {
    const cause = error.cause;

    if (
      typeof cause === "object" &&
      cause !== null &&
      "originalCode" in cause &&
      cause.originalCode === "40001"
    ) {
      return code === "P2034";
    }

    return isPrismaErrorCode(cause, code);
  }

  return false;
}

export function isExpectedActivePaymentConflict(error: unknown): boolean {
  if (
    typeof error !== "object" ||
    error === null ||
    !("code" in error) ||
    error.code !== "P2002" ||
    !("meta" in error)
  ) {
    return false;
  }

  const metadata = error.meta;

  if (
    typeof metadata !== "object" ||
    metadata === null ||
    !("target" in metadata)
  ) {
    return false;
  }

  const target = metadata.target;

  return (
    target === ACTIVE_PAYMENT_UNIQUE_INDEX ||
    (Array.isArray(target) &&
      target.length === 1 &&
      target[0] === "applicationId")
  );
}

function throwPaymentAlreadyCompleted(): never {
  throw new PaymentRepositoryError(
    "PAYMENT_ALREADY_COMPLETED",
    "Admission payment has already been completed.",
  );
}

function throwActivePaymentGatewayConflict(): never {
  throw new PaymentRepositoryError(
    "PAYMENT_ACTIVE_ATTEMPT_CONFLICT",
    "An active payment attempt already exists with a different provider.",
  );
}

async function expireOverduePaymentAttempts(
  tx: Prisma.TransactionClient,
  applicationId: string,
  now: Date,
) {
  await tx.admissionPayment.updateMany({
    where: {
      applicationId,
      status: {
        in: ["PENDING", "INITIATED"],
      },
      checkoutCreationState: {
        not: "CLAIMED",
      },
      checkoutExpiresAt: {
        lte: now,
      },
    },
    data: {
      status: "EXPIRED",
    },
  });
}

async function findActivePaymentAttempt(
  tx: Prisma.TransactionClient,
  input: CreateOrReusePaymentInput,
): Promise<ActivePaymentDecision> {
  const paidPayment = await tx.admissionPayment.findFirst({
    where: {
      applicationId: input.applicationId,
      status: "PAID",
    },
    select: {
      id: true,
    },
  });

  if (paidPayment) {
    return { kind: "paid" };
  }

  const activePayment = await tx.admissionPayment.findFirst({
    where: {
      applicationId: input.applicationId,
      status: {
        in: ["PENDING", "INITIATED"],
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    select: paymentSelect,
  });

  if (activePayment && activePayment.gateway !== input.gateway) {
    return { kind: "gateway-conflict" };
  }

  return activePayment
    ? { kind: "active", payment: activePayment }
    : { kind: "none" };
}

async function findWinningPaymentAttempt(
  input: CreateOrReusePaymentInput,
  repositoryClient: PrismaClient = prisma,
  transactionRunner?: SerializableTransactionRunner,
) {
  const runTransaction =
    transactionRunner ??
    defaultSerializableTransactionRunner(repositoryClient);

  for (let attempt = 1; attempt <= TRANSACTION_RETRY_LIMIT; attempt++) {
    try {
      return await runTransaction(async (tx) => {
        await lockAdmissionApplication(tx, input.applicationId);
        const now = new Date();

        await expireOverduePaymentAttempts(tx, input.applicationId, now);
        return findActivePaymentAttempt(tx, input);
      });
    } catch (error) {
      if (isPrismaErrorCode(error, "P2034")) {
        if (attempt < TRANSACTION_RETRY_LIMIT) {
          continue;
        }

        throw error;
      }

      throw error;
    }
  }

  throw new Error("Unable to find the winning admission payment attempt.");
}

export async function createOrReusePaymentRecord(
  input: CreateOrReusePaymentInput,
  repositoryClient: PrismaClient = prisma,
  transactionRunner?: SerializableTransactionRunner,
) {
  const runTransaction =
    transactionRunner ??
    defaultSerializableTransactionRunner(repositoryClient);

  for (let attempt = 1; attempt <= TRANSACTION_RETRY_LIMIT; attempt++) {
    try {
      const decision = await runTransaction(async (tx) => {
        await lockAdmissionApplication(tx, input.applicationId);
        const now = new Date();
        await expireOverduePaymentAttempts(tx, input.applicationId, now);

        const activePayment = await findActivePaymentAttempt(tx, input);
        if (activePayment.kind !== "none") {
          return activePayment;
        }

        const payment = await tx.admissionPayment.create({
          data: {
            applicationId: input.applicationId,
            gateway: input.gateway,
            amount: input.amount,
            currency: input.currency,
            status: "PENDING",
          },
          select: paymentSelect,
        });

        return { kind: "active" as const, payment };
      });

      if (decision.kind === "paid") {
        throwPaymentAlreadyCompleted();
      }

      if (decision.kind === "gateway-conflict") {
        throwActivePaymentGatewayConflict();
      }

      if (decision.kind === "active") {
        return decision.payment;
      }

      throw new Error("Unable to create or reuse payment record.");
    } catch (error) {
      if (isPrismaErrorCode(error, "P2034")) {
        if (attempt < TRANSACTION_RETRY_LIMIT) {
          continue;
        }

        throw error;
      }

      if (isExpectedActivePaymentConflict(error)) {
        const winner = await findWinningPaymentAttempt(
          input,
          repositoryClient,
          transactionRunner,
        );

        if (winner.kind === "active") {
          return winner.payment;
        }

        if (winner.kind === "paid") {
          throwPaymentAlreadyCompleted();
        }

        if (winner.kind === "gateway-conflict") {
          throwActivePaymentGatewayConflict();
        }
      }

      throw error;
    }
  }

  throw new Error("Unable to create or reuse payment record.");
}

// -----------------------------------------------------------------------------
// FIND PAYMENT FOR VERIFICATION
// -----------------------------------------------------------------------------

const paymentVerificationSelect = {
  id: true,
  applicationId: true,
  gateway: true,
  status: true,
  amount: true,
  currency: true,
  providerReference: true,
  providerTransactionId: true,
  providerResponseCode: true,
  validationId: true,
  bankTranId: true,
  paidAt: true,
} satisfies Prisma.AdmissionPaymentSelect;

export async function findPaymentForVerification(
  paymentId: string,
  repositoryClient: PrismaClient = prisma,
) {
  return repositoryClient.admissionPayment.findUnique({
    where: { id: paymentId },
    select: paymentVerificationSelect,
  });
}

// -----------------------------------------------------------------------------
// FIND PAYMENT BY PROVIDER REFERENCE
// -----------------------------------------------------------------------------

export async function findPaymentByProviderReference(
  providerReference: string,
  repositoryClient: PrismaClient = prisma,
) {
  return repositoryClient.admissionPayment.findUnique({
    where: { providerReference },
    select: {
      ...paymentVerificationSelect,
      application: {
        select: {
          id: true,
          status: true,
        },
      },
    },
  });
}

// -----------------------------------------------------------------------------
// RECORD NON-FINAL PAYMENT STATUS (CONSERVATIVE)
// -----------------------------------------------------------------------------

export async function recordNonFinalPaymentStatus(
  input: {
    paymentId: string;
    status: "FAILED" | "CANCELLED";
    responseCode?: string;
  },
  repositoryClient: PrismaClient = prisma,
) {
  const result = await repositoryClient.admissionPayment.updateMany({
    where: {
      id: input.paymentId,
      status: {
        in: ["PENDING", "INITIATED"],
      },
      checkoutCreationState: {
        not: "CLAIMED",
      },
    },
    data: {
      status: input.status,
      ...(input.responseCode
        ? {
            providerResponseCode: input.responseCode,
            gatewayResponseCode: input.responseCode,
          }
        : {}),
    },
  });

  return {
    updated: result.count === 1,
  };
}

// -----------------------------------------------------------------------------
// MARK PAYMENT AS PAID
// -----------------------------------------------------------------------------

export async function markPaymentAsPaid(
  input: {
    paymentId: string;
    providerReference: string;
    providerTransactionId?: string;
    responseCode?: string;
    validationId?: string;
    bankTranId?: string;
  },
  repositoryClient: PrismaClient = prisma,
) {
  const paymentToUpdate = await repositoryClient.admissionPayment.findUnique({
    where: {
      id: input.paymentId,
    },
    select: {
      applicationId: true,
    },
  });

  if (!paymentToUpdate) {
    throw new Error("Payment record was not found.");
  }

  for (let attempt = 1; attempt <= TRANSACTION_RETRY_LIMIT; attempt++) {
    try {
      return await repositoryClient.$transaction(
        async (tx) => {
          await lockAdmissionApplication(tx, paymentToUpdate.applicationId);

          const result = await tx.admissionPayment.updateMany({
            where: {
              id: input.paymentId,
              applicationId: paymentToUpdate.applicationId,
              status: {
                in: ["PENDING", "INITIATED", "EXPIRED"],
              },
              providerReference: input.providerReference,
            },
            data: {
              status: "PAID",
              providerTransactionId: input.providerTransactionId,
              providerResponseCode: input.responseCode,
              gatewayResponseCode: input.responseCode,
              validationId: input.validationId,
              bankTranId: input.bankTranId,
              paidAt: new Date(),
            },
          });

          const payment = await tx.admissionPayment.findUnique({
            where: {
              id: input.paymentId,
            },
            select: {
              id: true,
              applicationId: true,
              gateway: true,
              status: true,
              amount: true,
              currency: true,
              providerReference: true,
              providerTransactionId: true,
              providerResponseCode: true,
              validationId: true,
              bankTranId: true,
              paidAt: true,
            },
          });

          if (!payment) {
            throw new Error("Payment record was not found.");
          }

          if (payment.status === "PAID") {
            return {
              payment,
              alreadyPaid: result.count === 0,
            };
          }

          throw new Error("Unable to complete payment verification.");
        },
        {
          isolationLevel: "Serializable",
        },
      );
    } catch (error) {
      if (
        isPrismaErrorCode(error, "P2034") &&
        attempt < TRANSACTION_RETRY_LIMIT
      ) {
        continue;
      }

      throw error;
    }
  }

  throw new Error("Unable to complete payment verification.");
}

// -----------------------------------------------------------------------------
// ADMIN PAYMENT LOOKUP & MANUAL REFUND RESOLUTION
// -----------------------------------------------------------------------------

const paymentAdminSelect = {
  id: true,
  applicationId: true,
  gateway: true,
  status: true,
  amount: true,
  currency: true,
  providerReference: true,
  providerSessionId: true,
  providerTransactionId: true,
  providerResponseCode: true,
  validationId: true,
  bankTranId: true,
  checkoutCreationState: true,
  checkoutLastError: true,
  initiatedAt: true,
  paidAt: true,
  failedAt: true,
  checkoutExpiresAt: true,
  refundReference: true,
  refundAmount: true,
  refundedAt: true,
  application: {
    select: {
      id: true,
      status: true,
    },
  },
} satisfies Prisma.AdmissionPaymentSelect;

export async function findPaymentForAdminAction(
  paymentId: string,
  repositoryClient: PrismaClient = prisma,
) {
  return repositoryClient.admissionPayment.findUnique({
    where: { id: paymentId },
    select: paymentAdminSelect,
  });
}

export async function markPaymentAsRefunded(
  input: {
    paymentId: string;
    applicationId: string;
    refundReference: string;
    refundAmount: Prisma.Decimal;
    refundedAt: Date;
    auditNote: string;
  },
  repositoryClient: PrismaClient = prisma,
) {
  return repositoryClient.$transaction(async (tx) => {
    const lockedPayments = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "AdmissionPayment"
      WHERE "id" = ${input.paymentId}::uuid
      FOR UPDATE
    `;

    if (lockedPayments.length === 0) {
      return { kind: "not_found" as const };
    }

    const payment = await tx.admissionPayment.findUnique({
      where: { id: input.paymentId },
      select: paymentAdminSelect,
    });

    if (!payment) {
      return { kind: "not_found" as const };
    }

    if (payment.applicationId !== input.applicationId) {
      return { kind: "application_mismatch" as const };
    }

    if (payment.status !== "REFUND_PENDING") {
      return {
        kind: "invalid_status" as const,
        status: payment.status,
      };
    }

    if (input.refundAmount.gt(payment.amount)) {
      return {
        kind: "amount_exceeds_payment" as const,
        paymentAmount: payment.amount,
      };
    }

    const updatedPayment = await tx.admissionPayment.update({
      where: { id: input.paymentId },
      data: {
        status: "REFUNDED",
        refundReference: input.refundReference,
        refundAmount: input.refundAmount,
        refundedAt: input.refundedAt,
        checkoutLastError: input.auditNote,
      },
      select: paymentAdminSelect,
    });

    return {
      kind: "refunded" as const,
      payment: updatedPayment,
    };
  });
}