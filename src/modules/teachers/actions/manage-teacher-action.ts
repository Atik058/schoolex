"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getFormString } from "@/src/lib/form";
import { requireAdmin } from "../../auth/services/authorization.service";
import { updateTeacherProfileSchema } from "../schemas/teacher-schema";
import {
  setTeacherActiveStatusService,
  TeacherServiceError,
  updateTeacherProfileService,
} from "../services/teacher.service";
import type { TeacherManagementActionState } from "../types/teacher-form-state";

function fieldErrors(error: z.ZodError) {
  const result: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    result[key] = [...(result[key] ?? []), issue.message];
  }

  return result;
}

function actionErrorMessage(error: unknown) {
  if (error instanceof TeacherServiceError) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
}

export async function updateTeacherProfileAction(
  _previousState: TeacherManagementActionState,
  formData: FormData,
): Promise<TeacherManagementActionState> {
  await requireAdmin();

  const parsed = updateTeacherProfileSchema.safeParse({
    id: getFormString(formData, "id"),
    firstName: getFormString(formData, "firstName"),
    lastName: getFormString(formData, "lastName"),
    phone: getFormString(formData, "phone"),
    address: getFormString(formData, "address"),
    joiningDate: getFormString(formData, "joiningDate"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please correct the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  try {
    await updateTeacherProfileService(parsed.data);
    revalidatePath("/management/teachers");
    revalidatePath(`/management/teachers/${parsed.data.id}`);
    return { success: true, message: "Teacher information updated." };
  } catch (error) {
    console.error("[updateTeacherProfileAction]", error);
    return { success: false, message: actionErrorMessage(error) };
  }
}

const teacherStatusSchema = z.object({
  teacherId: z.uuid(),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export async function setTeacherActiveStatusAction(
  _previousState: TeacherManagementActionState,
  formData: FormData,
): Promise<TeacherManagementActionState> {
  await requireAdmin();

  const parsed = teacherStatusSchema.safeParse({
    teacherId: getFormString(formData, "teacherId"),
    isActive: getFormString(formData, "isActive"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Invalid teacher status request.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  try {
    await setTeacherActiveStatusService(
      parsed.data.teacherId,
      parsed.data.isActive,
    );
    revalidatePath("/management/teachers");
    revalidatePath(`/management/teachers/${parsed.data.teacherId}`);
    return {
      success: true,
      message: parsed.data.isActive
        ? "Teacher reactivated."
        : "Teacher deactivated.",
    };
  } catch (error) {
    console.error("[setTeacherActiveStatusAction]", error);
    return { success: false, message: actionErrorMessage(error) };
  }
}
