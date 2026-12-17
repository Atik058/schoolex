
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getFormString } from "@/src/lib/form";

import { requireAdmin } from "../../auth/services/authorization.service";

import {
  createSubjectSchema,
  updateSubjectSchema,
} from "../schemas/subject.schema";

import {
  createSubjectService,
  updateSubjectService,
  SubjectServiceError,
} from "../services/subject.service";

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export type SubjectActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const SUBJECT_LIST_PATH = "/management/subjects";

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function getFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");

    if (!fieldErrors[field]) {
      fieldErrors[field] = [];
    }

    fieldErrors[field].push(issue.message);
  }

  return fieldErrors;
}

function getValidationMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the submitted information.";
}

// -----------------------------------------------------------------------------
// Create Subject
// -----------------------------------------------------------------------------

export async function createSubjectAction(
  _previousState: SubjectActionState,
  formData: FormData,
): Promise<SubjectActionState> {
  // 1. Authorize the administrator.
  await requireAdmin();

  // 2. Convert FormData into the expected input structure.
  const input = {
    name: getFormString(formData, "name"),
    code: getFormString(formData, "code"),
  };

  // 3. Validate submitted data.
  const validation = createSubjectSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: getValidationMessage(validation.error),
      fieldErrors: getFieldErrors(validation.error),
    };
  }

  // 4. Execute the business operation.
  try {
    await createSubjectService(validation.data);
  } catch (error) {
    console.error("[createSubjectAction]", error);

    if (error instanceof SubjectServiceError) {
      return {
        success: false,
        message: error.message,
        ...(error.code === "SUBJECT_ALREADY_EXISTS" && {
          fieldErrors: {
            code: ["A subject with this code already exists."],
          },
        }),
      };
    }

    return {
      success: false,
      message: "Something went wrong. Please try again.",
    };
  }

  // 5. Revalidate and redirect after successful creation.
  revalidatePath(SUBJECT_LIST_PATH);
  redirect(SUBJECT_LIST_PATH);
}

// -----------------------------------------------------------------------------
// Update Subject
// -----------------------------------------------------------------------------

export async function updateSubjectAction(
  _previousState: SubjectActionState,
  formData: FormData,
): Promise<SubjectActionState> {
  // 1. Authorize the administrator.
  await requireAdmin();

  // 2. Validate the subject ID.
  const id = formData.get("id");

  if (typeof id !== "string" || !id.trim()) {
    return {
      success: false,
      message: "Invalid subject.",
    };
  }

  // 3. Convert FormData into the expected input structure.
  const name = formData.get("name");
  const code = formData.get("code");

  const input = {
    ...(typeof name === "string" && { name }),
    ...(typeof code === "string" && { code }),
  };

  // 4. Validate submitted data.
  const validation = updateSubjectSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: getValidationMessage(validation.error),
      fieldErrors: getFieldErrors(validation.error),
    };
  }

  // 5. Execute the business operation.
  try {
    await updateSubjectService(id, validation.data);

    revalidatePath(SUBJECT_LIST_PATH);

    return {
      success: true,
      message: "Subject updated successfully.",
    };
  } catch (error) {
    if (error instanceof SubjectServiceError) {
      switch (error.code) {
        case "SUBJECT_NOT_FOUND":
          return {
            success: false,
            message: "Subject not found.",
          };

        case "SUBJECT_ALREADY_EXISTS":
          return {
            success: false,
            message: "A subject with this code already exists.",
            fieldErrors: {
              code: ["This subject code is already in use."],
            },
          };

        default:
          return {
            success: false,
            message: "Unable to update the subject.",
          };
      }
    }

    console.error("[updateSubjectAction]", error);

    return {
      success: false,
      message: "Something went wrong. Please try again.",
    };
  }
}
