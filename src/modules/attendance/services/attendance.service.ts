import "server-only";

import { z } from "zod";

import {
  findGuardianIdByUserId,
  findGuardianAttendanceChildren,
  findGuardianAttendanceHistory,
  findAdminAttendanceOptions,
  findAdminAttendanceDashboard,
  findAdminAttendanceRecords,
  findAdminAttendanceReportRecords,
  findAdminAttendanceSubmissionMonitoring,
  findAdminAttendanceSubmissionById,
  findSectionAttendanceSubmission,
  findTeacherAttendanceAssignments,
  findTeacherSectionSubmissions,
  findAttendanceSectionRoster,
  submitSectionAttendance,
} from "../repositories/attendance.repository";
import type { SubmitSectionAttendanceInput } from "../schemas/attendance.schema";
import { attendanceDateSchema } from "../schemas/attendance.schema";
import { getTeacherTeachingAssignmentsService } from "../../teachers/services/teacher.service";

export type AttendanceServiceErrorCode =
  | "TEACHER_NOT_AUTHORIZED"
  | "ACADEMIC_YEAR_NOT_FOUND"
  | "SECTION_NOT_FOUND"
  | "ROSTER_UNAVAILABLE"
  | "ROSTER_CHANGED"
  | "ALREADY_SUBMITTED"
  | "DUPLICATE_ENTRY"
  | "CONCURRENT_MODIFICATION"
  | "INVALID_DATE_RANGE";

export class AttendanceServiceError extends Error {
  constructor(
    public readonly code: AttendanceServiceErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AttendanceServiceError";
  }
}

function isPrismaErrorCode(error: unknown, code: string) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

export function calculateAttendancePercentage(
  presentDays: number,
  recordedDays: number,
) {
  if (!Number.isSafeInteger(presentDays) ||
      !Number.isSafeInteger(recordedDays) ||
      presentDays < 0 ||
      recordedDays < 0 ||
      presentDays > recordedDays ||
      recordedDays === 0) {
    return null;
  }

  return Number(((presentDays / recordedDays) * 100).toFixed(2));
}

export async function getAttendanceSectionRosterService(
  teacherId: string,
  academicYearId: string,
  sectionId: string,
) {
  if (
    !z.uuid().safeParse(teacherId).success ||
    !z.uuid().safeParse(academicYearId).success ||
    !z.uuid().safeParse(sectionId).success
  ) {
    throw new AttendanceServiceError(
      "ROSTER_UNAVAILABLE",
      "The attendance roster is unavailable.",
    );
  }

  const roster = await findAttendanceSectionRoster(
    academicYearId,
    sectionId,
    teacherId,
  );

  if (roster.length === 0) {
    throw new AttendanceServiceError(
      "ROSTER_UNAVAILABLE",
      "No eligible students or teacher assignment were found.",
    );
  }

  return roster;
}

export async function submitSectionAttendanceService(
  teacherId: string,
  input: SubmitSectionAttendanceInput,
) {
  if (!z.uuid().safeParse(teacherId).success) {
    throw new AttendanceServiceError(
      "TEACHER_NOT_AUTHORIZED",
      "You are not authorized to submit attendance.",
    );
  }

  const entryIds = input.entries.map((entry) => entry.enrollmentId);
  if (new Set(entryIds).size !== entryIds.length) {
    throw new AttendanceServiceError(
      "DUPLICATE_ENTRY",
      "The attendance roster contains a duplicate student.",
    );
  }

  try {
    const result = await submitSectionAttendance(teacherId, input);

    switch (result.status) {
      case "SUCCESS":
        return result;
      case "TEACHER_NOT_AUTHORIZED":
        throw new AttendanceServiceError(
          "TEACHER_NOT_AUTHORIZED",
          "You are not authorized to submit attendance for this section.",
        );
      case "ACADEMIC_YEAR_NOT_FOUND":
        throw new AttendanceServiceError(
          "ACADEMIC_YEAR_NOT_FOUND",
          "The selected academic year was not found.",
        );
      case "SECTION_NOT_FOUND":
        throw new AttendanceServiceError(
          "SECTION_NOT_FOUND",
          "The selected section was not found.",
        );
      case "ROSTER_CHANGED":
        throw new AttendanceServiceError(
          "ROSTER_CHANGED",
          "The enrollment roster changed. Reload and try again.",
        );
      case "ALREADY_SUBMITTED":
        throw new AttendanceServiceError(
          "ALREADY_SUBMITTED",
          "Attendance for this section and date has already been submitted.",
        );
    }
  } catch (error) {
    if (error instanceof AttendanceServiceError) {
      throw error;
    }

    if (isPrismaErrorCode(error, "P2002")) {
      throw new AttendanceServiceError(
        "ALREADY_SUBMITTED",
        "Attendance for this section and date has already been submitted.",
      );
    }

    if (isPrismaErrorCode(error, "P2034")) {
      throw new AttendanceServiceError(
        "CONCURRENT_MODIFICATION",
        "Attendance changed while it was being submitted. Reload and try again.",
      );
    }

    throw error;
  }
}

