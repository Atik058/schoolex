import "server-only";

import {
  createAdmissionApplication,
  findActiveAdmissionApplication,
  findApplicantAdmissionApplication,
  createOrFindApplicantAdmissionPayment,
  findApplicantAdmissionPayment,
  finalizeMockAdmissionPayment,
} from "../repositories/admission.repository";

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
  const result = await createOrFindApplicantAdmissionPayment(applicantClerkId);

  switch (result.type) {
    case "NOT_FOUND":
      throw new AdmissionServiceError(
        "APPLICATION_NOT_FOUND",
        "Admission application not found.",
      );

    case "NOT_APPROVED":
      throw new AdmissionServiceError(
        "APPLICATION_NOT_APPROVED",
        "Admission application is not approved for payment.",
      );

    case "ALREADY_PAID":
      throw new AdmissionServiceError(
        "PAYMENT_ALREADY_COMPLETED",
        "Admission payment has already been completed.",
      );

    case "CREATED":
    case "EXISTING":
      return {
        id: result.payment.id,
        amount: result.payment.amount.toString(),
        currency: result.payment.currency,
        gateway: result.payment.gateway,
      };
  }
}

// -----------------------------------------------------------------------------
// APPLICANT: GET MOCK PAYMENT DETAILS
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

  // Only the mock provider is supported at this stage.

  if (payment.gateway !== "MOCK") {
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

  if (payment.status !== "PENDING" && payment.status !== "INITIATED") {
    return null;
  }

  return {
    alreadyPaid: false as const,
    payment,
  };
}

// -----------------------------------------------------------------------------
// APPLICANT: CONFIRM MOCK ADMISSION PAYMENT
// -----------------------------------------------------------------------------

export async function confirmMockAdmissionPaymentService(
  paymentId: string,
  applicantClerkId: string,
) {
  if (process.env.NODE_ENV === "production") {
    throw new AdmissionServiceError(
      "MOCK_PAYMENT_DISABLED",
      "Mock payments are disabled in production.",
    );
  }

  const result = await finalizeMockAdmissionPayment(
    paymentId,
    applicantClerkId,
  );

  switch (result.type) {
    case "NOT_FOUND":
      throw new AdmissionServiceError(
        "PAYMENT_NOT_FOUND",
        "Payment not found.",
      );

    case "APPLICATION_NOT_APPROVED":
      throw new AdmissionServiceError(
        "APPLICATION_NOT_APPROVED",
        "The application is not approved for payment.",
      );

    case "PAYMENT_NOT_PAYABLE":
      throw new AdmissionServiceError(
        "PAYMENT_NOT_PAYABLE",
        "This payment cannot be completed.",
      );

    case "SUCCESS":
    case "ALREADY_COMPLETED":
      return result;
  }
}