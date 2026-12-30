import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";

import {
  acquireCheckoutCreationClaim,
  completeCheckoutCreation,
  createOrReusePaymentRecord,
  findPaymentById,
  findPaymentForVerification,
  markPaymentAsPaid,
  PaymentRepositoryError,
  recordCheckoutCreationFailure,
} from "../repositories/payment.repository";

import { getPaymentProvider } from "../providers/payment-provider.factory";

import {
  ProviderCheckoutError,
  type CreateProviderPaymentInput,
  type CreateProviderPaymentOutcome,
  type PaymentProvider,
  type VerifyProviderPaymentResult,
} from "../providers/payment-provider.types";
import { resolveCheckoutRecovery } from "./checkout-recovery";
import { logPaymentEvent } from "./payment-logger";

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
  | "PAYMENT_CHECKOUT_CLAIMED"
  | "PAYMENT_CHECKOUT_FAILED"
  | "PAYMENT_CHECKOUT_UNKNOWN"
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
  repositoryClient?: PrismaClient,
) {
  try {
    return await createOrReusePaymentRecord(input, repositoryClient);
  } catch (error) {
    if (error instanceof PaymentRepositoryError) {
      throw new PaymentServiceError(error.code, error.message);
    }

    throw error;
  }
}

async function reconcileCheckoutForClaim(input: {
  paymentId: string;
  idempotencyKey: string;
  providerReference?: string;
  providerSessionId?: string;
  providerTransactionId?: string;
}, provider: PaymentProvider) {
  if (
    !provider.reconcileCheckout ||
    provider.checkoutCreationCapabilities.reconciliation === "none"
  ) {
    return {
      kind: "unknown" as const,
      message: "Provider checkout reconciliation is unavailable.",
    };
  }

  return provider.reconcileCheckout(input);
}

// -----------------------------------------------------------------------------
// INITIATE PAYMENT
// -----------------------------------------------------------------------------

type InitiatePaymentInput = Omit<
  CreateProviderPaymentInput,
  "amount" | "currency" | "idempotencyKey"
> & {
  paymentId: string;
};

