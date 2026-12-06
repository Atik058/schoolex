
"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "../../auth/services/authorization.service";

import {
  createSectionSchema,
  updateSectionSchema,
} from "../schemas/section.schema";

import {
  createSectionService,
  updateSectionService,
  SectionServiceError,
} from "../services/section.service";

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export type SectionActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const SECTION_LIST_PATH = "/management/sections";

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function getFormString(formData: FormData, field: string): string {
  const value = formData.get(field);

  return typeof value === "string" ? value : "";
}

/**
 * Converts an optional capacity field from FormData.
 *
 * Empty string -> null
 * Missing field -> undefined
 * Numeric string -> number
 * Invalid value -> NaN (Zod will reject it)
 */
function getFormCapacity(
  formData: FormData,
): number | null | undefined {
  const value = formData.get("capacity");

  if (value === null) {
    return undefined;
  }

  if (typeof value !== "string") {
    return Number.NaN;
  }

  const trimmedValue = value.trim();

  if (trimmedValue === "") {
    return null;
  }

  return Number(trimmedValue);
}

function getFieldErrors(
  error: z.ZodError,
): Record<string, string[]> {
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

function getActionErrorMessage(error: unknown): string {
  if (error instanceof SectionServiceError) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
}

// -----------------------------------------------------------------------------
// Create Section
// -----------------------------------------------------------------------------

export async function createSectionAction(
  _previousState: SectionActionState,
  formData: FormData,
): Promise<SectionActionState> {
  // 1. Authorize the administrator.
  await requireAdmin();

  // 2. Convert FormData into the expected input structure.
  const input = {
    name: getFormString(formData, "name"),
    classId: getFormString(formData, "classId"),
    capacity: getFormCapacity(formData),
  };

  // 3. Validate submitted data.
  const validation = createSectionSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: getValidationMessage(validation.error),
      fieldErrors: getFieldErrors(validation.error),
    };
  }

  // 4. Execute the business operation.
  try {
    await createSectionService(validation.data);

    // 5. Refresh the section listing.
    revalidatePath(SECTION_LIST_PATH);

    return {
      success: true,
      message: "Section created successfully.",
    };
  } catch (error) {
    console.error("[createSectionAction]", error);

    return {
      success: false,
      message: getActionErrorMessage(error),
    };
  }
}

// -----------------------------------------------------------------------------
// Update Section
// -----------------------------------------------------------------------------

export async function updateSectionAction(
  _previousState: SectionActionState,
  formData: FormData,
): Promise<SectionActionState> {
  // 1. Authorize the administrator.
  await requireAdmin();

  // 2. Validate the section ID.
  const id = getFormString(formData, "id");

  const idValidation = z.uuid().safeParse(id);

  if (!idValidation.success) {
    return {
      success: false,
      message: "Invalid section ID.",
      fieldErrors: {
        id: ["Please provide a valid section ID."],
      },
    };
  }

  // 3. Convert FormData into the expected input structure.
  const input = {
    ...(formData.has("name")
      ? { name: getFormString(formData, "name") }
      : {}),
    ...(formData.has("capacity")
      ? { capacity: getFormCapacity(formData) }
      : {}),
  };

  // 4. Validate submitted data.
  const validation = updateSectionSchema.safeParse(input);

  if (!validation.success) {
    return {
      success: false,
      message: getValidationMessage(validation.error),
      fieldErrors: getFieldErrors(validation.error),
    };
  }

  // 5. Execute the business operation.
  try {
    await updateSectionService(idValidation.data, validation.data);

    // 6. Refresh the section listing.
    revalidatePath(SECTION_LIST_PATH);

    return {
      success: true,
      message: "Section updated successfully.",
    };
  } catch (error) {
    console.error("[updateSectionAction]", error);

    return {
      success: false,
      message: getActionErrorMessage(error),
    };
  }
}
