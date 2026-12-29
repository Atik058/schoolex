import "server-only";

import { prisma } from "@/src/lib/prisma";
import type { Prisma } from "@/generated/prisma/browser";

import { lockAdmissionApplication } from "@/src/modules/admission/repositories/admission-payment-lock.repository";

import type { PaymentProviderName } from "../providers/payment-provider.types";

const ACTIVE_PAYMENT_UNIQUE_INDEX =
  "AdmissionPayment_one_active_per_application_key";
const TRANSACTION_RETRY_LIMIT = 3;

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
  checkoutUrl: true,
  initiatedAt: true,
  checkoutExpiresAt: true,
} satisfies Prisma.AdmissionPaymentSelect;

// -----------------------------------------------------------------------------
// CREATE PAYMENT RECORD
// -----------------------------------------------------------------------------

export async function createPaymentRecord(input: {
  applicationId: string;
  gateway: PaymentProviderName;
  amount: Prisma.AdmissionPaymentUncheckedCreateInput["amount"];
  currency: string;
}) {
  return createOrReusePaymentRecord(input);
}

// -----------------------------------------------------------------------------
// FIND PAYMENT
// -----------------------------------------------------------------------------

export async function findPaymentById(paymentId: string) {
  return prisma.admissionPayment.findUnique({
    where: { id: paymentId },
    select: paymentSelect,
  });
}

// -----------------------------------------------------------------------------
// SAVE PROVIDER CHECKOUT DETAILS
// -----------------------------------------------------------------------------

export async function savePaymentCheckoutDetails(input: {
  paymentId: string;
  providerReference: string;
  providerSessionId?: string;
  checkoutUrl?: string;
  checkoutExpiresAt?: Date;
}) {
  const result = await prisma.admissionPayment.updateMany({
    where: {
      id: input.paymentId,
      status: {
        in: ["PENDING", "INITIATED"],
      },
      providerReference: null,
    },
    data: {
      status: "INITIATED",
      providerReference: input.providerReference,
      providerSessionId: input.providerSessionId,
      checkoutUrl: input.checkoutUrl,
      checkoutExpiresAt: input.checkoutExpiresAt ?? null,
      initiatedAt: new Date(),
    },
  });

  const payment = await findPaymentById(input.paymentId);

  if (!payment) {
    throw new Error("Payment record was not found.");
  }

  if (!payment.providerReference) {
    throw new Error(
      result.count === 0
        ? "Unable to save payment checkout details."
        : "Payment checkout details were not saved.",
    );
  }

  return payment;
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
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function isExpectedActivePaymentConflict(error: unknown): boolean {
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
) {
  for (let attempt = 1; attempt <= TRANSACTION_RETRY_LIMIT; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          await lockAdmissionApplication(tx, input.applicationId);
          const now = new Date();

          await expireOverduePaymentAttempts(tx, input.applicationId, now);
          return findActivePaymentAttempt(tx, input);
        },
        {
          isolationLevel: "Serializable",
        },
      );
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
) {
  for (let attempt = 1; attempt <= TRANSACTION_RETRY_LIMIT; attempt++) {
    try {
      const decision = await prisma.$transaction(
        async (tx) => {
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
        },
        {
          isolationLevel: "Serializable",
        },
      );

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
        const winner = await findWinningPaymentAttempt(input);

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

export async function findPaymentForVerification(paymentId: string) {
  return prisma.admissionPayment.findUnique({
    where: { id: paymentId },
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
      paidAt: true,
    },
  });
}

// -----------------------------------------------------------------------------
// MARK PAYMENT AS PAID
// -----------------------------------------------------------------------------

export async function markPaymentAsPaid(input: {
  paymentId: string;
  providerReference: string;
  providerTransactionId?: string;
  responseCode?: string;
}) {
  const paymentToUpdate = await prisma.admissionPayment.findUnique({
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
      return await prisma.$transaction(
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