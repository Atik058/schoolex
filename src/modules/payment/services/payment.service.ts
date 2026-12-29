import "server-only";
import {
  createOrReusePaymentRecord,
  findPaymentById,
  findPaymentForVerification,
  markPaymentAsPaid,
  PaymentRepositoryError,
  savePaymentCheckoutDetails,
} from "../repositories/payment.repository";

import { getPaymentProvider } from "../providers/payment-provider.factory";

import type { CreateProviderPaymentInput } from "../providers/payment-provider.types";

// -----------------------------------------------------------------------------
// PAYMENT SERVICE ERRORS
// -----------------------------------------------------------------------------

export type PaymentServiceErrorCode =
  | "PAYMENT_NOT_FOUND"
  | "PAYMENT_ALREADY_COMPLETED"
  | "PAYMENT_NOT_PAYABLE"
  | "PAYMENT_PROVIDER_MISMATCH"
  | "PAYMENT_ACTIVE_ATTEMPT_CONFLICT"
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

async function createOrReusePayment(
  input: Parameters<typeof createOrReusePaymentRecord>[0],
) {
  try {
    return await createOrReusePaymentRecord(input);
  } catch (error) {
    if (error instanceof PaymentRepositoryError) {
      throw new PaymentServiceError(error.code, error.message);
    }

    throw error;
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

export async function initiatePaymentService(input: InitiatePaymentInput) {
  let payment = await findPaymentById(input.paymentId);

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

  if (payment.status !== "PENDING" && payment.status !== "INITIATED") {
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

  // Check whether the existing checkout session has expired.
  if (
    payment.status === "INITIATED" &&
    payment.checkoutExpiresAt !== null &&
    payment.checkoutExpiresAt.getTime() <= Date.now()
  ) {
    // Expire the old attempt and obtain a new payment record.
    payment = await createOrReusePayment({
      applicationId: payment.applicationId,
      gateway: payment.gateway,
      amount: payment.amount,
      currency: payment.currency,
    });
  }

  // Reuse an existing checkout session if it is still valid.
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

  // Create a new checkout session through the configured provider.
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

  // Save the provider checkout details and expiry time.
  const updatedPayment = await savePaymentCheckoutDetails({
    paymentId: payment.id,
    providerReference: providerResult.providerReference,
    providerSessionId: providerResult.sessionId,
    checkoutUrl: providerResult.checkoutUrl,
    checkoutExpiresAt: providerResult.expiresAt,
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
  const payment = await createOrReusePayment({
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
  if (payment.status === "PAID") {
    return {
      paymentId: payment.id,
      status: payment.status,
      alreadyPaid: true,
    };
  }

  // 3. Allow verification of pending, initiated, and expired attempts.
  // An expired session may still have a successfully completed transaction.
  if (
    payment.status !== "PENDING" &&
    payment.status !== "INITIATED" &&
    payment.status !== "EXPIRED"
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
    amount: payment.amount.toString(),
    currency: payment.currency,
  });

  if (!verification.verified) {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "Payment could not be verified.",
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
    paymentId: payment.id,
    status: result.payment.status,
    providerReference: payment.providerReference,
    providerTransactionId: verification.providerTransactionId,
    responseCode: verification.responseCode,
    validationId: verification.validationId,
    bankTranId: verification.bankTranId,
    alreadyPaid: result.alreadyPaid,
  };
}

export async function verifyPaymentForFinalizationService(paymentId: string) {
  // 1. Find the payment record.
  const payment = await findPaymentForVerification(paymentId);

  if (!payment) {
    throw new PaymentServiceError(
      "PAYMENT_NOT_FOUND",
      "Payment record was not found.",
    );
  }

  // 2. A provider reference is required.
  if (!payment.providerReference) {
    throw new PaymentServiceError(
      "PAYMENT_REFERENCE_MISSING",
      "Payment provider reference is missing.",
    );
  }

  // 3. A previously paid payment can be used to retry admission finalization.
  if (payment.status === "PAID") {
    return {
      paymentId: payment.id,
      providerReference: payment.providerReference,
      providerTransactionId: payment.providerTransactionId ?? undefined,
      responseCode: payment.providerResponseCode ?? undefined,
      alreadyPaid: true,
    };
  }

  // 4. Allow verification of pending, initiated, and expired attempts.
  // An expired checkout session may still have a successfully completed
  // transaction that needs to be verified.
  if (
    payment.status !== "PENDING" &&
    payment.status !== "INITIATED" &&
    payment.status !== "EXPIRED"
  ) {
    throw new PaymentServiceError(
      "PAYMENT_NOT_PAYABLE",
      "This payment cannot be verified.",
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
    amount: payment.amount.toString(),
    currency: payment.currency,
  });

  if (!verification.verified) {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "Payment could not be verified.",
    );
  }

  // 7. Return verified details.
  // Admission finalization will mark the payment as PAID
  // inside its database transaction.
  return {
    paymentId: payment.id,
    providerReference: payment.providerReference,
    providerTransactionId: verification.providerTransactionId,
    responseCode: verification.responseCode,
    validationId: verification.validationId,
    bankTranId: verification.bankTranId,
    alreadyPaid: false,
  };
}