"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getFormString } from "@/src/lib/form";
import { requireTeacher } from "../../auth/services/authorization.service";
import { saveExaminationMarksSchema } from "../schemas/examination.schema";
import {
  ExaminationServiceError,
  saveTeacherExaminationMarksService,
} from "../services/examination.service";

export type TeacherExaminationActionState = {
  success: boolean;
  message: string;
};

function parseEntries(value: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}

function getValidationMessage(error: z.ZodError) {
  return error.issues[0]?.message ?? "Please check the examination entries.";
}

export async function saveTeacherExaminationMarksAction(
  _previousState: TeacherExaminationActionState,
  formData: FormData,
): Promise<TeacherExaminationActionState> {
  const user = await requireTeacher();
  const validation = saveExaminationMarksSchema.safeParse({
    examinationSubjectId: getFormString(formData, "examinationSubjectId"),
    sectionId: getFormString(formData, "sectionId"),
    entries: parseEntries(getFormString(formData, "entries")),
  });

  if (!validation.success) {
    return {
      success: false,
      message: getValidationMessage(validation.error),
    };
  }

  try {
    const result = await saveTeacherExaminationMarksService(
      user.teacher.id,
      validation.data,
    );

    revalidatePath("/dashboard/teacher/exams-results");
    revalidatePath(
      `/dashboard/teacher/exams-results/${validation.data.examinationSubjectId}/${validation.data.sectionId}`,
    );

    return {
      success: true,
      message: `${result.savedCount} student outcome(s) saved.`,
    };
  } catch (error) {
    if (error instanceof ExaminationServiceError) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error("[saveTeacherExaminationMarksAction]", error);
    return {
      success: false,
      message: "Something went wrong while saving examination marks.",
    };
  }
}
