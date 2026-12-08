import { z } from "zod";

export const createClassSubjectSchema = z.object({
  classId: z.string().uuid("Invalid class."),
  subjectIds: z
    .array(z.string().uuid("Invalid subject."))
    .min(1, "Select at least one subject.")
    .max(100, "You cannot assign more than 100 subjects at once.")
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "Duplicate subjects are not allowed.",
    ),
});

export type CreateClassSubjectInput = z.infer<
  typeof createClassSubjectSchema
>;

export const deleteClassSubjectSchema = z.object({
  classId: z.string().uuid("Invalid class."),
  classSubjectId: z.string().uuid("Invalid subject assignment."),
});