export async function initiatePaymentService(
  input: InitiatePaymentInput,
  providerOverride?: PaymentProvider,
  repositoryClient?: PrismaClient,
) {
  let payment = await findPaymentById(input.paymentId, repositoryClient);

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

  const provider = providerOverride ?? getPaymentProvider();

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
    payment = await createOrReusePayment(
      {
        applicationId: payment.applicationId,
        gateway: payment.gateway,
        amount: payment.amount,
        currency: payment.currency,
      },
      repositoryClient,
    );
  }

  // Reuse an existing checkout session if it is still valid.
  if (payment.providerReference) {
    logPaymentEvent("info", {
      event: "checkout_creation_reused",
      paymentId: payment.id,
      applicationId: payment.applicationId,
      gateway: payment.gateway,
      tran_id: payment.providerReference,
      previousStatus: payment.status,
      newStatus: payment.status,
      outcome: "already_initiated",
    });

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

  const claim = await acquireCheckoutCreationClaim(
    payment.id,
    repositoryClient,
  );

  if (claim.kind === "unavailable") {
    const currentPayment = claim.payment;

    if (currentPayment.providerReference) {
      return {
        paymentId: currentPayment.id,
        gateway: currentPayment.gateway,
        status: currentPayment.status,
        providerReference: currentPayment.providerReference,
        providerSessionId: currentPayment.providerSessionId,
        checkoutUrl: currentPayment.checkoutUrl,
        alreadyInitiated: true,
      };
    }

    if (currentPayment.status === "PAID") {
      throw new PaymentServiceError(
        "PAYMENT_ALREADY_COMPLETED",
        "This payment has already been completed.",
      );
    }

    if (currentPayment.checkoutCreationState === "UNKNOWN") {
      throw new PaymentServiceError(
        "PAYMENT_CHECKOUT_UNKNOWN",
        "The previous checkout creation result is unknown.",
      );
    }

    throw new PaymentServiceError(
      "PAYMENT_CHECKOUT_CLAIMED",
      "Another request is creating this payment checkout.",
    );
  }

  const creationInput = {
    paymentId: payment.id,
    idempotencyKey: claim.payment.checkoutIdempotencyKey,
    amount: payment.amount.toString(),
    currency: payment.currency,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    successUrl: input.successUrl,
    cancelUrl: input.cancelUrl,
    failureUrl: input.failureUrl,
    ipnUrl: input.ipnUrl,
  };

  let providerResult: CreateProviderPaymentOutcome | undefined;

  try {
    const requiresReconciliation =
      claim.previousState === "UNKNOWN" ||
      claim.previousState === "CLAIMED";

    if (requiresReconciliation) {
      const reconciliation = await reconcileCheckoutForClaim({
        paymentId: creationInput.paymentId,
        idempotencyKey: creationInput.idempotencyKey,
        providerReference: payment.providerReference ?? undefined,
        providerSessionId: payment.providerSessionId ?? undefined,
        providerTransactionId:
          payment.providerTransactionId ?? undefined,
      }, provider);

      const recovery = resolveCheckoutRecovery(
        reconciliation,
        provider.checkoutCreationCapabilities,
      );

      logPaymentEvent("info", {
        event: "checkout_recovery_attempted",
        paymentId: payment.id,
        applicationId: payment.applicationId,
        gateway: payment.gateway,
        tran_id: payment.providerReference ?? undefined,
        previousStatus: claim.previousState,
        outcome: recovery.kind,
      });

      if (recovery.kind === "complete") {
        providerResult = {
          kind: "created",
          providerReference: recovery.result.providerReference,
          sessionId: recovery.result.sessionId,
          checkoutUrl: recovery.result.checkoutUrl,
          expiresAt: recovery.result.expiresAt,
        };
      } else if (recovery.kind === "create") {
        providerResult = await provider.createPayment(creationInput);
      } else {
        await recordCheckoutCreationFailure({
          paymentId: payment.id,
          claimToken: claim.claimToken,
          outcome: "UNKNOWN",
          errorMessage: recovery.message,
        }, repositoryClient);

        throw new PaymentServiceError(
          "PAYMENT_CHECKOUT_UNKNOWN",
          "The previous checkout creation result is unknown.",
        );
      }
    }

    if (
      !providerResult &&
      claim.previousState === "FAILED" &&
      !provider.checkoutCreationCapabilities.createIsIdempotent
    ) {
      await recordCheckoutCreationFailure({
        paymentId: payment.id,
        claimToken: claim.claimToken,
        outcome: "UNKNOWN",
        errorMessage:
          "Provider does not guarantee idempotent checkout creation retries.",
      }, repositoryClient);

      throw new PaymentServiceError(
        "PAYMENT_CHECKOUT_UNKNOWN",
        "The payment provider cannot safely retry checkout creation.",
      );
    }

    if (!providerResult) {
      providerResult = await provider.createPayment(creationInput);
    }
  } catch (error) {
    if (error instanceof PaymentServiceError) {
      throw error;
    }

    const providerError =
      error instanceof ProviderCheckoutError ? error : null;

    await recordCheckoutCreationFailure({
      paymentId: payment.id,
      claimToken: claim.claimToken,
      outcome: providerError?.outcome === "DEFINITE" ? "FAILED" : "UNKNOWN",
      errorMessage:
        error instanceof Error ? error.message : "Provider checkout failed.",
    }, repositoryClient);

    if (providerError?.outcome === "DEFINITE") {
      logPaymentEvent("warn", {
        event: "checkout_creation_failed",
        paymentId: payment.id,
        applicationId: payment.applicationId,
        gateway: payment.gateway,
        previousStatus: payment.status,
        newStatus: "FAILED",
        outcome: "rejected",
        reason: error instanceof Error ? error.message : "Provider checkout failed.",
      });

      throw new PaymentServiceError(
        "PAYMENT_CHECKOUT_FAILED",
        "The payment provider rejected checkout creation.",
      );
    }

    logPaymentEvent("error", {
      event: "checkout_creation_unknown",
      paymentId: payment.id,
      applicationId: payment.applicationId,
      gateway: payment.gateway,
      previousStatus: payment.status,
      newStatus: "UNKNOWN",
      outcome: "ambiguous",
      reason: error instanceof Error ? error.message : "Provider checkout failed.",
    });

    throw new PaymentServiceError(
      "PAYMENT_CHECKOUT_UNKNOWN",
      "The payment provider checkout result is unknown.",
    );
  }

  if (providerResult.kind === "rejected") {
    await recordCheckoutCreationFailure({
      paymentId: payment.id,
      claimToken: claim.claimToken,
      outcome: "FAILED",
      errorMessage:
        providerResult.message ??
        providerResult.responseCode ??
        "Provider rejected checkout creation.",
    }, repositoryClient);

    logPaymentEvent("warn", {
      event: "checkout_creation_failed",
      paymentId: payment.id,
      applicationId: payment.applicationId,
      gateway: payment.gateway,
      previousStatus: payment.status,
      newStatus: "FAILED",
      outcome: "rejected",
      code: providerResult.responseCode,
      reason: providerResult.message ?? "Provider rejected checkout creation.",
    });

    throw new PaymentServiceError(
      "PAYMENT_CHECKOUT_FAILED",
      "The payment provider rejected checkout creation.",
    );
  }

  const updatedPayment = await completeCheckoutCreation({
    paymentId: payment.id,
    claimToken: claim.claimToken,
    providerReference: providerResult.providerReference,
    providerSessionId: providerResult.sessionId,
    checkoutUrl: providerResult.checkoutUrl,
    checkoutExpiresAt: providerResult.expiresAt,
  }, repositoryClient);

  logPaymentEvent("info", {
    event: "checkout_creation_succeeded",
    paymentId: updatedPayment.id,
    applicationId: payment.applicationId,
    gateway: updatedPayment.gateway,
    tran_id: updatedPayment.providerReference ?? undefined,
    previousStatus: payment.status,
    newStatus: updatedPayment.status,
    outcome: "created",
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

export async function createAndInitiatePaymentService(
  input: {
    applicationId: string;
    amount: string;
    currency: string;
    customerName: string;
    customerEmail?: string | null;
    customerPhone?: string | null;
    successUrl: string;
    cancelUrl: string;
    failureUrl: string;
    ipnUrl?: string;
  },
  providerOverride?: PaymentProvider,
  repositoryClient?: PrismaClient,
) {
  // Select the configured provider on the server.
  const provider = providerOverride ?? getPaymentProvider();

  // Create or reuse a payment record using the selected provider.
  const payment = await createOrReusePayment(
    {
      applicationId: input.applicationId,
      gateway: provider.name,
      amount: input.amount,
      currency: input.currency,
    },
    repositoryClient,
  );

  // Initiate checkout through the shared payment service.
  const initiatedPayment = await initiatePaymentService(
    {
      paymentId: payment.id,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      successUrl: input.successUrl,
      cancelUrl: input.cancelUrl,
      failureUrl: input.failureUrl,
      ipnUrl: input.ipnUrl,
    },
    provider,
    repositoryClient,
  );

  return {
    ...initiatedPayment,
    amount: payment.amount.toString(),
    currency: payment.currency,
  };
}

// -----------------------------------------------------------------------------
// VERIFY PAYMENT
// -----------------------------------------------------------------------------

export type PaymentVerificationContext = {
  validationId?: string;
  callbackContext?: Record<string, string | undefined>;
};

function assertVerificationMatchesPayment(
  verification: VerifyProviderPaymentResult,
  payment: {
    providerReference: string;
    amount: Prisma.Decimal;
    currency: string;
  },
) {
  if (!verification.verified) {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "Payment could not be verified.",
    );
  }

  if (
    !verification.providerReference ||
    verification.providerReference !== payment.providerReference
  ) {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "Verified payment reference does not match.",
    );
  }

  if (
    !verification.currency ||
    verification.currency.trim().toUpperCase() !==
      payment.currency.trim().toUpperCase()
  ) {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "Verified payment currency does not match.",
    );
  }

  if (!verification.amount) {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "Verified payment amount is missing.",
    );
  }

  let verifiedAmount: Prisma.Decimal;

  try {
    verifiedAmount = new Prisma.Decimal(verification.amount.trim());
  } catch {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "Verified payment amount is invalid.",
    );
  }

  if (!verifiedAmount.isFinite() || !verifiedAmount.equals(payment.amount)) {
    throw new PaymentServiceError(
      "PAYMENT_VERIFICATION_FAILED",
      "Verified payment amount does not match.",
    );
  }
}

