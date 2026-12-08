import { z } from "zod";

export const classQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().optional(),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type ClassQueryInput = z.infer<typeof classQuerySchema>;