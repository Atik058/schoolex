import { z } from "zod";

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable();

const nullableAddress = z.string().trim().nullable();

export const studentQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(10),
    search: z.string().trim().optional(),
    academicYearId: z.uuid().optional(),
    classId: z.uuid().optional(),
    sectionId: z.uuid().optional(),
    sortBy: z.enum(["name", "admissionNo", "admissionDate"]).default("name"),
    sortOrder: z.enum(["asc", "desc"]).default("asc"),
  })
  .refine((value) => !value.sectionId || Boolean(value.classId), {
    path: ["sectionId"],
    message: "Select a class before filtering by section.",
  })
  .refine(
    (value) =>
      (!value.classId && !value.sectionId) || Boolean(value.academicYearId),
    {
      path: ["academicYearId"],
      message: "Select an academic year before filtering by class or section.",
    },
  );

export const updateStudentSchema = z.object({
  id: z.uuid(),
  firstName: z.string().trim().min(1).max(100),
  lastName: nullableText(100),
  dateOfBirth: z
    .iso
    .date()
    .nullable()
    .transform((value) =>
      value ? new Date(`${value}T00:00:00.000Z`) : null,
    ),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).nullable(),
  phone: nullableText(20),
  presentAddress: z.string().trim().min(1),
  permanentAddress: nullableAddress,
});

export const guardianSearchSchema = z.object({
  studentId: z.uuid(),
  search: z.string().trim().min(2).max(100),
});

export const studentGuardianSchema = z.object({
  studentId: z.uuid(),
  guardianId: z.uuid(),
  relationship: nullableText(50),
  isPrimary: z.boolean(),
  isEmergencyContact: z.boolean(),
});

export type StudentQueryInput = z.infer<typeof studentQuerySchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;
export type GuardianSearchInput = z.infer<typeof guardianSearchSchema>;
export type StudentGuardianInput = z.infer<typeof studentGuardianSchema>;
