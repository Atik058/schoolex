"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getFormString } from "@/src/lib/form";
import { requireAdmin } from "../../auth/services/authorization.service";

import { createClassSubjectSchema, deleteClassSubjectSchema } from "../schemas/class-subject.schema";

import {
  assignSubjectsToClass,
  removeSubjectFromClass,
  ClassSubjectServiceError,
} from "../services/class-subject.service";

// -----------------------------------------------------
// TYPES
// -----------------------------------------------------

export type ClassSubjectActionState = {
  success: boolean;
  message: string;
};

// -----------------------------------------------------
// ASSIGN SUBJECTS
// -----------------------------------------------------

export async function assignSubjectsToClassAction(
  _previousState: ClassSubjectActionState,
  formData: FormData,
): Promise<ClassSubjectActionState> {
  await requireAdmin();

  const classId = getFormString(formData, "classId");
  const rawSubjectIds = getFormString(formData, "subjectIds");

  let subjectIds: unknown;

  try {
    subjectIds = JSON.parse(rawSubjectIds);
  } catch {
    return {
      success: false,
      message: "Invalid subject selection.",
    };
  }

  const validation = createClassSubjectSchema.safeParse({
    classId,
    subjectIds,
  });

  if (!validation.success) {
    return {
      success: false,
      message:
        validation.error.issues[0]?.message ??
        "Please select valid subjects.",
    };
  }

  try {
    const result = await assignSubjectsToClass(
      validation.data.classId,
      validation.data.subjectIds,
    );

    revalidatePath(`/management/classes/${validation.data.classId}`);

    return {
      success: true,
      message:
        result.createdCount > 0
          ? `${result.createdCount} subject(s) assigned successfully for ${result.academicYearName}.`
          : "All selected subjects were already assigned.",
    };
  } catch (error) {
    if (error instanceof ClassSubjectServiceError) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error("[assignSubjectsToClassAction]", error);

    return {
      success: false,
      message: "Something went wrong. Please try again.",
    };
  }
}

// -----------------------------------------------------
// REMOVE SUBJECT ASSIGNMENT
// -----------------------------------------------------

export async function removeClassSubjectAction(
  _previousState: ClassSubjectActionState,
  formData: FormData,
): Promise<ClassSubjectActionState> {
  await requireAdmin();

  const validation = deleteClassSubjectSchema.safeParse({
    classId: getFormString(formData, "classId"),
    classSubjectId: getFormString(formData, "classSubjectId"),
  });

  if (!validation.success) {
    return {
      success: false,
      message:
        validation.error.issues[0]?.message ??
        "Invalid removal request.",
    };
  }

  const { classId, classSubjectId } = validation.data;

  try {
    await removeSubjectFromClass(classSubjectId, classId);

    revalidatePath(`/management/classes/${classId}`);

    return {
      success: true,
      message: "Subject removed from this class successfully.",
    };
  } catch (error) {
    if (error instanceof ClassSubjectServiceError) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error("[removeClassSubjectAction]", error);

    return {
      success: false,
      message: "Something went wrong. Please try again.",
    };
  }
}