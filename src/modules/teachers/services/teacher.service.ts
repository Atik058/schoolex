import "server-only";

import { z } from "zod";

import {
  getActiveTeachersForAssignment,
  getTeacherAcademicYears,
  getTeacherAssignments,
  getTeacherDetails,
  getTeacherPortalProfile,
  setTeacherActiveStatus,
  updateTeacherProfile,
} from "../repositories/teacher.repository";
import type { UpdateTeacherProfileInput } from "../schemas/teacher-schema";

export type TeacherServiceErrorCode =
  | "TEACHER_NOT_FOUND"
  | "INVALID_TEACHER_ID";

export class TeacherServiceError extends Error {
  constructor(
    public readonly code: TeacherServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "TeacherServiceError";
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

function validateTeacherId(id: string) {
  if (!z.uuid().safeParse(id).success) {
    throw new TeacherServiceError(
      "INVALID_TEACHER_ID",
      "The requested teacher was not found.",
    );
  }
}

export async function getAdminTeacherDetailsService(id: string) {
  validateTeacherId(id);
  return getTeacherDetails(id);
}

export async function getActiveTeachersForAssignmentService() {
  return getActiveTeachersForAssignment();
}

export async function getTeacherPortalProfileService(teacherId: string) {
  validateTeacherId(teacherId);

  const profile = await getTeacherPortalProfile(teacherId);

  if (!profile) {
    throw new TeacherServiceError(
      "TEACHER_NOT_FOUND",
      "The teacher profile was not found.",
    );
  }

  return profile;
}

export async function getTeacherTeachingAssignmentsService(
  teacherId: string,
  requestedAcademicYearId?: string,
) {
  validateTeacherId(teacherId);

  const { assignedYears, activeYears } =
    await getTeacherAcademicYears(teacherId);
  const academicYears = [...assignedYears];
  const activeAcademicYear = activeYears.length === 1 ? activeYears[0] : null;

  if (
    activeAcademicYear &&
    !academicYears.some((year) => year.id === activeAcademicYear.id)
  ) {
    academicYears.push(activeAcademicYear);
  }

  let selectedAcademicYear = activeAcademicYear;
  let selectionMessage: string | null = null;

  if (requestedAcademicYearId) {
    if (!z.uuid().safeParse(requestedAcademicYearId).success) {
      selectionMessage = "The selected academic year is invalid.";
    } else {
      const requestedYear = academicYears.find(
        (year) => year.id === requestedAcademicYearId,
      );

      if (requestedYear) {
        selectedAcademicYear = requestedYear;
      } else {
        selectionMessage =
          "That academic year is not available for your teaching assignments.";
      }
    }
  }

  academicYears.sort(
    (left, right) =>
      right.startDate.getTime() - left.startDate.getTime() ||
      left.id.localeCompare(right.id),
  );

  const assignments = selectedAcademicYear
    ? await getTeacherAssignments(teacherId, selectedAcademicYear.id)
    : [];

  const academicYearMessage =
    activeYears.length > 1
      ? "Multiple active academic years are configured. Contact an administrator."
      : activeYears.length === 0
        ? "No active academic year is configured."
        : null;

  return {
    academicYears,
    activeAcademicYear,
    selectedAcademicYear,
    assignments,
    message: selectionMessage ?? academicYearMessage,
  };
}

export async function getTeacherDashboardService(teacherId: string) {
  const [profile, teachingData] = await Promise.all([
    getTeacherPortalProfileService(teacherId),
    getTeacherTeachingAssignmentsService(teacherId),
  ]);
  const assignments = teachingData.assignments;

  return {
    profile,
    ...teachingData,
    summary: {
      classes: new Set(
        assignments.map((assignment) => assignment.section.class.id),
      ).size,
      sections: new Set(
        assignments.map((assignment) => assignment.section.id),
      ).size,
      subjects: new Set(
        assignments.map((assignment) => assignment.classSubject.subject.id),
      ).size,
    },
  };
}

export async function updateTeacherProfileService(
  data: UpdateTeacherProfileInput,
) {
  validateTeacherId(data.id);

  try {
    return await updateTeacherProfile(data);
  } catch (error) {
    if (isPrismaErrorCode(error, "P2025")) {
      throw new TeacherServiceError(
        "TEACHER_NOT_FOUND",
        "The requested teacher was not found.",
      );
    }

    throw error;
  }
}

export async function setTeacherActiveStatusService(
  id: string,
  isActive: boolean,
) {
  validateTeacherId(id);

  const result = await setTeacherActiveStatus(id, isActive);

  if (!result) {
    throw new TeacherServiceError(
      "TEACHER_NOT_FOUND",
      "The requested teacher was not found.",
    );
  }

  return result;
}
