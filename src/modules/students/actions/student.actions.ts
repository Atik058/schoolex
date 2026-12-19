"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import {
  guardianSearchSchema,
  studentGuardianSchema,
  updateStudentSchema,
} from "../schemas/student.schema";
import {
  createStudentGuardianService,
  deleteStudentGuardianService,
  searchGuardiansService,
  StudentServiceError,
  updateStudentGuardianService,
  updateStudentService,
} from "../services/student.service";

export type StudentActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

function fieldErrors(error: z.ZodError) {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    result[key] = [...(result[key] ?? []), issue.message];
  }
  return result;
}

function nullableFormValue(formData: FormData, key: string) {
  const value = formData.get(key);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function getRelationshipInput(formData: FormData) {
  return {
    studentId: formData.get("studentId"),
    guardianId: formData.get("guardianId"),
    relationship: nullableFormValue(formData, "relationship"),
    isPrimary: formData.get("isPrimary") === "on",
    isEmergencyContact: formData.get("isEmergencyContact") === "on",
  };
}

function actionErrorMessage(error: unknown) {
  if (error instanceof StudentServiceError) return error.message;
  return "Something went wrong. Please try again.";
}

export async function updateStudentAction(
  _previousState: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  await requireAdmin();

  const parsed = updateStudentSchema.safeParse({
    id: formData.get("id"),
    firstName: formData.get("firstName"),
    lastName: nullableFormValue(formData, "lastName"),
    dateOfBirth: nullableFormValue(formData, "dateOfBirth"),
    gender: nullableFormValue(formData, "gender"),
    phone: nullableFormValue(formData, "phone"),
    presentAddress: formData.get("presentAddress"),
    permanentAddress: nullableFormValue(formData, "permanentAddress"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please correct the highlighted fields.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  try {
    await updateStudentService(parsed.data);
    revalidatePath("/management/students");
    revalidatePath(`/management/students/${parsed.data.id}`);
    return { success: true, message: "Student information updated." };
  } catch (error) {
    console.error("[updateStudentAction]", error);
    return { success: false, message: actionErrorMessage(error) };
  }
}

export type GuardianSearchResult = {
  success: boolean;
  message: string;
  guardians: Awaited<ReturnType<typeof searchGuardiansService>>;
};

export async function searchGuardiansAction(
  input: unknown,
): Promise<GuardianSearchResult> {
  await requireAdmin();

  const parsed = guardianSearchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      message: "Enter at least two characters to search.",
      guardians: [],
    };
  }

  try {
    const guardians = await searchGuardiansService(
      parsed.data.studentId,
      parsed.data.search,
    );
    return { success: true, message: "", guardians };
  } catch (error) {
    console.error("[searchGuardiansAction]", error);
    return {
      success: false,
      message: actionErrorMessage(error),
      guardians: [],
    };
  }
}

export async function createStudentGuardianAction(
  _previousState: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  await requireAdmin();

  const parsed = studentGuardianSchema.safeParse(
    getRelationshipInput(formData),
  );
  if (!parsed.success) {
    return {
      success: false,
      message: "Please select a valid guardian.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  try {
    await createStudentGuardianService(parsed.data);
    revalidatePath(`/management/students/${parsed.data.studentId}`);
    return { success: true, message: "Guardian associated with student." };
  } catch (error) {
    console.error("[createStudentGuardianAction]", error);
    return { success: false, message: actionErrorMessage(error) };
  }
}

export async function updateStudentGuardianAction(
  _previousState: StudentActionState,
  formData: FormData,
): Promise<StudentActionState> {
  await requireAdmin();

  const parsed = studentGuardianSchema.safeParse(
    getRelationshipInput(formData),
  );
  if (!parsed.success) {
    return {
      success: false,
      message: "Please correct the guardian relationship details.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  try {
    await updateStudentGuardianService(parsed.data);
    revalidatePath(`/management/students/${parsed.data.studentId}`);
    return { success: true, message: "Guardian relationship updated." };
  } catch (error) {
    console.error("[updateStudentGuardianAction]", error);
    return { success: false, message: actionErrorMessage(error) };
  }
}

export async function removeStudentGuardianAction(
  formData: FormData,
): Promise<StudentActionState> {
  await requireAdmin();

  const parsed = z
    .object({ studentId: z.uuid(), guardianId: z.uuid() })
    .safeParse({
      studentId: formData.get("studentId"),
      guardianId: formData.get("guardianId"),
    });

  if (!parsed.success) {
    return { success: false, message: "Invalid guardian relationship." };
  }

  try {
    await deleteStudentGuardianService(
      parsed.data.studentId,
      parsed.data.guardianId,
    );
    revalidatePath(`/management/students/${parsed.data.studentId}`);
    return { success: true, message: "Guardian relationship removed." };
  } catch (error) {
    console.error("[removeStudentGuardianAction]", error);
    return { success: false, message: actionErrorMessage(error) };
  }
}