export async function verifyPaymentService(
  paymentId: string,
  repositoryClient?: PrismaClient,
  providerOverride?: PaymentProvider,
  verificationContext?: PaymentVerificationContext,
) {
  // 1. Find the payment record.
  const payment = await findPaymentForVerification(
    paymentId,
    repositoryClient,
  );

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
  const provider = providerOverride ?? getPaymentProvider();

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
    validationId: verificationContext?.validationId,
    callbackContext: verificationContext?.callbackContext,
  });

  // 7. Enforce strict server-side reference, currency, and decimal amount match.
  assertVerificationMatchesPayment(verification, {
    providerReference: payment.providerReference,
    amount: payment.amount,
    currency: payment.currency,
  });

  // 8. Mark the payment as paid using a conditional database update.
  const result = await markPaymentAsPaid(
    {
      paymentId: payment.id,
      providerReference: payment.providerReference,
      providerTransactionId: verification.providerTransactionId,
      responseCode: verification.responseCode,
      validationId: verification.validationId,
      bankTranId: verification.bankTranId,
    },
    repositoryClient,
  );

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

export async function verifyPaymentForFinalizationService(
  paymentId: string,
  repositoryClient?: PrismaClient,
  providerOverride?: PaymentProvider,
  verificationContext?: PaymentVerificationContext,
) {
  // 1. Find the payment record.
  const payment = await findPaymentForVerification(
    paymentId,
    repositoryClient,
  );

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
      validationId: payment.validationId ?? undefined,
      bankTranId: payment.bankTranId ?? undefined,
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
  const provider = providerOverride ?? getPaymentProvider();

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
    validationId: verificationContext?.validationId,
    callbackContext: verificationContext?.callbackContext,
  });

  // 7. Enforce strict server-side reference, currency, and decimal amount match.
  assertVerificationMatchesPayment(verification, {
    providerReference: payment.providerReference,
    amount: payment.amount,
    currency: payment.currency,
  });

  // 8. Return verified details.
  // Admission finalization will mark the payment as PAID (or REFUND_PENDING
  // if another attempt already finalized the admission) inside its transaction.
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