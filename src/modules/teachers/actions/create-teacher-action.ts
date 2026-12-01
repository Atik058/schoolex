"use server";

import { requireAdmin } from "../../auth/services/authorization.service";
import { createTeacherSchema, credentialsSchema } from "../schemas/teacher-schema";
import { createTeacherAccount } from "../services/create-teacher.service";
import type { TeacherFormState } from "../types/teacher-form-state";

function getFormString(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function createTeacherAction(
  _previousState: TeacherFormState,
  formData: FormData,
): Promise<TeacherFormState> {
  try {
    await requireAdmin();

    const parsed = createTeacherSchema.safeParse({
      employeeNo: getFormString(formData, "employeeNo"),
      firstName: getFormString(formData, "firstName"),
      lastName: getFormString(formData, "lastName"),
      email: getFormString(formData, "email"),
      phone: getFormString(formData, "phone"),
      address: getFormString(formData, "address"),
      joiningDate: getFormString(formData, "joiningDate"),
    });

    if (!parsed.success) {
      return {
        success: false,
        message: "Please correct the teacher information.",
        errors: parsed.error.flatten().fieldErrors,
      };
    }

    const credentials = credentialsSchema.safeParse({
      password: getFormString(formData, "password"),
      confirmPassword: getFormString(formData, "confirmPassword"),
    });

    if (!credentials.success) {
      return {
        success: false,
        message: "Please correct the password fields.",
        errors: credentials.error.flatten().fieldErrors,
      };
    }

    const { password, confirmPassword } = credentials.data;

    if (password !== confirmPassword) {
      return {
        success: false,
        message: "Passwords do not match.",
        errors: {
          confirmPassword: ["Passwords do not match."],
        },
      };
    }

    const teacherData = parsed.data;

    await createTeacherAccount(teacherData, password);

    return {
      success: true,
      message: "Teacher account created successfully.",
    };
  } catch (error) {
    console.error("Create teacher action failed:", error);

    return {
      success: false,
      message: "Could not create the teacher account.",
    };
  }
}
