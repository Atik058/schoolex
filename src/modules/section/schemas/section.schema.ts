
import { z } from "zod";

// -----------------------------------------------------------------------------
// Create Section
// -----------------------------------------------------------------------------

export const createSectionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Section name is required.")
    .max(50, "Section name cannot exceed 50 characters."),

  classId: z.uuid("Please select a valid class."),

  capacity: z
    .number()
    .int("Capacity must be a whole number.")
    .positive("Capacity must be greater than zero.")
    .nullable()
    .optional(),
});

// -----------------------------------------------------------------------------
// Update Section
// -----------------------------------------------------------------------------

export const updateSectionSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Section name is required.")
      .max(50, "Section name cannot exceed 50 characters.")
      .optional(),

    capacity: z
      .number()
      .int("Capacity must be a whole number.")
      .positive("Capacity must be greater than zero.")
      .nullable()
      .optional(),
  })
  .refine(
    (data) => data.name !== undefined || data.capacity !== undefined,
    {
      message: "At least one field must be provided for an update.",
    },
  );

// -----------------------------------------------------------------------------
// Section Query
// -----------------------------------------------------------------------------

export const sectionQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().positive().max(100).default(10),

  search: z.string().trim().optional(),

  classId: z.uuid().optional(),

  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

// -----------------------------------------------------------------------------
// Inferred Types
// -----------------------------------------------------------------------------

export type CreateSectionInput = z.infer<typeof createSectionSchema>;

export type UpdateSectionInput = z.infer<typeof updateSectionSchema>;

export type SectionQueryInput = z.infer<typeof sectionQuerySchema>;
