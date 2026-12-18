import { z } from "zod";

export const initialEnrollmentSchema = z.object({
  applicationId: z.uuid("Invalid admission application."),
  academicYearId: z.uuid("Please select an academic year."),
  classId: z.uuid("Please select a class."),
  sectionId: z.uuid("Please select a section."),
});

export type InitialEnrollmentInput = z.infer<
  typeof initialEnrollmentSchema
>;
