
import { z } from "zod";

// -----------------------------------------------------
// CREATE SUBJECT
// -----------------------------------------------------

export const createSubjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Subject name is required.")
    .max(100, "Subject name cannot exceed 100 characters."),

  code: z
    .string()
    .trim()
    .min(1, "Subject code is required.")
    .max(30, "Subject code cannot exceed 30 characters.")
    .transform((value) => value.toUpperCase()),
});

// -----------------------------------------------------
// UPDATE SUBJECT
// -----------------------------------------------------

export const updateSubjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Subject name is required.")
      .max(100, "Subject name cannot exceed 100 characters.")
      .optional(),

    code: z
      .string()
      .trim()
      .min(1, "Subject code is required.")
      .max(30, "Subject code cannot exceed 30 characters.")
      .transform((value) => value.toUpperCase())
      .optional(),
  })
  .refine(
    (data) => data.name !== undefined || data.code !== undefined,
    {
      message: "At least one field must be provided for an update.",
    },
  );

// -----------------------------------------------------
// SUBJECT QUERY
// -----------------------------------------------------

export const subjectQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().positive().max(100).default(10),

  search: z.string().trim().optional(),

  sortBy: z
    .enum(["name", "code", "createdAt"])
    .default("name"),

  sortOrder: z
    .enum(["asc", "desc"])
    .default("asc"),
});

// -----------------------------------------------------
// TYPES
// -----------------------------------------------------

export type CreateSubjectInput = z.infer<
  typeof createSubjectSchema
>;

export type UpdateSubjectInput = z.infer<
  typeof updateSubjectSchema
>;

export type SubjectQueryInput = z.infer<
  typeof subjectQuerySchema
>;
