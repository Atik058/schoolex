import "server-only";

import { createInitialEnrollment } from "../repositories/initial-enrollment.repository";
import type { InitialEnrollmentInput } from "../schemas/initial-enrollment.schema";

export type InitialEnrollmentErrorCode =
  | "APPLICATION_NOT_FOUND"
  | "APPLICATION_NOT_PAID"
  | "PAYMENT_NOT_PAID"
  | "STUDENT_NOT_FOUND"
  | "ACADEMIC_YEAR_NOT_ACTIVE"
  | "CLASS_NOT_FOUND"
  | "SECTION_NOT_FOUND"
  | "SECTION_CLASS_MISMATCH"
  | "ALREADY_ENROLLED"
  | "SECTION_FULL"
  | "CONCURRENT_MODIFICATION";

export class InitialEnrollmentError extends Error {
  constructor(
    public readonly code: InitialEnrollmentErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "InitialEnrollmentError";
  }
}

function isPrismaErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function isDuplicateEnrollmentError(error: unknown): boolean {
  if (
    !isPrismaErrorCode(error, "P2002") ||
    typeof error !== "object" ||
    error === null ||
    !("meta" in error) ||
    typeof error.meta !== "object" ||
    error.meta === null ||
    !("target" in error.meta)
  ) {
    return false;
  }

  const target = error.meta.target;

  if (Array.isArray(target)) {
    return (
      target.includes("studentId") &&
      target.includes("academicYearId")
    );
  }

  return (
    typeof target === "string" &&
    target.includes("studentId") &&
    target.includes("academicYearId")
  );
}

export async function createInitialEnrollmentService(
  input: InitialEnrollmentInput,
) {
  let result;

  try {
    result = await createInitialEnrollment(input);
  } catch (error) {
    if (isDuplicateEnrollmentError(error)) {
      throw new InitialEnrollmentError(
        "ALREADY_ENROLLED",
        "This student is already enrolled in the selected academic year.",
      );
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new InitialEnrollmentError(
        "CONCURRENT_MODIFICATION",
        "Enrollment data changed while you were submitting. Refresh and try again.",
      );
    }

    throw error;
  }

  switch (result.status) {
    case "APPLICATION_NOT_FOUND":
      throw new InitialEnrollmentError(
        result.status,
        "Admission application not found.",
      );
    case "APPLICATION_NOT_PAID":
    case "PAYMENT_NOT_PAID":
      throw new InitialEnrollmentError(
        result.status,
        "This application has not completed admission payment.",
      );
    case "STUDENT_NOT_FOUND":
      throw new InitialEnrollmentError(
        result.status,
        "The official Student record is missing. Enrollment is unavailable until the admission record is recovered.",
      );
    case "ACADEMIC_YEAR_NOT_ACTIVE":
      throw new InitialEnrollmentError(
        result.status,
        "Please select an active academic year.",
      );
    case "CLASS_NOT_FOUND":
      throw new InitialEnrollmentError(
        result.status,
        "Please select a valid class.",
      );
    case "SECTION_NOT_FOUND":
      throw new InitialEnrollmentError(
        result.status,
        "Please select a valid section.",
      );
    case "SECTION_CLASS_MISMATCH":
      throw new InitialEnrollmentError(
        result.status,
        "The selected section does not belong to the selected class.",
      );
    case "ALREADY_ENROLLED":
      throw new InitialEnrollmentError(
        result.status,
        "This student is already enrolled in the selected academic year.",
      );
    case "SECTION_FULL":
      throw new InitialEnrollmentError(
        result.status,
        "This section is full. Please select another section.",
      );
    case "SUCCESS":
      return {
        message: "Student enrolled successfully.",
      };
  }
}
