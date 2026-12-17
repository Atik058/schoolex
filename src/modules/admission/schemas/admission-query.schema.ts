import { z } from "zod";

export const admissionStatusSchema = z.enum([
  "PENDING_REVIEW",
  "APPROVED_AWAITING_PAYMENT",
  "PAYMENT_COMPLETED",
  "REJECTED",
]);

export const admissionQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),

  limit: z.coerce.number().int().positive().max(100).default(10),

  search: z.string().trim().max(100).optional(),

  status: admissionStatusSchema.optional(),

  classId: z.uuid().optional(),

  sortBy: z
    .enum(["submittedAt", "studentFirstName"])
    .default("submittedAt"),

  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type AdmissionQueryInput = z.infer<
  typeof admissionQuerySchema
>;