
import "server-only";

import {
  createSubject,
  findSubjectByCode,
  getSubjectById,
  getSubjectSummary,
  getSubjects,
  updateSubject,
} from "../repositories/subject.repository";

import type {
  CreateSubjectInput,
  SubjectQueryInput,
  UpdateSubjectInput,
} from "../schemas/subject.schema";

import type { GetSubjectsParams } from "../repositories/subject.repository";

// -----------------------------------------------------------------------------
// Service Errors
// -----------------------------------------------------------------------------

export type SubjectServiceErrorCode =
  | "SUBJECT_NOT_FOUND"
  | "SUBJECT_ALREADY_EXISTS";

export class SubjectServiceError extends Error {
  constructor(
    public readonly code: SubjectServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "SubjectServiceError";
  }
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

// -----------------------------------------------------------------------------
// Admin: Get Subjects
// -----------------------------------------------------------------------------

export async function getAdminSubjects(params: SubjectQueryInput) {
  const query: GetSubjectsParams = {
    page: params.page,
    limit: params.limit,
    search: params.search,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  };

  return getSubjects(query);
}

// -----------------------------------------------------------------------------
// Admin: Get Subject Summary
// -----------------------------------------------------------------------------

export async function getAdminSubjectSummary() {
  return getSubjectSummary();
}

// -----------------------------------------------------------------------------
// Admin: Get Subject Details
// -----------------------------------------------------------------------------

export async function getAdminSubjectById(id: string) {
  const subject = await getSubjectById(id);

  if (!subject) {
    throw new SubjectServiceError(
      "SUBJECT_NOT_FOUND",
      "The requested subject was not found.",
    );
  }

  return subject;
}

// -----------------------------------------------------------------------------
// Admin: Create Subject
// -----------------------------------------------------------------------------

export async function createSubjectService(data: CreateSubjectInput) {
  // 1. Check whether the subject code already exists.
  const existingSubject = await findSubjectByCode(data.code);

  if (existingSubject) {
    throw new SubjectServiceError(
      "SUBJECT_ALREADY_EXISTS",
      "A subject with this code already exists.",
    );
  }

  // 2. Create the subject.
  try {
    return await createSubject({
      name: data.name,
      code: data.code,
    });
  } catch (error) {
    // Handle concurrent requests that bypass the pre-check.
    if (isUniqueConstraintError(error)) {
      throw new SubjectServiceError(
        "SUBJECT_ALREADY_EXISTS",
        "A subject with this code already exists.",
      );
    }

    throw error;
  }
}

// -----------------------------------------------------------------------------
// Admin: Update Subject
// -----------------------------------------------------------------------------

export async function updateSubjectService(
  id: string,
  data: UpdateSubjectInput,
) {
  // 1. Check whether the subject exists.
  const existingSubject = await getSubjectById(id);

  if (!existingSubject) {
    throw new SubjectServiceError(
      "SUBJECT_NOT_FOUND",
      "The subject you are trying to update does not exist.",
    );
  }

  // 2. Check for duplicate codes if the code is being changed.
  if (
    data.code !== undefined &&
    data.code !== existingSubject.code
  ) {
    const duplicateSubject = await findSubjectByCode(data.code);

    if (duplicateSubject && duplicateSubject.id !== id) {
      throw new SubjectServiceError(
        "SUBJECT_ALREADY_EXISTS",
        "A subject with this code already exists.",
      );
    }
  }

  // 3. Update the subject.
  try {
    return await updateSubject(id, {
      name: data.name,
      code: data.code,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new SubjectServiceError(
        "SUBJECT_ALREADY_EXISTS",
        "A subject with this code already exists.",
      );
    }

    throw error;
  }
}
