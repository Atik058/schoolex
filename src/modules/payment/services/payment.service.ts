import "server-only";
import {
  createOrReusePaymentRecord,
  findPaymentById,
  findPaymentForVerification,
  markPaymentAsPaid,
  savePaymentCheckoutDetails,
} from "../repositories/payment.repository";

import { getPaymentProvider } from "../providers/payment-provider.factory";

import type {
  CreateProviderPaymentInput,
} from "../providers/payment-provider.types";

// -----------------------------------------------------------------------------
// PAYMENT SERVICE ERRORS
// -----------------------------------------------------------------------------

export type PaymentServiceErrorCode =
  | "PAYMENT_NOT_FOUND"
  | "PAYMENT_ALREADY_COMPLETED"
  | "PAYMENT_NOT_PAYABLE"
  | "PAYMENT_PROVIDER_MISMATCH"
  | "PAYMENT_CHECKOUT_ALREADY_CREATED"
  | "PAYMENT_REFERENCE_MISSING"
  | "PAYMENT_VERIFICATION_FAILED";

export class PaymentServiceError extends Error {
  constructor(
    public readonly code: PaymentServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "PaymentServiceError";
  }
}

// -----------------------------------------------------------------------------
// INITIATE PAYMENT
// -----------------------------------------------------------------------------

type InitiatePaymentInput = Omit<
  CreateProviderPaymentInput,
  "amount" | "currency"
> & {
  paymentId: string;
};

export async function initiatePaymentService(
  input: InitiatePaymentInput,
) {
  const payment = await findPaymentById(input.paymentId);

  if (!payment) {
    throw new PaymentServiceError(
      "PAYMENT_NOT_FOUND",
      "Payment record was not found.",
    );
  }

  if (payment.status === "PAID") {
    throw new PaymentServiceError(
      "PAYMENT_ALREADY_COMPLETED",
      "This payment has already been completed.",
    );
  }

  if (
    payment.status !== "PENDING" &&
    payment.status !== "INITIATED"
  ) {
    throw new PaymentServiceError(
      "PAYMENT_NOT_PAYABLE",
      "This payment cannot be initiated.",
    );
  }

  const provider = getPaymentProvider();

  if (payment.gateway !== provider.name) {
    throw new PaymentServiceError(
      "PAYMENT_PROVIDER_MISMATCH",
      "The configured payment provider does not match this payment.",
    );
  }

  // Reuse the existing checkout session instead of creating another one.
  if (payment.providerReference) {
    return {
      paymentId: payment.id,
      gateway: payment.gateway,
      status: payment.status,
      providerReference: payment.providerReference,
      providerSessionId: payment.providerSessionId,
      checkoutUrl: payment.checkoutUrl,
      alreadyInitiated: true,
    };
  }

  const providerResult = await provider.createPayment({
    paymentId: payment.id,
    amount: payment.amount.toString(),
    currency: payment.currency,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
    failureUrl: input.failureUrl,
  });

  const updatedPayment = await savePaymentCheckoutDetails({
    paymentId: payment.id,
    providerReference: providerResult.providerReference,
    providerSessionId: providerResult.sessionId,
    checkoutUrl: providerResult.checkoutUrl,
  });

  return {
    paymentId: updatedPayment.id,
    gateway: updatedPayment.gateway,
    status: updatedPayment.status,
    providerReference: updatedPayment.providerReference,
    providerSessionId: updatedPayment.providerSessionId,
    checkoutUrl: updatedPayment.checkoutUrl,
    alreadyInitiated: false,
  };
}

// -----------------------------------------------------------------------------
// CREATE OR REUSE PAYMENT AND INITIATE CHECKOUT
// -----------------------------------------------------------------------------

export async function createAndInitiatePaymentService(input: {
  applicationId: string;
  amount: string;
  currency: string;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  successUrl: string;
  cancelUrl: string;
  failureUrl: string;
}) {
  // Select the configured provider on the server.
  const provider = getPaymentProvider();

  // Create or reuse a payment record using the selected provider.
  const payment = await createOrReusePaymentRecord({
    applicationId: input.applicationId,
    gateway: provider.name,
    amount: input.amount,
    currency: input.currency,
  });

  // Initiate checkout through the shared payment service.
   const initiatedPayment = await initiatePaymentService({
    paymentId: payment.id,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
    failureUrl: input.failureUrl,
  });

  return {
    ...initiatedPayment,
    amount: payment.amount.toString(),
    currency: payment.currency,
  };
}


