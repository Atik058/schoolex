import { z } from "zod";

export const teacherAssignmentsQuerySchema = z.object({
  academicYearId: z.uuid().optional(),
});

export const teacherStudentsQuerySchema = z.object({
  academicYearId: z.uuid().optional(),
  classId: z.uuid().optional(),
  sectionId: z.uuid().optional(),
});

export type TeacherStudentsQuery = z.infer<typeof teacherStudentsQuerySchema>;
