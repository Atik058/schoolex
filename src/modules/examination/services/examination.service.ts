import "server-only";

import { z } from "zod";

import {
  changeExaminationStatus,
  createExamination,
  findAdminExaminationById,
  findAdminExaminationOptions,
  findAdminExaminations,
  findGuardianExaminationResults,
  findTeacherExaminationMarkRoster,
  findTeacherOpenExaminationTargets,
  saveTeacherExaminationMarks,
  updateDraftExamination,
} from "../repositories/examination.repository";
import {
  createExaminationSchema,
  examinationStatusTransitionSchema,
  saveExaminationMarksSchema,
  updateExaminationSchema,
} from "../schemas/examination.schema";

export type ExaminationServiceErrorCode =
  | "INVALID_INPUT"
  | "ACADEMIC_YEAR_NOT_FOUND"
  | "INVALID_SUBJECT_ASSIGNMENTS"
  | "EXAMINATION_ALREADY_EXISTS"
  | "EXAMINATION_NOT_DRAFT"
  | "EXAMINATION_HAS_MARKS"
  | "EXAMINATION_NOT_FOUND"
  | "INVALID_STATUS_TRANSITION"
  | "EXAMINATION_SUBJECT_NOT_FOUND"
  | "EXAMINATION_NOT_OPEN"
  | "TEACHER_NOT_AUTHORIZED"
  | "INVALID_ROSTER"
  | "STUDENT_NOT_FOUND"
  | "CONCURRENT_MODIFICATION";

export class ExaminationServiceError extends Error {
  constructor(
    public readonly code: ExaminationServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ExaminationServiceError";
  }
}

export type GuardianExaminationResult = {
  enrollmentId: string;
  academicYear: {
    id: string;
    name: string;
    startDate: Date;
  };
  section: {
    id: string;
    name: string;
    classId: string;
    class: {
      id: string;
      name: string;
    };
  };
  examination: {
    id: string;
    name: string;
    status: "OPEN" | "COMPLETED";
    startDate: Date | null;
    endDate: Date | null;
  };
  subject: {
    id: string;
    name: string;
    code: string;
  };
  outcome: "PERCENTAGE" | "ABSENT" | "EXEMPT" | "NOT_ENTERED";
  percentage: number | null;
};

function isPrismaErrorCode(error: unknown, code: string) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

function getValidationMessage(error: { issues: { message: string }[] }) {
  return error.issues[0]?.message ?? "Please check the examination information.";
}

function validateUuid(value: string) {
  return z.uuid().safeParse(value).success;
}

export async function getAdminExaminationOptionsService() {
  return findAdminExaminationOptions();
}

export async function getAdminExaminationsService() {
  return findAdminExaminations();
}

export async function getAdminExaminationByIdService(examinationId: string) {
  if (!validateUuid(examinationId)) {
    return null;
  }

  return findAdminExaminationById(examinationId);
}

export async function createExaminationService(input: unknown) {
  const validation = createExaminationSchema.safeParse(input);

  if (!validation.success) {
    throw new ExaminationServiceError(
      "INVALID_INPUT",
      getValidationMessage(validation.error),
    );
  }

  try {
    const result = await createExamination(validation.data);

    switch (result.status) {
      case "SUCCESS":
        return result;
      case "ACADEMIC_YEAR_NOT_FOUND":
        throw new ExaminationServiceError(
          "ACADEMIC_YEAR_NOT_FOUND",
          "The selected academic year was not found.",
        );
      case "INVALID_SUBJECT_ASSIGNMENTS":
        throw new ExaminationServiceError(
          "INVALID_SUBJECT_ASSIGNMENTS",
          "Every selected subject must be offered to its class in the selected academic year.",
        );
    }
  } catch (error) {
    if (error instanceof ExaminationServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2002")) {
      throw new ExaminationServiceError(
        "EXAMINATION_ALREADY_EXISTS",
        "An examination with this name already exists for the selected academic year.",
      );
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new ExaminationServiceError(
        "CONCURRENT_MODIFICATION",
        "Academic configuration changed while the examination was being created. Refresh and try again.",
      );
    }

    throw error;
  }
}