export function getLocalSchoolDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

export async function getTeacherAttendancePageService(
  teacherId: string,
  requestedAcademicYearId?: string,
  requestedDate?: string,
) {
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
  const date =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
      ? requestedDate
      : getLocalSchoolDate();

  const sections = selectedAcademicYear
    ? await findTeacherAttendanceAssignments(
        teacherId,
        selectedAcademicYear.id,
      )
    : [];

  const attendanceDate = new Date(`${date}T00:00:00.000Z`);
  const submissionEntries = await Promise.all(
    sections.map(async (section) => ({
      section,
      submission: selectedAcademicYear
        ? await findSectionAttendanceSubmission(
            selectedAcademicYear.id,
            section.id,
            attendanceDate,
          )
        : null,
    })),
  );

  const sectionIds = sections.map((section) => section.id);
  const history =
    selectedAcademicYear && sectionIds.length > 0
      ? await findTeacherSectionSubmissions(
          teacherId,
          selectedAcademicYear.id,
          sectionIds,
        )
      : [];

  const studentAttendance = new Map<
    string,
    {
      studentId: string;
      admissionNo: string;
      name: string;
      present: number;
      absent: number;
    }
  >();
  const monthlyAttendance = new Map<
    string,
    { month: string; present: number; absent: number }
  >();

  for (const submission of history) {
    const month = submission.attendanceDate.toISOString().slice(0, 7);
    const monthly = monthlyAttendance.get(month) ?? {
      month,
      present: 0,
      absent: 0,
    };

    for (const entry of submission.attendance) {
      const student = entry.enrollment.student;
      const name = [student.firstName, student.lastName]
        .filter(Boolean)
        .join(" ");
      const summary = studentAttendance.get(student.id) ?? {
        studentId: student.id,
        admissionNo: student.admissionNo,
        name,
        present: 0,
        absent: 0,
      };

      if (entry.status === "PRESENT") {
        summary.present += 1;
        monthly.present += 1;
      } else {
        summary.absent += 1;
        monthly.absent += 1;
      }

      studentAttendance.set(student.id, summary);
    }

    monthlyAttendance.set(month, monthly);
  }

  const studentOverview = [...studentAttendance.values()]
    .map((student) => ({
      ...student,
      recordedDays: student.present + student.absent,
      percentage: calculateAttendancePercentage(
        student.present,
        student.present + student.absent,
      ),
    }))
    .sort(
      (left, right) =>
        right.absent - left.absent ||
        left.name.localeCompare(right.name) ||
        left.studentId.localeCompare(right.studentId),
    );
  const monthlyOverview = [...monthlyAttendance.values()].sort((left, right) =>
    right.month.localeCompare(left.month),
  );

  const messages = [
    teachingData.message,
    requestedYearUnavailable
      ? "That academic year is not available for your teaching assignments."
      : null,
  ].filter((message): message is string => Boolean(message));

  return {
    academicYears: teachingData.academicYears,
    selectedAcademicYear,
    date,
    sections: submissionEntries,
    history,
    studentOverview,
    monthlyOverview,
    message: messages.join(" "),
  };
}

