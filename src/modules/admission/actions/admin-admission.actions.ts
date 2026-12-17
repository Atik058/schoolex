
"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";

import {
  admissionReviewSchema,
} from "@/src/modules/admission/schemas/admission-review.schema";

import {
  reviewAdminAdmissionService,
  AdminAdmissionServiceError,
} from "@/src/modules/admission/services/admin-admission.service";

// -----------------------------------------------------------------------------
// TYPES
// -----------------------------------------------------------------------------

export type AdminAdmissionActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

// -----------------------------------------------------------------------------
// CONSTANTS
// -----------------------------------------------------------------------------

const ADMISSION_LIST_PATH = "/management/admission";

// -----------------------------------------------------------------------------
// REVIEW ADMISSION APPLICATION
// -----------------------------------------------------------------------------

export async function reviewAdmissionAction(
  _prevState: AdminAdmissionActionState,
  formData: FormData,
): Promise<AdminAdmissionActionState> {
  // 1. Authenticate and authorize admin.

  const admin = await requireAdmin();

  // 2. Extract form data.

  const rawData = {
    applicationId: formData.get("applicationId"),
    decision: formData.get("decision"),
    rejectionReason: formData.get("rejectionReason"),
  };

  // 3. Validate input.

  const parsed = admissionReviewSchema.safeParse(rawData);

  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};

    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "form");

      if (!fieldErrors[field]) {
        fieldErrors[field] = [];
      }

      fieldErrors[field].push(issue.message);
    }

    return {
      success: false,
      message: "Please correct the errors and try again.",
      fieldErrors,
    };
  }

  // 4. Execute review operation.

  try {
    const result = await reviewAdminAdmissionService(
      parsed.data,
      admin.id,
    );

    // 5. Revalidate affected pages.

    revalidatePath(ADMISSION_LIST_PATH);
    revalidatePath(
      `${ADMISSION_LIST_PATH}/${parsed.data.applicationId}`,
    );

    return {
      success: true,
      message: result.message,
    };
  } catch (error) {
    if (error instanceof AdminAdmissionServiceError) {
      switch (error.code) {
        case "APPLICATION_NOT_FOUND":
          return {
            success: false,
            message: "Admission application not found.",
          };

        case "APPLICATION_NOT_REVIEWABLE":
          return {
            success: false,
            message:
              "This application has already been reviewed or no longer exists.",
          };
      }
    }

    console.error("Admin admission review error:", error);

    return {
      success: false,
      message: "Something went wrong. Please try again.",
    };
  }
}
