import { z } from "zod";

export const attendanceDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid school date.")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));

    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, "Enter a valid school date.");

export const submitSectionAttendanceSchema = z.object({
  academicYearId: z.uuid("Invalid academic year."),
  sectionId: z.uuid("Invalid section."),
  attendanceDate: attendanceDateSchema,
  entries: z
    .array(
      z.object({
        enrollmentId: z.uuid("Invalid enrollment."),
        status: z.enum(["PRESENT", "ABSENT"]),
      }),
    )
    .min(1, "The attendance roster is unavailable."),
});

export type SubmitSectionAttendanceInput = z.infer<
  typeof submitSectionAttendanceSchema
>;

export const teacherAttendanceQuerySchema = z.object({
  academicYearId: z.uuid().optional(),
  date: attendanceDateSchema.optional(),
});

export const adminAttendanceQuerySchema = z.object({
  view: z.enum(["dashboard", "records", "monitor", "reports"]).default("dashboard"),
  reportType: z.enum(["student", "section", "daily", "monthly", "absence"]).default("student"),
  academicYearId: z.uuid().optional(),
  date: attendanceDateSchema.optional(),
  startDate: attendanceDateSchema.optional(),
  endDate: attendanceDateSchema.optional(),
  classId: z.uuid().optional(),
  sectionId: z.uuid().optional(),
  studentId: z.uuid().optional(),
  status: z.enum(["PRESENT", "ABSENT"]).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(25),
});

export type AdminAttendanceQueryInput = z.infer<
  typeof adminAttendanceQuerySchema
>;

export const guardianAttendanceQuerySchema = z.object({
  academicYearId: z.uuid().optional(),
  startDate: attendanceDateSchema.optional(),
  endDate: attendanceDateSchema.optional(),
});
