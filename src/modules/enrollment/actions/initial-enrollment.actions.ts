"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getFormString } from "@/src/lib/form";
import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import { initialEnrollmentSchema } from "../schemas/initial-enrollment.schema";
import {
  createInitialEnrollmentService,
  InitialEnrollmentError,
} from "../services/initial-enrollment.service";

export type InitialEnrollmentActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

function getFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    fieldErrors[field] ??= [];
    fieldErrors[field].push(issue.message);
  }

  return fieldErrors;
}

function getErrorField(
  code: InitialEnrollmentError["code"],
): string | undefined {
  switch (code) {
    case "ACADEMIC_YEAR_NOT_ACTIVE":
      return "academicYearId";
    case "CLASS_NOT_FOUND":
      return "classId";
    case "SECTION_NOT_FOUND":
    case "SECTION_CLASS_MISMATCH":
    case "SECTION_FULL":
      return "sectionId";
    case "ALREADY_ENROLLED":
      return "academicYearId";
    default:
      return undefined;
  }
}

export async function createInitialEnrollmentAction(
  _previousState: InitialEnrollmentActionState,
  formData: FormData,
): Promise<InitialEnrollmentActionState> {
  await requireAdmin();

  const parsed = initialEnrollmentSchema.safeParse({
    applicationId: getFormString(formData, "applicationId"),
    academicYearId: getFormString(formData, "academicYearId"),
    classId: getFormString(formData, "classId"),
    sectionId: getFormString(formData, "sectionId"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please correct the enrollment information.",
      fieldErrors: getFieldErrors(parsed.error),
    };
  }

  try {
    const result = await createInitialEnrollmentService(parsed.data);

    revalidatePath(`/management/admission/${parsed.data.applicationId}`);

    return {
      success: true,
      message: result.message,
    };
  } catch (error) {
    if (error instanceof InitialEnrollmentError) {
      const field = getErrorField(error.code);

      return {
        success: false,
        message: error.message,
        ...(field && {
          fieldErrors: {
            [field]: [error.message],
          },
        }),
      };
    }

    console.error("[createInitialEnrollmentAction]", error);

    return {
      success: false,
      message: "Unable to enroll the student. Please try again.",
    };
  }
}
