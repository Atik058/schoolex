import "server-only";

import {
  createAdmissionApplication,
  findActiveAdmissionApplication,
  findApplicantAdmissionApplication,
  findApplicantAdmissionPayment,
} from "../repositories/admission.repository";

import { findApplicantApplicationForPayment } from "../repositories/admission.repository";

import {
  createAndInitiatePaymentService,
  PaymentServiceError,
} from "@/src/modules/payment/services/payment.service";

import type { CreateAdmissionDocumentData } from "../repositories/admission.repository";

import type { AdmissionApplicationInput } from "../schemas/admission-application.schema";

import { findClassById } from "../../classes/repositories/section.repository";

// -----------------------------------------------------------------------------
// SERVICE ERRORS
// -----------------------------------------------------------------------------

export type AdmissionServiceErrorCode =
  | "CLASS_NOT_FOUND"
  | "ACTIVE_APPLICATION_EXISTS"
  | "INVALID_ADMISSION_DATA"
  | "APPLICATION_NOT_FOUND"
  | "APPLICATION_NOT_APPROVED"
  | "PAYMENT_ALREADY_COMPLETED"
  | "PAYMENT_ACTIVE_ATTEMPT_CONFLICT"
  | "PAYMENT_CHECKOUT_CLAIMED"
  | "PAYMENT_CHECKOUT_FAILED"
  | "PAYMENT_CHECKOUT_UNKNOWN"
  | "PAYMENT_NOT_FOUND"
  | "PAYMENT_NOT_PAYABLE"
  | "MOCK_PAYMENT_DISABLED";

export class AdmissionServiceError extends Error {
  constructor(
    public readonly code: AdmissionServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AdmissionServiceError";
  }
}

// -----------------------------------------------------------------------------
// HELPERS
// -----------------------------------------------------------------------------

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// -----------------------------------------------------------------------------
// APPLICANT: SUBMIT ADMISSION APPLICATION
// -----------------------------------------------------------------------------

export async function submitAdmissionApplicationService(
  applicantClerkId: string,
  uploadBatchId: string,
  applicantEmail: string | null,
  applicationData: AdmissionApplicationInput,
  documents: CreateAdmissionDocumentData[],
) {
  // 1. Verify the requested class exists.

  const existingClass = await findClassById(applicationData.requestedClassId);

  if (!existingClass) {
    throw new AdmissionServiceError(
      "CLASS_NOT_FOUND",
      "The selected class does not exist.",
    );
  }

  // 2. Prevent multiple active applications.

  const existingApplication =
    await findActiveAdmissionApplication(applicantClerkId);

  if (existingApplication) {
    throw new AdmissionServiceError(
      "ACTIVE_APPLICATION_EXISTS",
      "You already have an active admission application.",
    );
  }

  // 3. Convert the date-only string into a Date.
  // Use UTC midnight to avoid timezone-related date changes.

  const dateOfBirth = new Date(`${applicationData.dateOfBirth}T00:00:00.000Z`);

  if (Number.isNaN(dateOfBirth.getTime())) {
    throw new AdmissionServiceError(
      "INVALID_ADMISSION_DATA",
      "Please provide a valid date of birth.",
    );
  }

  // 4. Create the application and its documents.

  try {
    return await createAdmissionApplication({
      applicantClerkId,
      uploadBatchId,
      applicantEmail,

      requestedClassId: applicationData.requestedClassId,

      studentFirstName: applicationData.studentFirstName,
      studentLastName: applicationData.studentLastName,
      dateOfBirth,
      gender: applicationData.gender,
      studentPhone: applicationData.studentPhone,
      presentAddress: applicationData.presentAddress,
      permanentAddress: applicationData.permanentAddress,
      previousSchool: applicationData.previousSchool,
      previousClass: applicationData.previousClass,

      guardianFirstName: applicationData.guardianFirstName,
      guardianLastName: applicationData.guardianLastName,
      relationship: applicationData.relationship,
      guardianPhone: applicationData.guardianPhone,
      guardianOccupation: applicationData.guardianOccupation,
      guardianAddress: applicationData.guardianAddress,

      documents,
    });
  } catch (error) {
    // Handle concurrent submissions that bypass the pre-check.

    if (isUniqueConstraintError(error)) {
      throw new AdmissionServiceError(
        "ACTIVE_APPLICATION_EXISTS",
        "You already have an active admission application.",
      );
    }

    throw error;
  }
}

