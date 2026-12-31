
import "server-only";

import type { PrismaClient } from "@/generated/prisma/client";

import { findApplicantAdmissionPayment } from "../repositories/admission.repository";
import {
  finalizeAdmissionAfterPayment,
} from "../repositories/admission-finalization.repository";

import {
  verifyPaymentForFinalizationService,
  type PaymentVerificationContext,
} from "@/src/modules/payment/services/payment.service";
import type { PaymentProvider } from "@/src/modules/payment/providers/payment-provider.types";

// -----------------------------------------------------------------------------
// ERRORS
// -----------------------------------------------------------------------------

export type AdmissionFinalizationErrorCode =
  | "PAYMENT_NOT_FOUND"
  | "APPLICATION_NOT_FOUND"
  | "APPLICATION_NOT_APPROVED"
  | "PAYMENT_NOT_PAYABLE";

export class AdmissionFinalizationServiceError extends Error {
  constructor(
    public readonly code: AdmissionFinalizationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AdmissionFinalizationServiceError";
  }
}

// -----------------------------------------------------------------------------
// FINALIZE APPLICANT ADMISSION
// -----------------------------------------------------------------------------

export async function finalizeApplicantAdmissionService(
  input: {
    paymentId: string;
    applicantClerkId: string;
  },
  repositoryClient?: PrismaClient,
  providerOverride?: PaymentProvider,
  verificationContext?: PaymentVerificationContext,
) {
  // 1. Verify payment ownership.
  const applicantPayment = await findApplicantAdmissionPayment(
    input.paymentId,
    input.applicantClerkId,
    repositoryClient,
  );

  if (!applicantPayment) {
    throw new AdmissionFinalizationServiceError(
      "PAYMENT_NOT_FOUND",
      "Payment was not found or does not belong to this applicant.",
    );
  }

  const application = applicantPayment.application;

  if (!application) {
    throw new AdmissionFinalizationServiceError(
      "APPLICATION_NOT_FOUND",
      "Admission application was not found.",
    );
  }

  // 2. Only approved or already completed applications can be finalized.
  if (
    application.status !== "APPROVED_AWAITING_PAYMENT" &&
    application.status !== "PAYMENT_COMPLETED"
  ) {
    throw new AdmissionFinalizationServiceError(
      "APPLICATION_NOT_APPROVED",
      "This admission application is not approved for payment.",
    );
  }

  // 3. Verify payment with the configured provider.
  // This does not update the payment record.
  const verification =
    await verifyPaymentForFinalizationService(
      input.paymentId,
      repositoryClient,
      providerOverride,
      verificationContext,
    );

  // 4. Atomically update payment and finalize admission.
  return finalizeAdmissionAfterPayment(
    {
      paymentId: verification.paymentId,
      applicationId: application.id,
      providerReference: verification.providerReference,
      providerTransactionId: verification.providerTransactionId,
      responseCode: verification.responseCode,
      validationId: verification.validationId,
      bankTranId: verification.bankTranId,
    },
    repositoryClient,
  );
}