export async function getTeacherAttendanceMarkingPageService(
  teacherId: string,
  academicYearId: string,
  sectionId: string,
  requestedDate: string,
) {
  if (
    !z.uuid().safeParse(teacherId).success ||
    !z.uuid().safeParse(academicYearId).success ||
    !z.uuid().safeParse(sectionId).success
  ) {
    throw new AttendanceServiceError(
      "ROSTER_UNAVAILABLE",
      "The attendance roster is unavailable.",
    );
  }

  const date = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
    ? requestedDate
    : getLocalSchoolDate();
  const attendanceDate = new Date(`${date}T00:00:00.000Z`);

  const [roster, submission] = await Promise.all([
    getAttendanceSectionRosterService(
      teacherId,
      academicYearId,
      sectionId,
    ),
    findSectionAttendanceSubmission(
      academicYearId,
      sectionId,
      attendanceDate,
    ),
  ]);

  if (submission) {
    return {
      date,
      roster,
      submission,
    };
  }

  return {
    date,
    roster,
    submission: null,
  };
}

export async function getAdminAttendancePageService(
  query: {
    view: "dashboard" | "records" | "monitor" | "reports";
    reportType: "student" | "section" | "daily" | "monthly" | "absence";
    academicYearId?: string;
    date?: string;
    startDate?: string;
    endDate?: string;
    classId?: string;
    sectionId?: string;
    studentId?: string;
    status?: "PRESENT" | "ABSENT";
    page: number;
    limit: number;
  },
) {
  const options = await findAdminAttendanceOptions();
  const activeYear =
    options.academicYears.find((year) => year.isActive) ?? null;
  const selectedAcademicYear =
    query.academicYearId &&
    options.academicYears.some(
      (year) => year.id === query.academicYearId,
    )
      ? options.academicYears.find(
          (year) => year.id === query.academicYearId,
        ) ?? null
      : activeYear;
  const date = query.date ?? getLocalSchoolDate();
  const attendanceDate = new Date(`${date}T00:00:00.000Z`);

  if (!selectedAcademicYear) {
    return {
      options,
      selectedAcademicYear: null,
      date,
      dashboard: null,
      records: null,
      monitoring: null,
      reports: null,
      message:
        "There is no active academic year or attendance context configured.",
    };
  }

  const dashboard =
    query.view === "dashboard"
      ? await findAdminAttendanceDashboard(
          selectedAcademicYear.id,
          attendanceDate,
        )
      : null;
  const monitoring =
    query.view === "monitor"
      ? await findAdminAttendanceSubmissionMonitoring(
          selectedAcademicYear.id,
          attendanceDate,
        )
      : null;

  const startDateString =
    query.startDate ?? query.date ?? date;
  const endDateString = query.endDate ?? query.date ?? date;
  const startDate = new Date(`${startDateString}T00:00:00.000Z`);
  const endDate = new Date(`${endDateString}T00:00:00.000Z`);

  if (startDate > endDate) {
    throw new AttendanceServiceError(
      "INVALID_DATE_RANGE",
      "The start date cannot be after the end date.",
    );
  }

  const records =
    query.view === "records"
      ? await findAdminAttendanceRecords({
          academicYearId: selectedAcademicYear.id,
          startDate,
          endDate,
          classId: query.classId,
          sectionId: query.sectionId,
          studentId: query.studentId,
          status: query.status,
          page: query.page,
          limit: query.limit,
        })
      : null;

  const reportRecords =
    query.view === "reports"
      ? await findAdminAttendanceReportRecords({
          academicYearId: selectedAcademicYear.id,
          startDate,
          endDate,
          classId: query.classId,
          sectionId: query.sectionId,
          studentId: query.studentId,
        })
      : [];

  const studentMap = new Map<
    string,
    {
      studentId: string;
      admissionNo: string;
      name: string;
      present: number;
      absent: number;
      dates: Array<{ date: string; status: "PRESENT" | "ABSENT" }>;
    }
  >();
  const sectionMap = new Map<
    string,
    {
      sectionId: string;
      sectionName: string;
      className: string;
      present: number;
      absent: number;
      byDate: Map<string, { present: number; absent: number }>;
    }
  >();
  const dailyMap = new Map<
    string,
    { date: string; present: number; absent: number }
  >();
  const monthlyMap = new Map<
    string,
    { month: string; present: number; absent: number }
  >();

  for (const record of reportRecords) {
    const student = record.enrollment.student;
    const name = [student.firstName, student.lastName]
      .filter(Boolean)
      .join(" ");
    const date = record.attendanceDate.toISOString().slice(0, 10);
    const month = date.slice(0, 7);

    const studentSummary = studentMap.get(student.id) ?? {
      studentId: student.id,
      admissionNo: student.admissionNo,
      name,
      present: 0,
      absent: 0,
      dates: [],
    };
    studentSummary.dates.push({ date, status: record.status });
    if (record.status === "PRESENT") {
      studentSummary.present += 1;
    } else {
      studentSummary.absent += 1;
    }
    studentMap.set(student.id, studentSummary);

    const section = record.enrollment.section;
    const sectionSummary = sectionMap.get(section.id) ?? {
      sectionId: section.id,
      sectionName: section.name,
      className: section.class.name,
      present: 0,
      absent: 0,
      byDate: new Map(),
    };
    const dateSummary = sectionSummary.byDate.get(date) ?? {
      present: 0,
      absent: 0,
    };
    if (record.status === "PRESENT") {
      sectionSummary.present += 1;
      dateSummary.present += 1;
    } else {
      sectionSummary.absent += 1;
      dateSummary.absent += 1;
    }
    sectionSummary.byDate.set(date, dateSummary);
    sectionMap.set(section.id, sectionSummary);

    const daily = dailyMap.get(date) ?? { date, present: 0, absent: 0 };
    const monthly = monthlyMap.get(month) ?? { month, present: 0, absent: 0 };
    if (record.status === "PRESENT") {
      daily.present += 1;
      monthly.present += 1;
    } else {
      daily.absent += 1;
      monthly.absent += 1;
    }
    dailyMap.set(date, daily);
    monthlyMap.set(month, monthly);
  }

  const studentReports = [...studentMap.values()].map((student) => ({
    ...student,
    recordedDays: student.present + student.absent,
    percentage: calculateAttendancePercentage(
      student.present,
      student.present + student.absent,
    ),
  }));
  const sectionReports = [...sectionMap.values()].map((section) => {
    const recorded = section.present + section.absent;
    return {
      sectionId: section.sectionId,
      sectionName: section.sectionName,
      className: section.className,
      present: section.present,
      absent: section.absent,
      recorded,
      percentage: calculateAttendancePercentage(section.present, recorded),
      byDate: [...section.byDate.entries()]
        .map(([date, values]) => ({
          date,
          ...values,
        }))
        .sort((left, right) => left.date.localeCompare(right.date)),
    };
  });
  const dailyReports = [...dailyMap.values()].map((day) => {
    const recorded = day.present + day.absent;
    return {
      ...day,
      percentage: calculateAttendancePercentage(day.present, recorded),
    };
  });
  const monthlyReports = [...monthlyMap.values()].map((month) => {
    const recorded = month.present + month.absent;
    return {
      ...month,
      percentage: calculateAttendancePercentage(month.present, recorded),
    };
  });
  const absenceReports = [...studentMap.values()]
    .filter((student) => student.absent > 0)
    .map((student) => {
      const absenceDates = student.dates
        .filter((entry) => entry.status === "ABSENT")
        .map((entry) => entry.date);
      return {
        studentId: student.studentId,
        admissionNo: student.admissionNo,
        name: student.name,
        absent: student.absent,
        absenceDates,
      };
    })
    .sort(
      (left, right) =>
        right.absent - left.absent ||
        left.name.localeCompare(right.name),
    );

  const reports =
    query.view === "reports"
      ? {
          student: studentReports,
          section: sectionReports,
          daily: dailyReports.sort((left, right) =>
            left.date.localeCompare(right.date),
          ),
          monthly: monthlyReports.sort((left, right) =>
            left.month.localeCompare(right.month),
          ),
          absence: absenceReports,
        }
      : null;

  return {
    options,
    selectedAcademicYear,
    date,
    dashboard,
    records,
    monitoring,
    reports,
    message: null,
  };
}

