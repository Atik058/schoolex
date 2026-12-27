import "server-only";

import { prisma } from "@/src/lib/prisma";
import type { Prisma } from "@/generated/prisma/browser";

import type { PaymentProviderName } from "../providers/payment-provider.types";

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
  return prisma.admissionPayment.create({
    data: {
      applicationId: input.applicationId,
      gateway: input.gateway,
      amount: input.amount,
      currency: input.currency,
      status: "PENDING",
    },
    select: paymentSelect,
  });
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
      initiatedAt: new Date(),
    },
  });

  // Another request may have saved the checkout details first.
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

export async function createOrReusePaymentRecord(input: {
  applicationId: string;
  gateway: PaymentProviderName;
  amount: Prisma.AdmissionPaymentUncheckedCreateInput["amount"];
  currency: string;
}) {
  // Serializable isolation helps prevent concurrent requests from creating
  // multiple unfinished payment records for the same application.
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const existingPayment = await tx.admissionPayment.findFirst({
            where: {
              applicationId: input.applicationId,
              gateway: input.gateway,
              status: {
                in: ["PENDING", "INITIATED"],
              },
            },
            orderBy: {
              createdAt: "desc",
            },
            select: paymentSelect,
          });

          if (existingPayment) {
            return existingPayment;
          }

          const completedPayment = await tx.admissionPayment.findFirst({
            where: {
              applicationId: input.applicationId,
              status: "PAID",
            },
            select: {
              id: true,
            },
          });

          if (completedPayment) {
            throw new Error("Admission payment has already been completed.");
          }

          return tx.admissionPayment.create({
            data: {
              applicationId: input.applicationId,
              gateway: input.gateway,
              amount: input.amount,
              currency: input.currency,
              status: "PENDING",
            },
            select: paymentSelect,
          });
        },
        {
          isolationLevel: "Serializable",
        },
      );
    } catch (error) {
      // Retry serialization conflicts.
      const isSerializationConflict =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2034";

      if (!isSerializationConflict || attempt === 3) {
        throw error;
      }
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
  const result = await prisma.admissionPayment.updateMany({
    where: {
      id: input.paymentId,
      status: {
        in: ["PENDING", "INITIATED"],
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

  const payment = await findPaymentForVerification(input.paymentId);

  if (!payment) {
    throw new Error("Payment record was not found.");
  }

  // Another request may have completed this payment first.
  if (payment.status === "PAID") {
    return {
      payment,
      alreadyPaid: result.count === 0,
    };
  }

  throw new Error("Unable to complete payment verification.");
}
