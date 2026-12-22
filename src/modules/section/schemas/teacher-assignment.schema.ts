import { z } from "zod";

export const assignSectionTeacherSchema = z.object({
  sectionId: z.uuid("Invalid section."),
  classSubjectId: z.uuid("Invalid subject assignment."),
  teacherId: z.uuid("Select a valid teacher."),
});

export type AssignSectionTeacherInput = z.infer<
  typeof assignSectionTeacherSchema
>;