// -----------------------------------------------------------------------------
// VERIFY PAYMENT
// -----------------------------------------------------------------------------

export async function verifyPaymentService(paymentId: string) {
  // 1. Find the payment record.
  const payment = await findPaymentForVerification(paymentId);

  if (!payment) {
    throw new PaymentServiceError(
      "PAYMENT_NOT_FOUND",
      "Payment record was not found.",
    );
  }

  // 2. Return safely if already paid.
  // This also allows admission finalization to be retried later.
  if (payment.status === "PAID") {
    return {
      paymentId: payment.id,
      status: payment.status,
      alreadyPaid: true,
    };
  }

  // 3. Only unfinished payments can be verified.
  if (
    payment.status !== "PENDING" &&
    payment.status !== "INITIATED"
  ) {
    throw new PaymentServiceError(
      "PAYMENT_NOT_PAYABLE",
      "This payment cannot be verified.",
    );
  }

  // 4. A provider reference is required.
  if (!payment.providerReference) {
    throw new PaymentServiceError(
      "PAYMENT_REFERENCE_MISSING",
      "Payment provider reference is missing.",
    );
  }

  // 5. Select and validate the configured provider.
  const provider = getPaymentProvider();

  if (payment.gateway !== provider.name) {
    throw new PaymentServiceError(
      "PAYMENT_PROVIDER_MISMATCH",
      "The configured payment provider does not match this payment.",
    );
  }

  // 6. Verify directly with the payment provider.
  const verification = await provider.verifyPayment({
    paymentId: payment.id,
    providerReference: payment.providerReference,
  });

  if (!verification.verified) {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "The payment provider could not verify this payment.",
    );
  }

  // 7. Mark the payment as paid using a conditional database update.
  const result = await markPaymentAsPaid({
    paymentId: payment.id,
    providerReference: payment.providerReference,
    providerTransactionId: verification.providerTransactionId,
    responseCode: verification.responseCode,
  });

  return {
    paymentId: result.payment.id,
    status: result.payment.status,
    alreadyPaid: result.alreadyPaid,
  };
}


export async function verifyPaymentForFinalizationService(
  paymentId: string,
) {
  const payment = await findPaymentForVerification(paymentId);

  if (!payment) {
    throw new PaymentServiceError(
      "PAYMENT_NOT_FOUND",
      "Payment record was not found.",
    );
  }

  if (!payment.providerReference) {
    throw new PaymentServiceError(
      "PAYMENT_REFERENCE_MISSING",
      "Payment provider reference is missing.",
    );
  }

  // A previously paid payment can be used to retry admission finalization.
  if (payment.status === "PAID") {
    return {
      paymentId: payment.id,
      providerReference: payment.providerReference,
      providerTransactionId: payment.providerTransactionId ?? undefined,
      responseCode: payment.providerResponseCode ?? undefined,
      alreadyPaid: true,
    };
  }

  if (
    payment.status !== "PENDING" &&
    payment.status !== "INITIATED"
  ) {
    throw new PaymentServiceError(
      "PAYMENT_NOT_PAYABLE",
      "This payment cannot be verified.",
    );
  }

  const provider = getPaymentProvider();

  if (payment.gateway !== provider.name) {
    throw new PaymentServiceError(
      "PAYMENT_PROVIDER_MISMATCH",
      "The configured payment provider does not match this payment.",
    );
  }

  const verification = await provider.verifyPayment({
    paymentId: payment.id,
    providerReference: payment.providerReference,
  });

  if (!verification.verified) {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "The payment provider could not verify this payment.",
    );
  }

  // Important: No database update here.
  // The admission finalization transaction will mark it PAID.

  return {
    paymentId: payment.id,
    providerReference: payment.providerReference,
    providerTransactionId:
      verification.providerTransactionId,
    responseCode: verification.responseCode,
    alreadyPaid: false,
  };
}
