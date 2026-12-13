
import "server-only";

import {
  createAdmissionApplication,
  findActiveAdmissionApplication,
} from "../repositories/admission.repository";

import type {
  CreateAdmissionDocumentData,
} from "../repositories/admission.repository";

import type {
  AdmissionApplicationInput,
} from "../schemas/admission-application.schema";

import { findClassById } from "../../classes/repositories/section.repository";

// -----------------------------------------------------------------------------
// SERVICE ERRORS
// -----------------------------------------------------------------------------

export type AdmissionServiceErrorCode =
  | "CLASS_NOT_FOUND"
  | "ACTIVE_APPLICATION_EXISTS"
  | "INVALID_ADMISSION_DATA";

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

  const existingClass = await findClassById(
    applicationData.requestedClassId,
  );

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

  const dateOfBirth = new Date(
    `${applicationData.dateOfBirth}T00:00:00.000Z`,
  );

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
