import "server-only";

import { z } from "zod";

import {
  createStudentGuardian,
  deleteStudentGuardian,
  findActiveAcademicYears,
  findGuardian,
  findGuardianByUserId,
  findGuardianStudentDetails,
  findGuardianStudents,
  findGuardianOptions,
  findStudent,
  findStudentDetails,
  findStudentDirectory,
  findStudentDirectoryOptions,
  updateStudent,
  updateStudentGuardian,
} from "../repositories/student.repository";
import type {
  StudentGuardianInput,
  StudentQueryInput,
  UpdateStudentInput,
} from "../schemas/student.schema";

export type StudentServiceErrorCode =
  | "STUDENT_NOT_FOUND"
  | "GUARDIAN_NOT_FOUND"
  | "RELATIONSHIP_NOT_FOUND"
  | "RELATIONSHIP_ALREADY_EXISTS"
  | "ACTIVE_ACADEMIC_YEAR_NOT_CONFIGURED"
  | "MULTIPLE_ACTIVE_ACADEMIC_YEARS";

export class StudentServiceError extends Error {
  constructor(
    public readonly code: StudentServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "StudentServiceError";
  }
}

function isPrismaErrorCode(error: unknown, code: string) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

export async function getStudentDirectoryOptionsService() {
  return findStudentDirectoryOptions();
}

export async function getStudentDirectoryService(
  query: StudentQueryInput,
) {
  return findStudentDirectory(query);
}

export async function getStudentDetailsService(id: string) {
  if (!z.uuid().safeParse(id).success) {
    throw new StudentServiceError(
      "STUDENT_NOT_FOUND",
      "The requested student was not found.",
    );
  }

  const student = await findStudentDetails(id);

  if (!student) {
    throw new StudentServiceError(
      "STUDENT_NOT_FOUND",
      "The requested student was not found.",
    );
  }

  return student;
}

export async function getGuardianChildrenService(userId: string) {
  if (!z.uuid().safeParse(userId).success) {
    throw new StudentServiceError(
      "GUARDIAN_NOT_FOUND",
      "The guardian account was not found.",
    );
  }

  const [guardian, activeAcademicYears] = await Promise.all([
    findGuardianByUserId(userId),
    findActiveAcademicYears(),
  ]);

  if (!guardian) {
    throw new StudentServiceError(
      "GUARDIAN_NOT_FOUND",
      "The guardian account was not found.",
    );
  }

  if (activeAcademicYears.length === 0) {
    throw new StudentServiceError(
      "ACTIVE_ACADEMIC_YEAR_NOT_CONFIGURED",
      "There is no active academic year configured.",
    );
  }

  if (activeAcademicYears.length > 1) {
    throw new StudentServiceError(
      "MULTIPLE_ACTIVE_ACADEMIC_YEARS",
      "Multiple active academic years are configured.",
    );
  }

  const students = await findGuardianStudents(
    guardian.id,
    activeAcademicYears[0].id,
  );

  return {
    guardian,
    activeAcademicYear: activeAcademicYears[0],
    students,
  };
}

export async function getGuardianChildDetailsService(
  userId: string,
  studentId: string,
) {
  if (
    !z.uuid().safeParse(userId).success ||
    !z.uuid().safeParse(studentId).success
  ) {
    throw new StudentServiceError(
      "STUDENT_NOT_FOUND",
      "The requested student was not found.",
    );
  }

  const [guardian, activeAcademicYears] = await Promise.all([
    findGuardianByUserId(userId),
    findActiveAcademicYears(),
  ]);

  if (!guardian) {
    throw new StudentServiceError(
      "GUARDIAN_NOT_FOUND",
      "The guardian account was not found.",
    );
  }

  if (activeAcademicYears.length === 0) {
    throw new StudentServiceError(
      "ACTIVE_ACADEMIC_YEAR_NOT_CONFIGURED",
      "There is no active academic year configured.",
    );
  }

  if (activeAcademicYears.length > 1) {
    throw new StudentServiceError(
      "MULTIPLE_ACTIVE_ACADEMIC_YEARS",
      "Multiple active academic years are configured.",
    );
  }

  const student = await findGuardianStudentDetails(
    guardian.id,
    studentId,
  );

  if (!student) {
    throw new StudentServiceError(
      "STUDENT_NOT_FOUND",
      "The requested student was not found.",
    );
  }

  const guardians = student.guardians.map((relationship) =>
    relationship.guardianId === guardian.id
      ? {
          relationship: relationship.relationship,
          isPrimary: relationship.isPrimary,
          isEmergencyContact: relationship.isEmergencyContact,
          profile: {
            firstName: guardian.firstName,
            lastName: guardian.lastName,
            phone: guardian.phone,
            email: guardian.email,
            address: guardian.address,
            occupation: guardian.occupation,
          },
        }
      : {
          relationship: relationship.relationship,
          isPrimary: relationship.isPrimary,
          isEmergencyContact: relationship.isEmergencyContact,
          profile: null,
        },
  );

  return {
    student: {
      ...student,
      guardians,
    },
    activeAcademicYear: activeAcademicYears[0],
  };
}

export async function updateStudentService(data: UpdateStudentInput) {
  const student = await findStudent(data.id);

  if (!student) {
    throw new StudentServiceError(
      "STUDENT_NOT_FOUND",
      "The requested student was not found.",
    );
  }

  return updateStudent(data);
}

export async function searchGuardiansService(
  studentId: string,
  search: string,
) {
  const student = await findStudent(studentId);

  if (!student) {
    throw new StudentServiceError(
      "STUDENT_NOT_FOUND",
      "The requested student was not found.",
    );
  }

  return findGuardianOptions(studentId, search);
}

export async function createStudentGuardianService(
  data: StudentGuardianInput,
) {
  const [student, guardian] = await Promise.all([
    findStudent(data.studentId),
    findGuardian(data.guardianId),
  ]);

  if (!student) {
    throw new StudentServiceError(
      "STUDENT_NOT_FOUND",
      "The requested student was not found.",
    );
  }

  if (!guardian) {
    throw new StudentServiceError(
      "GUARDIAN_NOT_FOUND",
      "The selected guardian was not found.",
    );
  }

  try {
    return await createStudentGuardian(data);
  } catch (error) {
    if (isPrismaErrorCode(error, "P2002")) {
      throw new StudentServiceError(
        "RELATIONSHIP_ALREADY_EXISTS",
        "This guardian is already associated with the student.",
      );
    }

    throw error;
  }
}

export async function updateStudentGuardianService(
  data: StudentGuardianInput,
) {
  try {
    return await updateStudentGuardian(data);
  } catch (error) {
    if (isPrismaErrorCode(error, "P2025")) {
      throw new StudentServiceError(
        "RELATIONSHIP_NOT_FOUND",
        "The guardian relationship was not found.",
      );
    }

    throw error;
  }
}

export async function deleteStudentGuardianService(
  studentId: string,
  guardianId: string,
) {
  const result = await deleteStudentGuardian(studentId, guardianId);

  if (result.count === 0) {
    throw new StudentServiceError(
      "RELATIONSHIP_NOT_FOUND",
      "The guardian relationship was not found.",
    );
  }
}
