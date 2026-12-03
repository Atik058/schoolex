
"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "../../auth/services/authorization.service";
import { createSectionSchema } from "../schemas/section-schema";
import { createSectionService } from "../services/create-section.service";
import type { SectionFormState } from "../types/section-form-state";

function getFormString(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function createSectionAction(
  _previousState: SectionFormState,
  formData: FormData,
): Promise<SectionFormState> {
  try {
    await requireAdmin();

    const parsed = createSectionSchema.safeParse({
      classId: getFormString(formData, "classId"),
      name: getFormString(formData, "name"),
      capacity: getFormString(formData, "capacity"),
    });

    if (!parsed.success) {
      return {
        success: false,
        message: "Please correct the section information.",
        errors: parsed.error.flatten().fieldErrors,
      };
    }

    await createSectionService(parsed.data);

    revalidatePath("/management/sections");

    return {
      success: true,
      message: "Section created successfully.",
    };
  } catch (error) {
    console.error("Create section action failed:", error);

    if (error instanceof Error) {
      if (error.message === "CLASS_NOT_FOUND") {
        return {
          success: false,
          message: "The selected class does not exist.",
          errors: {
            classId: ["Please select a valid class."],
          },
        };
      }

      if (error.message === "SECTION_ALREADY_EXISTS") {
        return {
          success: false,
          message: "This section already exists in the selected class.",
          errors: {
            name: ["This section already exists in the selected class."],
          },
        };
      }
    }

    return {
      success: false,
      message: "Could not create the section.",
    };
  }
}
