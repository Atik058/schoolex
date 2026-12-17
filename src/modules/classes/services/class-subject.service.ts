import "server-only";

import {
  createClassSubjectAssignments,
  findAvailableSubjectsForClass,
  deleteClassSubjectAssignment,
} from "../repositories/class.repository";

// -----------------------------------------------------
// ERRORS
// -----------------------------------------------------

type ClassSubjectServiceErrorCode =
  | "CLASS_NOT_FOUND"
  | "NO_ACTIVE_ACADEMIC_YEAR"
  | "INVALID_SUBJECTS"
  | "CLASS_SUBJECT_NOT_FOUND"
  | "HAS_TEACHER_ASSIGNMENTS"
  | "USED_IN_EXAMINATION"
  | "CONCURRENT_MODIFICATION";

export class ClassSubjectServiceError extends Error {
  constructor(
    message: string,
    public readonly code: ClassSubjectServiceErrorCode,
  ) {
    super(message);
    this.name = "ClassSubjectServiceError";
  }
}

// -----------------------------------------------------
// GET AVAILABLE SUBJECTS
// -----------------------------------------------------

export async function getAvailableSubjectsForClass(classId: string) {
  return findAvailableSubjectsForClass(classId);
}

// -----------------------------------------------------
// ASSIGN SUBJECTS
// -----------------------------------------------------

export async function assignSubjectsToClass(
  classId: string,
  subjectIds: string[],
) {
  const result = await createClassSubjectAssignments(
    classId,
    subjectIds,
  );

  switch (result.status) {
    case "CLASS_NOT_FOUND":
      throw new ClassSubjectServiceError(
        "Class not found.",
        "CLASS_NOT_FOUND",
      );

    case "NO_ACTIVE_ACADEMIC_YEAR":
      throw new ClassSubjectServiceError(
        "Please activate an academic year before assigning subjects.",
        "NO_ACTIVE_ACADEMIC_YEAR",
      );

    case "INVALID_SUBJECTS":
      throw new ClassSubjectServiceError(
        "One or more selected subjects do not exist.",
        "INVALID_SUBJECTS",
      );

    case "SUCCESS":
      return {
        createdCount: result.createdCount,
        academicYearName: result.academicYearName,
      };
  }
}


// -----------------------------------------------------
// REMOVE SUBJECT ASSIGNMENT
// -----------------------------------------------------

export async function removeSubjectFromClass(
  classSubjectId: string,
  classId: string,
) {
  try {
    const result = await deleteClassSubjectAssignment(
      classSubjectId,
      classId,
    );

    switch (result.status) {
      case "NOT_FOUND":
        throw new ClassSubjectServiceError(
          "Subject assignment not found.",
          "CLASS_SUBJECT_NOT_FOUND",
        );

      case "HAS_TEACHER_ASSIGNMENTS":
        throw new ClassSubjectServiceError(
          "This subject cannot be removed because teachers are assigned to it. Remove those teacher assignments first.",
          "HAS_TEACHER_ASSIGNMENTS",
        );

      case "USED_IN_EXAMINATION":
        throw new ClassSubjectServiceError(
          "This subject cannot be removed because it is already configured for an examination in this class and academic year.",
          "USED_IN_EXAMINATION",
        );

      case "SUCCESS":
        return { success: true };
    }
  } catch (error) {
    if (error instanceof ClassSubjectServiceError) {
      throw error;
    }

    // Prisma transaction conflict (Serializable isolation).
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      throw new ClassSubjectServiceError(
        "This assignment was modified by another request. Please refresh and try again.",
        "CONCURRENT_MODIFICATION",
      );
    }

    throw error;
  }
}