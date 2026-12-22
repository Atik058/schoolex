"use server";

import { revalidatePath } from "next/cache";

import { requireTeacher } from "../../auth/services/authorization.service";
import { submitSectionAttendanceSchema } from "../schemas/attendance.schema";
import type { AttendanceActionState } from "../types/attendance.types";
import {
  AttendanceServiceError,
  submitSectionAttendanceService,
} from "../services/attendance.service";

function getFieldErrors(error: {
  flatten: () => { fieldErrors: Record<string, string[] | undefined> };
}) {
  const fieldErrors: Record<string, string[]> = {};

  for (const [field, messages] of Object.entries(
    error.flatten().fieldErrors,
  )) {
    if (messages?.length) {
      fieldErrors[field] = messages;
    }
  }

  return fieldErrors;
}

export async function submitSectionAttendanceAction(
  _previousState: AttendanceActionState,
  formData: FormData,
): Promise<AttendanceActionState> {
  const user = await requireTeacher();
  const entriesJson = formData.get("entries");
  let entries: unknown = [];

  if (typeof entriesJson === "string") {
    try {
      entries = JSON.parse(entriesJson);
    } catch {
      entries = [];
    }
  }

  const validation = submitSectionAttendanceSchema.safeParse({
    academicYearId: formData.get("academicYearId"),
    sectionId: formData.get("sectionId"),
    attendanceDate: formData.get("attendanceDate"),
    entries,
  });

  if (!validation.success) {
    return {
      success: false,
      message:
        validation.error.issues[0]?.message ??
        "Please check the attendance information.",
      fieldErrors: getFieldErrors(validation.error),
    };
  }

  try {
    await submitSectionAttendanceService(
      user.teacher.id,
      validation.data,
    );

    revalidatePath("/dashboard/teacher/attendance");
    revalidatePath("/management/attendance");

    return {
      success: true,
      message: "Section attendance submitted successfully.",
    };
  } catch (error) {
    if (error instanceof AttendanceServiceError) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error("[submitSectionAttendanceAction]", error);
    return {
      success: false,
      message: "Something went wrong while submitting attendance.",
    };
  }
}