export async function getAdminAttendanceSubmissionService(
  submissionId: string,
) {
  if (!z.uuid().safeParse(submissionId).success) {
    return null;
  }

  return findAdminAttendanceSubmissionById(submissionId);
}

export async function getGuardianAttendanceOverviewService(
  userId: string,
) {
  if (!z.uuid().safeParse(userId).success) {
    return null;
  }

  const guardian = await findGuardianAttendanceChildren(userId);
  if (!guardian) {
    return null;
  }

  const activeYear =
    guardian.students
      .flatMap((child) => child.student.enrollments)
      .map((enrollment) => enrollment.academicYear)
      .find((year) => year.isActive) ?? null;

  const children = guardian.students.map((relationship) => {
    const student = relationship.student;
    const enrollment =
      student.enrollments.find(
        (candidate) => candidate.academicYear.id === activeYear?.id,
      ) ?? student.enrollments[0];
    const present =
      enrollment?.attendance.filter(
        (record) => record.status === "PRESENT",
      ).length ?? 0;
    const absent =
      enrollment?.attendance.filter(
        (record) => record.status === "ABSENT",
      ).length ?? 0;
    const recorded = present + absent;

    return {
      id: student.id,
      admissionNo: student.admissionNo,
      name: [student.firstName, student.lastName]
        .filter(Boolean)
        .join(" "),
      className: enrollment?.section.class.name ?? null,
      sectionName: enrollment?.section.name ?? null,
      academicYear: enrollment?.academicYear ?? null,
      present,
      absent,
      recorded,
      percentage: calculateAttendancePercentage(present, recorded),
    };
  });

  return {
    children,
    activeAcademicYear: activeYear,
  };
}

