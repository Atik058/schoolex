import { z } from "zod";

const uuidSchema = z.string().uuid("Invalid identifier.");

const examinationDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Enter a valid date.");

const examinationClassSchema = z.object({
  classId: uuidSchema,
  subjectIds: z
    .array(uuidSchema)
    .min(1, "Select at least one subject for each class.")
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "A subject cannot be selected more than once for a class.",
    ),
});

export const createExaminationSchema = z
  .object({
    academicYearId: uuidSchema,
    name: z.string().trim().min(1, "Enter an examination name.").max(100),
    startDate: examinationDateSchema.nullable().optional(),
    endDate: examinationDateSchema.nullable().optional(),
    classes: z.array(examinationClassSchema).min(1, "Select at least one class."),
  })
  .superRefine((value, context) => {
    const classIds = value.classes.map((item) => item.classId);

    if (new Set(classIds).size !== classIds.length) {
      context.addIssue({
        code: "custom",
        path: ["classes"],
        message: "A class cannot be selected more than once.",
      });
    }

    if (
      value.startDate &&
      value.endDate &&
      value.endDate < value.startDate
    ) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "The end date must not be before the start date.",
      });
    }
  });

export type CreateExaminationInput = z.infer<
  typeof createExaminationSchema
>;

export const updateExaminationSchema = createExaminationSchema.extend({
  examinationId: uuidSchema,
});

export type UpdateExaminationInput = z.infer<
  typeof updateExaminationSchema
>;

export const examinationStatusTransitionSchema = z.object({
  examinationId: uuidSchema,
  targetStatus: z.enum(["OPEN", "COMPLETED"]),
});

export type ExaminationStatusTransitionInput = z.infer<
  typeof examinationStatusTransitionSchema
>;

const percentageSchema = z
  .number()
  .finite()
  .min(0, "Percentage cannot be below 0.")
  .max(100, "Percentage cannot exceed 100.")
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
    "Percentage can have at most two decimal places.",
  );

const studentMarkEntrySchema = z.discriminatedUnion("outcome", [
  z.object({
    enrollmentId: uuidSchema,
    outcome: z.literal("PERCENTAGE"),
    percentage: percentageSchema,
  }),
  z.object({
    enrollmentId: uuidSchema,
    outcome: z.literal("ABSENT"),
  }),
  z.object({
    enrollmentId: uuidSchema,
    outcome: z.literal("EXEMPT"),
  }),
]);

export const saveExaminationMarksSchema = z
  .object({
    examinationSubjectId: uuidSchema,
    sectionId: uuidSchema,
    entries: z.array(studentMarkEntrySchema).min(1),
  })
  .superRefine((value, context) => {
    const enrollmentIds = value.entries.map((entry) => entry.enrollmentId);

    if (new Set(enrollmentIds).size !== enrollmentIds.length) {
      context.addIssue({
        code: "custom",
        path: ["entries"],
        message: "A student cannot be entered more than once.",
      });
    }
  });

export type SaveExaminationMarksInput = z.infer<
  typeof saveExaminationMarksSchema
>;