export async function updateDraftExaminationService(input: unknown) {
  const validation = updateExaminationSchema.safeParse(input);

  if (!validation.success) {
    throw new ExaminationServiceError(
      "INVALID_INPUT",
      getValidationMessage(validation.error),
    );
  }

  try {
    const result = await updateDraftExamination(validation.data);

    switch (result.status) {
      case "SUCCESS":
        return result;
      case "EXAMINATION_NOT_FOUND":
        throw new ExaminationServiceError(
          "EXAMINATION_NOT_FOUND",
          "The requested examination was not found.",
        );
      case "EXAMINATION_NOT_DRAFT":
        throw new ExaminationServiceError(
          "EXAMINATION_NOT_DRAFT",
          "Only Draft examinations can be reconfigured.",
        );
      case "ACADEMIC_YEAR_NOT_FOUND":
        throw new ExaminationServiceError(
          "ACADEMIC_YEAR_NOT_FOUND",
          "The selected academic year was not found.",
        );
      case "INVALID_SUBJECT_ASSIGNMENTS":
        throw new ExaminationServiceError(
          "INVALID_SUBJECT_ASSIGNMENTS",
          "Every selected subject must be offered to its class in the selected academic year.",
        );
      case "HAS_MARKS":
        throw new ExaminationServiceError(
          "EXAMINATION_HAS_MARKS",
          "An examination with saved marks cannot be reconfigured.",
        );
    }
  } catch (error) {
    if (error instanceof ExaminationServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2002")) {
      throw new ExaminationServiceError(
        "EXAMINATION_ALREADY_EXISTS",
        "An examination with this name already exists for the selected academic year.",
      );
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new ExaminationServiceError(
        "CONCURRENT_MODIFICATION",
        "Academic configuration changed while the examination was being updated. Refresh and try again.",
      );
    }

    throw error;
  }
}

export async function changeExaminationStatusService(input: unknown) {
  const validation = examinationStatusTransitionSchema.safeParse(input);

  if (!validation.success) {
    throw new ExaminationServiceError(
      "INVALID_INPUT",
      getValidationMessage(validation.error),
    );
  }

  try {
    const result = await changeExaminationStatus(
      validation.data.examinationId,
      validation.data.targetStatus,
    );

    switch (result.status) {
      case "SUCCESS":
        return result;
      case "EXAMINATION_NOT_FOUND":
        throw new ExaminationServiceError(
          "EXAMINATION_NOT_FOUND",
          "The requested examination was not found.",
        );
      case "INVALID_STATUS_TRANSITION":
        throw new ExaminationServiceError(
          "INVALID_STATUS_TRANSITION",
          "The examination status has changed. Refresh and try again.",
        );
    }
  } catch (error) {
    if (error instanceof ExaminationServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new ExaminationServiceError(
        "CONCURRENT_MODIFICATION",
        "The examination was changed by another request. Refresh and try again.",
      );
    }

    throw error;
  }
}

export async function getTeacherOpenExaminationTargetsService(
  teacherId: string,
) {
  if (!validateUuid(teacherId)) {
    throw new ExaminationServiceError(
      "TEACHER_NOT_AUTHORIZED",
      "You are not authorized to view examination mark entry.",
    );
  }

  return findTeacherOpenExaminationTargets(teacherId);
}

export async function getTeacherExaminationMarkRosterService(
  teacherId: string,
  examinationSubjectId: string,
  sectionId: string,
) {
  if (
    !validateUuid(teacherId) ||
    !validateUuid(examinationSubjectId) ||
    !validateUuid(sectionId)
  ) {
    throw new ExaminationServiceError(
      "INVALID_INPUT",
      "The examination roster is unavailable.",
    );
  }

  const result = await findTeacherExaminationMarkRoster(
    teacherId,
    examinationSubjectId,
    sectionId,
  );

  switch (result.status) {
    case "SUCCESS":
      return {
        ...result,
        roster: result.roster.map(({ marks, ...enrollment }) => ({
          ...enrollment,
          mark: marks[0]
            ? {
                outcome: marks[0].outcome,
                percentage:
                  marks[0].percentage === null
                    ? null
                    : Number(marks[0].percentage),
              }
            : null,
        })),
      };
    case "EXAMINATION_SUBJECT_NOT_FOUND":
      throw new ExaminationServiceError(
        "EXAMINATION_SUBJECT_NOT_FOUND",
        "The requested examination subject was not found.",
      );
    case "EXAMINATION_NOT_OPEN":
      throw new ExaminationServiceError(
        "EXAMINATION_NOT_OPEN",
        "Mark entry is not open for this examination.",
      );
    case "TEACHER_NOT_AUTHORIZED":
      throw new ExaminationServiceError(
        "TEACHER_NOT_AUTHORIZED",
        "You are not authorized to enter marks for this section and subject.",
      );
  }
}