export async function getGuardianAttendanceHistoryService(
  userId: string,
  studentId: string,
  academicYearId?: string,
  startDateString?: string,
  endDateString?: string,
) {
  if (
    !z.uuid().safeParse(userId).success ||
    !z.uuid().safeParse(studentId).success
  ) {
    throw new AttendanceServiceError(
      "ROSTER_UNAVAILABLE",
      "The requested child attendance is unavailable.",
    );
  }

  if (
    startDateString &&
    !attendanceDateSchema.safeParse(startDateString).success
  ) {
    throw new AttendanceServiceError(
      "INVALID_DATE_RANGE",
      "Enter a valid start date.",
    );
  }

  if (
    endDateString &&
    !attendanceDateSchema.safeParse(endDateString).success
  ) {
    throw new AttendanceServiceError(
      "INVALID_DATE_RANGE",
      "Enter a valid end date.",
    );
  }

  if (
    startDateString &&
    endDateString &&
    startDateString > endDateString
  ) {
    throw new AttendanceServiceError(
      "INVALID_DATE_RANGE",
      "The start date cannot be after the end date.",
    );
  }

  const guardian = await findGuardianIdByUserId(userId);

  if (!guardian) {
    return null;
  }

  const result = await findGuardianAttendanceHistory({
    guardianId: guardian.id,
    studentId,
    academicYearId,
    startDate: startDateString
      ? new Date(`${startDateString}T00:00:00.000Z`)
      : undefined,
    endDate: endDateString
      ? new Date(`${endDateString}T00:00:00.000Z`)
      : undefined,
  });

  if (!result) {
    return null;
  }

  const present = result.records.filter(
    (record) => record.status === "PRESENT",
  ).length;
  const absent = result.records.filter(
    (record) => record.status === "ABSENT",
  ).length;
  const recorded = present + absent;
  const monthMap = new Map<
    string,
    { month: string; present: number; absent: number }
  >();

  for (const record of result.records) {
    const month = record.attendanceDate.toISOString().slice(0, 7);
    const summary = monthMap.get(month) ?? {
      month,
      present: 0,
      absent: 0,
    };
    if (record.status === "PRESENT") {
      summary.present += 1;
    } else {
      summary.absent += 1;
    }
    monthMap.set(month, summary);
  }

  const monthly = [...monthMap.values()].map((month) => ({
    ...month,
    percentage: calculateAttendancePercentage(
      month.present,
      month.present + month.absent,
    ),
  }));

  return {
    ...result,
    summary: {
      present,
      absent,
      recorded,
      percentage: calculateAttendancePercentage(present, recorded),
    },
    monthly,
  };
}
