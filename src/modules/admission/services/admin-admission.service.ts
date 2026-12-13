
import "server-only";

import {
  getAdminAdmissions,
  getAdminAdmissionSummary,
  getAdminAdmissionById,
  reviewAdmissionApplication,
} from "../repositories/admin-admission.repository";

import type { AdmissionQueryInput } from "../schemas/admission-query.schema";
import type { AdmissionReviewInput } from "../schemas/admission-review.schema";

// -----------------------------------------------------------------------------
// SERVICE ERRORS
// -----------------------------------------------------------------------------

export type AdminAdmissionServiceErrorCode =
  | "APPLICATION_NOT_FOUND"
  | "APPLICATION_NOT_REVIEWABLE";

export class AdminAdmissionServiceError extends Error {
  constructor(
    public readonly code: AdminAdmissionServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AdminAdmissionServiceError";
  }
}

// -----------------------------------------------------------------------------
// ADMIN: GET ADMISSION APPLICATIONS
// -----------------------------------------------------------------------------

export async function getAdminAdmissionsService(
  query: AdmissionQueryInput,
) {
  return getAdminAdmissions(query);
}

// -----------------------------------------------------------------------------
// ADMIN: GET ADMISSION SUMMARY
// -----------------------------------------------------------------------------

export async function getAdminAdmissionSummaryService() {
  return getAdminAdmissionSummary();
}

// -----------------------------------------------------------------------------
// ADMIN: GET ADMISSION APPLICATION DETAILS
// -----------------------------------------------------------------------------

export async function getAdminAdmissionDetailsService(id: string) {
  const application = await getAdminAdmissionById(id);

  if (!application) {
    throw new AdminAdmissionServiceError(
      "APPLICATION_NOT_FOUND",
      "Admission application not found.",
    );
  }

  return application;
}

// -----------------------------------------------------------------------------
// ADMIN: APPROVE OR REJECT ADMISSION APPLICATION
// -----------------------------------------------------------------------------

export async function reviewAdminAdmissionService(
  input: AdmissionReviewInput,
  reviewerId: string,
) {
  const result = await reviewAdmissionApplication(
    input.applicationId,
    reviewerId,
    input.decision,
    input.rejectionReason,
  );

  if (!result.success) {
    throw new AdminAdmissionServiceError(
      "APPLICATION_NOT_REVIEWABLE",
      "This application does not exist or has already been reviewed.",
    );
  }

  return {
    success: true,
    message:
      input.decision === "APPROVE"
        ? "Admission application approved successfully."
        : "Admission application rejected successfully.",
  };
}
