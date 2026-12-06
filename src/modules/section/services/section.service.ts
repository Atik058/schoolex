
import "server-only";

import {
  createSection,
  findSectionByClassAndName,
  getSectionById,
  getSectionSummary,
  getSections,
  updateSection,
} from "../repositories/section.repository";


import type {
  CreateSectionInput,
  SectionQueryInput,
  UpdateSectionInput,
} from "../schemas/section.schema";

import type { GetSectionsParams } from "../repositories/section.repository";
import { findClassById } from "../../classes/repositories/section.repository";

// -----------------------------------------------------------------------------
// Service Errors
// -----------------------------------------------------------------------------

export type SectionServiceErrorCode =
  | "CLASS_NOT_FOUND"
  | "SECTION_NOT_FOUND"
  | "SECTION_ALREADY_EXISTS"
  | "INVALID_SECTION_DATA";

export class SectionServiceError extends Error {
  constructor(
    public readonly code: SectionServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "SectionServiceError";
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
// Admin: Get Sections
// -----------------------------------------------------------------------------

export async function getAdminSections(params: SectionQueryInput) {
  const query: GetSectionsParams = {
    page: params.page,
    limit: params.limit,
    search: params.search,
    classId: params.classId,
    sortOrder: params.sortOrder,
  };

  return getSections(query);
}

// -----------------------------------------------------------------------------
// Admin: Get Section Summary
// -----------------------------------------------------------------------------

export async function getAdminSectionSummary() {
  return getSectionSummary();
}

// -----------------------------------------------------------------------------
// Admin: Get Section Details
// -----------------------------------------------------------------------------

export async function getAdminSectionById(id: string) {
  const section = await getSectionById(id);

  if (!section) {
    throw new SectionServiceError(
      "SECTION_NOT_FOUND",
      "The requested section was not found.",
    );
  }

  return section;
}

// -----------------------------------------------------------------------------
// Admin: Create Section
// -----------------------------------------------------------------------------

export async function createSectionService(data: CreateSectionInput) {
  // 1. Check whether the parent class exists.
  const existingClass = await findClassById(data.classId);

  if (!existingClass) {
    throw new SectionServiceError(
      "CLASS_NOT_FOUND",
      "The selected class does not exist.",
    );
  }

  // 2. Check for an existing section with the same name in this class.
  const existingSection = await findSectionByClassAndName(
    data.classId,
    data.name,
  );

  if (existingSection) {
    throw new SectionServiceError(
      "SECTION_ALREADY_EXISTS",
      "A section with this name already exists in the selected class.",
    );
  }

  // 3. Create the section.
  try {
    return await createSection({
      name: data.name,
      classId: data.classId,
      capacity: data.capacity,
    });
  } catch (error) {
    // Handle concurrent requests that bypass the pre-check.
    if (isUniqueConstraintError(error)) {
      throw new SectionServiceError(
        "SECTION_ALREADY_EXISTS",
        "A section with this name already exists in the selected class.",
      );
    }

    throw error;
  }
}

// -----------------------------------------------------------------------------
// Admin: Update Section
// -----------------------------------------------------------------------------

export async function updateSectionService(
  id: string,
  data: UpdateSectionInput,
) {
  // 1. Check whether the section exists.
  const existingSection = await getSectionById(id);

  if (!existingSection) {
    throw new SectionServiceError(
      "SECTION_NOT_FOUND",
      "The section you are trying to update does not exist.",
    );
  }

  // 2. Check for duplicate names if the name is being changed.
  if (
    data.name !== undefined &&
    data.name !== existingSection.name
  ) {
    const duplicateSection = await findSectionByClassAndName(
      existingSection.classId,
      data.name,
    );

    if (duplicateSection && duplicateSection.id !== id) {
      throw new SectionServiceError(
        "SECTION_ALREADY_EXISTS",
        "A section with this name already exists in this class.",
      );
    }
  }

  // 3. Update the section.
  try {
    return await updateSection(id, {
      name: data.name,
      capacity: data.capacity,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new SectionServiceError(
        "SECTION_ALREADY_EXISTS",
        "A section with this name already exists in this class.",
      );
    }

    throw error;
  }
}
