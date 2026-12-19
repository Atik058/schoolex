import "server-only";

import { z } from "zod";

import {
  findTeacherStudentDetails,
  findTeacherStudentEnrollments,
} from "../repositories/teacher-student.repository";
import type { TeacherStudentsQuery } from "../schemas/teacher-portal.schema";
import { getTeacherTeachingAssignmentsService } from "./teacher.service";

export async function getTeacherStudentsPageService(
  teacherId: string,
  query: TeacherStudentsQuery,
) {
  const teachingData = await getTeacherTeachingAssignmentsService(
    teacherId,
    query.academicYearId,
  );
  const requestedYearUnavailable =
    Boolean(query.academicYearId) &&
    !teachingData.academicYears.some(
      (year) => year.id === query.academicYearId,
    );
  const selectedAcademicYear = requestedYearUnavailable
    ? null
    : teachingData.selectedAcademicYear;

  const sectionsById = new Map(
    teachingData.assignments.map((assignment) => [
      assignment.section.id,
      {
        id: assignment.section.id,
        name: assignment.section.name,
        classId: assignment.section.class.id,
        className: assignment.section.class.name,
        classSortOrder: assignment.section.class.sortOrder,
      },
    ]),
  );
  const sections = [...sectionsById.values()].sort(
    (left, right) =>
      left.classSortOrder - right.classSortOrder ||
      left.name.localeCompare(right.name) ||
      left.id.localeCompare(right.id),
  );
  const classesById = new Map(
    sections.map((section) => [
      section.classId,
      {
        id: section.classId,
        name: section.className,
        sortOrder: section.classSortOrder,
      },
    ]),
  );
  const classes = [...classesById.values()].sort(
    (left, right) =>
      left.sortOrder - right.sortOrder || left.id.localeCompare(right.id),
  );

  let selectedClassId = "";
  let selectedSectionId = "";
  let filterMessage: string | null = null;

  if (query.classId) {
    if (classes.some((classOption) => classOption.id === query.classId)) {
      selectedClassId = query.classId;
    } else {
      filterMessage =
        "That class is not assigned to you for the selected academic year.";
    }
  }

  if (query.sectionId) {
    const section = sections.find(
      (sectionOption) => sectionOption.id === query.sectionId,
    );

    if (
      section &&
      (!selectedClassId || section.classId === selectedClassId) &&
      !filterMessage
    ) {
      selectedSectionId = section.id;
    } else {
      filterMessage =
        "That section is not assigned to you for the selected academic year.";
    }
  }

  const students =
    selectedAcademicYear &&
    teachingData.assignments.length > 0 &&
    !filterMessage
      ? await findTeacherStudentEnrollments({
          teacherId,
          academicYearId: selectedAcademicYear.id,
          ...(selectedClassId ? { classId: selectedClassId } : {}),
          ...(selectedSectionId ? { sectionId: selectedSectionId } : {}),
        })
      : [];

  const messages = [
    teachingData.message,
    requestedYearUnavailable
      ? "That academic year is not available for your teaching assignments."
      : null,
    filterMessage,
  ].filter((message): message is string => Boolean(message));

  return {
    academicYears: teachingData.academicYears,
    selectedAcademicYear,
    classes,
    sections,
    selectedClassId,
    selectedSectionId,
    students,
    message: messages.join(" "),
  };
}

export async function getTeacherStudentDetailsService(
  teacherId: string,
  studentId: string,
  requestedAcademicYearId?: string,
) {
  if (
    !z.uuid().safeParse(teacherId).success ||
    !z.uuid().safeParse(studentId).success
  ) {
    return {
      selectedAcademicYear: null,
      student: null,
      message: "",
    };
  }

  const teachingData = await getTeacherTeachingAssignmentsService(
    teacherId,
    requestedAcademicYearId,
  );
  const requestedYearUnavailable =
    Boolean(requestedAcademicYearId) &&
    !teachingData.academicYears.some(
      (year) => year.id === requestedAcademicYearId,
    );
  const selectedAcademicYear = requestedYearUnavailable
    ? null
    : teachingData.selectedAcademicYear;
  const student =
    selectedAcademicYear && !requestedYearUnavailable
      ? await findTeacherStudentDetails({
          teacherId,
          studentId,
          academicYearId: selectedAcademicYear.id,
        })
      : null;

  return {
    selectedAcademicYear,
    student,
    message: requestedYearUnavailable
      ? "That academic year is not available for your teaching assignments."
      : teachingData.message,
  };
}
