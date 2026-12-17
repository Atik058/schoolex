
import { z } from "zod";

// -----------------------------------------------------------------------------
// File Categories
// -----------------------------------------------------------------------------

export const admissionFileCategorySchema = z.enum([
  "STUDENT_PHOTO",
  "SUPPORTING_DOCUMENT",
]);

export type AdmissionFileCategory = z.infer<
  typeof admissionFileCategorySchema
>;

// -----------------------------------------------------------------------------
// File Rules
// -----------------------------------------------------------------------------

export const ADMISSION_FILE_RULES = {
  STUDENT_PHOTO: {
    maxSize: 5 * 1024 * 1024, // 5 MB
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  SUPPORTING_DOCUMENT: {
    maxSize: 10 * 1024 * 1024, // 10 MB
    allowedMimeTypes: [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ],
  },
} as const;

// -----------------------------------------------------------------------------
// Application ID
// -----------------------------------------------------------------------------

export const admissionApplicationIdSchema = z.uuid();

// -----------------------------------------------------------------------------
// Inferred Types
// -----------------------------------------------------------------------------

export type AdmissionApplicationId = z.infer<
  typeof admissionApplicationIdSchema
>;


// -----------------------------------------------------------------------------
// Upload Request Validation
// -----------------------------------------------------------------------------

export const admissionUploadFileSchema = z.object({
  category: admissionFileCategorySchema,

  originalName: z
    .string()
    .trim()
    .min(1, "Filename is required.")
    .max(255, "Filename cannot exceed 255 characters."),

  mimeType: z.enum([
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ]),

  sizeBytes: z
    .number()
    .int("File size must be a whole number.")
    .positive("File cannot be empty."),
}).superRefine((file, ctx) => {
  const rules = ADMISSION_FILE_RULES[file.category];

  if (file.sizeBytes > rules.maxSize) {
    ctx.addIssue({
      code: "custom",
      message: `File size cannot exceed ${rules.maxSize / (1024 * 1024)} MB.`,
      path: ["sizeBytes"],
    });
  }

  if (
    !(rules.allowedMimeTypes as readonly string[]).includes(file.mimeType)
  ) {
    ctx.addIssue({
      code: "custom",
      message: "This file format is not allowed for the selected category.",
      path: ["mimeType"],
    });
  }
});

export const admissionUploadRequestSchema = z.object({
  files: z
    .array(admissionUploadFileSchema)
    .min(2, "A student photo and at least one supporting document are required.")
    .max(10, "You cannot upload more than 10 files."),
}).superRefine((data, ctx) => {
  const photoCount = data.files.filter(
    (file) => file.category === "STUDENT_PHOTO",
  ).length;

  const supportingDocumentCount = data.files.filter(
    (file) => file.category === "SUPPORTING_DOCUMENT",
  ).length;

  if (photoCount !== 1) {
    ctx.addIssue({
      code: "custom",
      message: "Exactly one student photo is required.",
      path: ["files"],
    });
  }

  if (supportingDocumentCount < 1) {
    ctx.addIssue({
      code: "custom",
      message: "At least one supporting document is required.",
      path: ["files"],
    });
  }
});

// -----------------------------------------------------------------------------
// Inferred Upload Types
// -----------------------------------------------------------------------------

export type AdmissionUploadFileInput = z.infer<
  typeof admissionUploadFileSchema
>;

export type AdmissionUploadRequestInput = z.infer<
  typeof admissionUploadRequestSchema
>;
