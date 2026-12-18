import { z } from "zod";

export const initialEnrollmentSectionQuerySchema = z.object({
  academicYearId: z.uuid(),
  classId: z.uuid(),
});

export type InitialEnrollmentSectionQuery = z.infer<
  typeof initialEnrollmentSectionQuerySchema
>;
