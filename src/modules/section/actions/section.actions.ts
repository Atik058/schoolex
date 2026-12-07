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
import { redirect } from "next/navigation";
import { getFormString } from "@/src/lib/form";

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

const SECTION_LIST_PATH = "/management/section";

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------


/**
 * Converts an optional capacity field from FormData.
 *
 * Empty string -> null
 * Missing field -> undefined
 * Numeric string -> number
 * Invalid value -> NaN (Zod will reject it)
 */
function getFormCapacity(formData: FormData): number | null | undefined {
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
  } catch (error) {
    console.error("[createSectionAction]", error);

    return {
      success: false,
      message: getActionErrorMessage(error),
    };
  }
  revalidatePath(SECTION_LIST_PATH);
  redirect(SECTION_LIST_PATH);
}

// -----------------------------------------------------------------------------
// Update Section
// -----------------------------------------------------------------------------

export async function updateSectionAction(
  _prevState: SectionActionState,
  formData: FormData
): Promise<SectionActionState> {
  await requireAdmin();

  const id = formData.get("id");
  const name = formData.get("name");
  const capacityValue = formData.get("capacity");

  if (typeof id !== "string" || !id) {
    return { success: false, message: "Invalid section." };
  }

  const parsed = updateSectionSchema.safeParse({
    name,
    capacity:
      typeof capacityValue !== "string" || capacityValue === ""
        ? null
        : Number(capacityValue),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please correct the form errors.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    await updateSectionService(id, parsed.data);

    revalidatePath("/management/section");

    return {
      success: true,
      message: "Section updated successfully.",
    };
  } catch (error) {
    if (error instanceof SectionServiceError) {
      switch (error.code) {
        case "SECTION_NOT_FOUND":
          return { success: false, message: "Section not found." };
        case "SECTION_ALREADY_EXISTS":
          return {
            success: false,
            message: "A section with this name already exists in this class.",
            fieldErrors: { name: ["This section name already exists in this class."] },
          };
        default:
          return { success: false, message: "Unable to update the section." };
      }
    }

    console.error("Update section error:", error);
    return { success: false, message: "Something went wrong. Please try again." };
  }
}
