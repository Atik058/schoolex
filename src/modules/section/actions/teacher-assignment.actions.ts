"use server";

import { revalidatePath } from "next/cache";

import { getFormString } from "@/src/lib/form";
import { requireAdmin } from "../../auth/services/authorization.service";
import { assignSectionTeacherSchema } from "../schemas/teacher-assignment.schema";
import {
  assignTeacherToSectionSubject,
  SectionTeacherAssignmentServiceError,
} from "../services/section.service";

export type SectionTeacherAssignmentActionState = {
  success: boolean;
  message: string;
};

export async function assignTeacherToSectionSubjectAction(
  _previousState: SectionTeacherAssignmentActionState,
  formData: FormData,
): Promise<SectionTeacherAssignmentActionState> {
  await requireAdmin();

  const validation = assignSectionTeacherSchema.safeParse({
    sectionId: getFormString(formData, "sectionId"),
    classSubjectId: getFormString(formData, "classSubjectId"),
    teacherId: getFormString(formData, "teacherId"),
  });

  if (!validation.success) {
    return {
      success: false,
      message:
        validation.error.issues[0]?.message ??
        "Please select a valid teacher assignment.",
    };
  }

  try {
    await assignTeacherToSectionSubject(validation.data);

    revalidatePath(`/management/section/${validation.data.sectionId}`);

    return {
      success: true,
      message: "Teacher assignment saved successfully.",
    };
  } catch (error) {
    if (error instanceof SectionTeacherAssignmentServiceError) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error("[assignTeacherToSectionSubjectAction]", error);

    return {
      success: false,
      message: "Something went wrong. Please try again.",
    };
  }
}