export async function saveTeacherExaminationMarksService(
  teacherId: string,
  input: unknown,
) {
  if (!validateUuid(teacherId)) {
    throw new ExaminationServiceError(
      "TEACHER_NOT_AUTHORIZED",
      "You are not authorized to enter examination marks.",
    );
  }

  const validation = saveExaminationMarksSchema.safeParse(input);

  if (!validation.success) {
    throw new ExaminationServiceError(
      "INVALID_INPUT",
      getValidationMessage(validation.error),
    );
  }

  try {
    const result = await saveTeacherExaminationMarks(
      teacherId,
      validation.data,
    );

    switch (result.status) {
      case "SUCCESS":
        return result;
      case "EXAMINATION_SUBJECT_NOT_FOUND":
        throw new ExaminationServiceError(
          "EXAMINATION_SUBJECT_NOT_FOUND",
          "The requested examination subject was not found.",
        );
      case "EXAMINATION_NOT_OPEN":
        throw new ExaminationServiceError(
          "EXAMINATION_NOT_OPEN",
          "Mark entry is not open for this examination.",
        );
      case "TEACHER_NOT_AUTHORIZED":
        throw new ExaminationServiceError(
          "TEACHER_NOT_AUTHORIZED",
          "You are not authorized to enter marks for this section and subject.",
        );
      case "INVALID_ROSTER":
        throw new ExaminationServiceError(
          "INVALID_ROSTER",
          "One or more students are not enrolled in this section for the examination year.",
        );
    }
  } catch (error) {
    if (error instanceof ExaminationServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new ExaminationServiceError(
        "CONCURRENT_MODIFICATION",
        "The examination or enrollment roster changed. Refresh and try again.",
      );
    }

    throw error;
  }
}

export async function getGuardianExaminationResultsService(
  guardianUserId: string,
  studentId: string,
) {
  if (!validateUuid(guardianUserId) || !validateUuid(studentId)) {
    throw new ExaminationServiceError(
      "INVALID_INPUT",
      "The requested examination results are unavailable.",
    );
  }

  const source = await findGuardianExaminationResults(
    guardianUserId,
    studentId,
  );

  if (!source) {
    throw new ExaminationServiceError(
      "STUDENT_NOT_FOUND",
      "The requested student was not found.",
    );
  }

  const results: GuardianExaminationResult[] = [];

  for (const enrollment of source.student.enrollments) {
    for (const examinationClass of source.examinationClasses) {
      const examination = examinationClass.examination;

      if (
        examinationClass.classId !== enrollment.section.classId ||
        examination.academicYearId !== enrollment.academicYearId
      ) {
        continue;
      }

      if (examination.status === "DRAFT") {
        continue;
      }

      for (const examinationSubject of examinationClass.subjects) {
        const mark = examinationSubject.marks.find(
          (item) => item.enrollmentId === enrollment.id,
        );

        results.push({
          enrollmentId: enrollment.id,
          academicYear: enrollment.academicYear,
          section: enrollment.section,
          examination: {
            id: examination.id,
            name: examination.name,
            status: examination.status,
            startDate: examination.startDate,
            endDate: examination.endDate,
          },
          subject: examinationSubject.subject,
          outcome: mark?.outcome ?? "NOT_ENTERED",
          percentage:
            mark?.percentage == null ? null : Number(mark.percentage),
        });
      }
    }
  }

  return {
    student: source.student,
    results,
  };
}
