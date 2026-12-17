
import "server-only";

import { randomUUID } from "node:crypto";


import {
  ADMISSION_FILE_RULES,
  admissionApplicationIdSchema,
  admissionFileCategorySchema,
  type AdmissionFileCategory,
} from "../schemas/admission-file.schema";
import { uploadAdmissionFile } from "@/src/lib/supabase/storage";
import { detectFileType } from "../utils/file-signature";

// -----------------------------------------------------------------------------
// Service Errors
// -----------------------------------------------------------------------------

export type AdmissionFileServiceErrorCode =
  | "INVALID_APPLICATION_ID"
  | "INVALID_FILE"
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_FILE_TYPE"
  | "FILE_CONTENT_MISMATCH";

export class AdmissionFileServiceError extends Error {
  constructor(
    public readonly code: AdmissionFileServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AdmissionFileServiceError";
  }
}

// -----------------------------------------------------------------------------
// Validate and Upload Admission File
// -----------------------------------------------------------------------------

export async function uploadAdmissionFileService(
  applicationId: string,
  category: AdmissionFileCategory,
  file: File,
) {
  // 1. Validate input values.
  const applicationIdResult =
    admissionApplicationIdSchema.safeParse(applicationId);

  if (!applicationIdResult.success) {
    throw new AdmissionFileServiceError(
      "INVALID_APPLICATION_ID",
      "Invalid admission application ID.",
    );
  }

  const categoryResult = admissionFileCategorySchema.safeParse(category);

  if (!categoryResult.success) {
    throw new AdmissionFileServiceError(
      "INVALID_FILE",
      "Invalid admission file category.",
    );
  }

  // 2. Validate the file object.
  if (!(file instanceof File) || file.size <= 0) {
    throw new AdmissionFileServiceError(
      "INVALID_FILE",
      "Please select a valid, non-empty file.",
    );
  }

  if (!file.name || file.name.length > 255) {
    throw new AdmissionFileServiceError(
      "INVALID_FILE",
      "The filename must not exceed 255 characters.",
    );
  }

  // 3. Check the category-specific size limit.
  const rules = ADMISSION_FILE_RULES[categoryResult.data];

  if (file.size > rules.maxSize) {
    const maxSizeMB = rules.maxSize / (1024 * 1024);

    throw new AdmissionFileServiceError(
      "FILE_TOO_LARGE",
      `File size cannot exceed ${maxSizeMB} MB.`,
    );
  }

  // 4. Inspect actual file content.
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const detectedType = detectFileType(bytes);

  if (!detectedType) {
    throw new AdmissionFileServiceError(
      "UNSUPPORTED_FILE_TYPE",
      "Unsupported or invalid file format.",
    );
  }

  // 5. Check whether the detected format is allowed for this category.
  if (
    !(
      rules.allowedMimeTypes as readonly string[]
    ).includes(detectedType.mimeType)
  ) {
    throw new AdmissionFileServiceError(
      "UNSUPPORTED_FILE_TYPE",
      "This file format is not allowed for the selected category.",
    );
  }

  // 6. Reject a mismatch between the browser-provided MIME type
  // and the actual file content.
  if (file.type && file.type !== detectedType.mimeType) {
    throw new AdmissionFileServiceError(
      "FILE_CONTENT_MISMATCH",
      "The file content does not match its declared file type.",
    );
  }

  // 7. Generate a safe, unpredictable storage path.
  const storagePath =
    `admissions/${applicationIdResult.data}/` +
    `${randomUUID()}.${detectedType.extension}`;

  // 8. Upload to the private Supabase bucket.
  const uploadedFile = await uploadAdmissionFile(
    storagePath,
    file,
    detectedType.mimeType,
  );

  // 9. Return metadata for the admission workflow to persist.
  return {
    storagePath: uploadedFile.path,
    originalName: file.name,
    mimeType: detectedType.mimeType,
    sizeBytes: file.size,
    category: categoryResult.data,
  };
}