export async function getApplicantAdmissionStatusService(
  applicantClerkId: string,
) {
  return findApplicantAdmissionApplication(applicantClerkId);
}

// -----------------------------------------------------------------------------
// APPLICANT: INITIATE ADMISSION PAYMENT
// -----------------------------------------------------------------------------

export async function initiateApplicantAdmissionPaymentService(
  applicantClerkId: string,
) {
  // 1. Find the applicant's latest application.
  const application =
    await findApplicantApplicationForPayment(applicantClerkId);

  if (!application) {
    throw new AdmissionServiceError(
      "APPLICATION_NOT_FOUND",
      "Admission application not found.",
    );
  }

  // 2. Check whether payment has already been completed.
  if (application.status === "PAYMENT_COMPLETED") {
    throw new AdmissionServiceError(
      "PAYMENT_ALREADY_COMPLETED",
      "Admission payment has already been completed.",
    );
  }

  // 3. Only approved applications can initiate payment.
  if (application.status !== "APPROVED_AWAITING_PAYMENT") {
    throw new AdmissionServiceError(
      "APPLICATION_NOT_APPROVED",
      "Admission application is not approved for payment.",
    );
  }

  if (application.payments.length > 0) {
    throw new AdmissionServiceError(
      "PAYMENT_ALREADY_COMPLETED",
      "Admission payment has already been completed.",
    );
  }

  // 4. Prepare provider return URLs.
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : null);

  if (!appUrl) {
    throw new Error("NEXT_PUBLIC_APP_URL is not configured.");
  }

  const successUrl = new URL(
    "/api/payment/sslcommerz/success",
    appUrl,
  ).toString();

  const cancelUrl = new URL(
    "/api/payment/sslcommerz/cancel",
    appUrl,
  ).toString();

  const failureUrl = new URL(
    "/api/payment/sslcommerz/fail",
    appUrl,
  ).toString();

  const ipnUrl = new URL(
    "/api/payment/sslcommerz/ipn",
    appUrl,
  ).toString();

  // 5. Initiate payment through the shared payment module.
  let payment: Awaited<ReturnType<typeof createAndInitiatePaymentService>>;

  try {
    payment = await createAndInitiatePaymentService({
      applicationId: application.id,
      amount: application.admissionFee.toString(),
      currency: application.currency,

      customerName: [application.guardianFirstName, application.guardianLastName]
        .filter(Boolean)
        .join(" "),

      customerEmail: application.applicantEmail,
      customerPhone: application.guardianPhone,

      successUrl,
      cancelUrl,
      failureUrl,
      ipnUrl,
    });
  } catch (error) {
    if (
      error instanceof PaymentServiceError &&
      (error.code === "PAYMENT_ALREADY_COMPLETED" ||
        error.code === "PAYMENT_ACTIVE_ATTEMPT_CONFLICT" ||
        error.code === "PAYMENT_CHECKOUT_CLAIMED" ||
        error.code === "PAYMENT_CHECKOUT_FAILED" ||
        error.code === "PAYMENT_CHECKOUT_UNKNOWN")
    ) {
      throw new AdmissionServiceError(error.code, error.message);
    }

    throw error;
  }

  return {
    id: payment.paymentId,
    amount: payment.amount,
    currency: payment.currency,
    gateway: payment.gateway,
    checkoutUrl: payment.checkoutUrl,
  };
}

// -----------------------------------------------------------------------------
// APPLICANT: GET ADMISSION PAYMENT DETAILS
// -----------------------------------------------------------------------------

export async function getApplicantAdmissionPaymentService(
  paymentId: string,
  applicantClerkId: string,
) {
  const payment = await findApplicantAdmissionPayment(
    paymentId,
    applicantClerkId,
  );

  if (!payment) {
    return null;
  }

  // Only supported gateways can be opened in checkout.
  if (payment.gateway !== "MOCK" && payment.gateway !== "SSLCOMMERZ") {
    return null;
  }

  // Never allow MOCK checkout pages in production.
  if (payment.gateway === "MOCK" && process.env.NODE_ENV === "production") {
    return null;
  }

  // A completed payment should not be paid again.

  if (payment.status === "PAID") {
    return {
      alreadyPaid: true as const,
      payment,
    };
  }

  // Only unfinished payments can be opened in checkout.

  if (
    payment.status !== "PENDING" &&
    payment.status !== "INITIATED" &&
    payment.status !== "EXPIRED"
  ) {
    return null;
  }

  return {
    alreadyPaid: false as const,
    payment,
  };
}
