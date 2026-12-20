import "server-only";

import { prisma } from "@/src/lib/prisma";
import type { SubmitSectionAttendanceInput } from "../schemas/attendance.schema";

export type SubmitAttendanceResult =
  | { status: "SUCCESS"; submissionId: string }
  | { status: "TEACHER_NOT_AUTHORIZED" }
  | { status: "ACADEMIC_YEAR_NOT_FOUND" }
  | { status: "SECTION_NOT_FOUND" }
  | { status: "ROSTER_CHANGED" }
  | { status: "ALREADY_SUBMITTED" };

export async function findGuardianAttendanceChildren(userId: string) {
  return prisma.guardian.findUnique({
    where: { userId },
    select: {
      id: true,
      students: {
        select: {
          student: {
            select: {
              id: true,
              admissionNo: true,
              firstName: true,
              lastName: true,
              admissionApplication: {
                select: {
                  documents: {
                    where: { type: "STUDENT_PHOTO" },
                    select: { storagePath: true },
                    take: 1,
                  },
                },
              },
              enrollments: {
                select: {
                  id: true,
                  academicYear: {
                    select: {
                      id: true,
                      name: true,
                      isActive: true,
                      startDate: true,
                      endDate: true,
                    },
                  },
                  section: {
                    select: {
                      id: true,
                      name: true,
                      class: {
                        select: { id: true, name: true },
                      },
                    },
                  },
                  attendance: {
                    select: {
                      id: true,
                      attendanceDate: true,
                      status: true,
                    },
                  },
                },
                orderBy: [{ academicYear: { startDate: "desc" } }, { id: "asc" }],
              },
            },
          },
        },
        orderBy: [
          { student: { firstName: "asc" } },
          { student: { lastName: "asc" } },
          { student: { admissionNo: "asc" } },
          { studentId: "asc" },
        ],
      },
    },
  });
}

export async function findGuardianIdByUserId(userId: string) {
  return prisma.guardian.findUnique({
    where: { userId },
    select: { id: true },
  });
}

export async function findGuardianAttendanceHistory({
  guardianId,
  studentId,
  academicYearId,
  startDate,
  endDate,
}: {
  guardianId: string;
  studentId: string;
  academicYearId?: string;
  startDate?: Date;
  endDate?: Date;
}) {
  const authorizedStudent = await prisma.student.findFirst({
    where: {
      id: studentId,
      guardians: { some: { guardianId } },
    },
    select: {
      id: true,
      admissionNo: true,
      firstName: true,
      lastName: true,
      enrollments: {
        select: {
          id: true,
          academicYear: {
            select: {
              id: true,
              name: true,
              isActive: true,
              startDate: true,
              endDate: true,
            },
          },
          section: {
            select: {
              id: true,
              name: true,
              class: {
                select: { id: true, name: true },
              },
            },
          },
        },
        orderBy: [{ academicYear: { startDate: "desc" } }, { id: "asc" }],
      },
    },
  });

  if (!authorizedStudent) {
    return null;
  }

  const selectedEnrollment = academicYearId
    ? authorizedStudent.enrollments.find(
        (enrollment) => enrollment.academicYear.id === academicYearId,
      )
    : authorizedStudent.enrollments.find(
        (enrollment) => enrollment.academicYear.isActive,
      ) ?? authorizedStudent.enrollments[0];

  if (!selectedEnrollment) {
    return {
      student: authorizedStudent,
      academicYears: authorizedStudent.enrollments.map(
        (enrollment) => enrollment.academicYear,
      ),
      selectedAcademicYear: null,
      records: [],
    };
  }

  const records = await prisma.attendance.findMany({
    where: {
      enrollment: {
        studentId,
        academicYearId: selectedEnrollment.academicYear.id,
      },
      ...(startDate || endDate
        ? {
            attendanceDate: {
              ...(startDate ? { gte: startDate } : {}),
              ...(endDate ? { lte: endDate } : {}),
            },
          }
        : {}),
    },
    select: {
      id: true,
      attendanceDate: true,
      status: true,
      submittedAt: true,
      enrollment: {
        select: {
          section: {
            select: {
              id: true,
              name: true,
              class: {
                select: { id: true, name: true },
              },
            },
          },
        },
      },
    },
    orderBy: [
      { attendanceDate: "desc" },
      { id: "asc" },
    ],
  });

  return {
    student: authorizedStudent,
    academicYears: authorizedStudent.enrollments
      .map((enrollment) => enrollment.academicYear)
      .filter(
        (year, index, years) =>
          years.findIndex((candidate) => candidate.id === year.id) === index,
      ),
    selectedAcademicYear: selectedEnrollment.academicYear,
    records,
  };
}

export async function findAdminAttendanceOptions() {
  const [academicYears, classes, students] = await Promise.all([
    prisma.academicYear.findMany({
      where: {
        OR: [
          { isActive: true },
          { attendanceSubmissions: { some: {} } },
          { enrollments: { some: {} } },
        ],
      },
      select: {
        id: true,
        name: true,
        isActive: true,
        startDate: true,
        endDate: true,
      },
      orderBy: [{ startDate: "desc" }, { id: "asc" }],
    }),
    prisma.class.findMany({
      select: {
        id: true,
        name: true,
        sortOrder: true,
        sections: {
          select: {
            id: true,
            name: true,
          },
          orderBy: [{ name: "asc" }, { id: "asc" }],
        },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }, { id: "asc" }],
    }),
    prisma.student.findMany({
      select: {
        id: true,
        admissionNo: true,
        firstName: true,
        lastName: true,
      },
      orderBy: [
        { firstName: "asc" },
        { lastName: "asc" },
        { admissionNo: "asc" },
        { id: "asc" },
      ],
    }),
  ]);

  return { academicYears, classes, students };
}

export async function findAdminAttendanceDashboard(
  academicYearId: string,
  attendanceDate: Date,
) {
  const [eligibleSections, submissions] = await Promise.all([
    prisma.section.findMany({
      where: {
        enrollments: {
          some: { academicYearId },
        },
      },
      select: {
        id: true,
        name: true,
        class: {
          select: { id: true, name: true, sortOrder: true },
        },
        enrollments: {
          where: { academicYearId },
          select: { id: true },
        },
      },
      orderBy: [
        { class: { sortOrder: "asc" } },
        { name: "asc" },
        { id: "asc" },
      ],
    }),
    prisma.attendanceSubmission.findMany({
      where: {
        academicYearId,
        attendanceDate,
      },
      select: {
        id: true,
        sectionId: true,
        submittedAt: true,
        submittedBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            employeeNo: true,
          },
        },
        attendance: {
          select: {
            status: true,
          },
        },
      },
    }),
  ]);

  const submissionBySection = new Map(
    submissions.map((submission) => [submission.sectionId, submission]),
  );
  const sectionSummaries = eligibleSections.map((section) => {
    const submission = submissionBySection.get(section.id);
    const present = submission
      ? submission.attendance.filter((entry) => entry.status === "PRESENT").length
      : 0;
    const absent = submission
      ? submission.attendance.filter((entry) => entry.status === "ABSENT").length
      : 0;
    const recorded = present + absent;

    return {
      sectionId: section.id,
      sectionName: section.name,
      classId: section.class.id,
      className: section.class.name,
      eligibleStudents: section.enrollments.length,
      status: submission ? ("SUBMITTED" as const) : ("PENDING" as const),
      present,
      absent,
      percentage:
        submission && recorded > 0
          ? Number(((present / recorded) * 100).toFixed(2))
          : null,
      submittedAt: submission?.submittedAt ?? null,
      submittedBy: submission?.submittedBy ?? null,
    };
  });

  const submitted = sectionSummaries.filter(
    (section) => section.status === "SUBMITTED",
  );
  const present = submitted.reduce(
    (total, section) => total + section.present,
    0,
  );
  const absent = submitted.reduce(
    (total, section) => total + section.absent,
    0,
  );

  return {
    totalEligibleStudents: eligibleSections.reduce(
      (total, section) => total + section.enrollments.length,
      0,
    ),
    present,
    absent,
    recordedStudents: present + absent,
    percentage:
      present + absent > 0
        ? Number(((present / (present + absent)) * 100).toFixed(2))
        : null,
    submittedSections: submitted.length,
    pendingSections: sectionSummaries.length - submitted.length,
    sections: sectionSummaries,
  };
}

export async function findAdminAttendanceRecords({
  academicYearId,
  startDate,
  endDate,
  classId,
  sectionId,
  studentId,
  status,
  page,
  limit,
}: {
  academicYearId: string;
  startDate: Date;
  endDate: Date;
  classId?: string;
  sectionId?: string;
  studentId?: string;
  status?: "PRESENT" | "ABSENT";
  page: number;
  limit: number;
}) {
  const where = {
    attendanceDate: { gte: startDate, lte: endDate },
    ...(status ? { status } : {}),
    enrollment: {
      academicYearId,
      ...(studentId ? { studentId } : {}),
      ...(sectionId
        ? { sectionId }
        : classId
          ? { section: { classId } }
          : {}),
    },
  };

  const [data, total] = await prisma.$transaction([
    prisma.attendance.findMany({
      where,
      select: {
        id: true,
        attendanceDate: true,
        status: true,
        submittedAt: true,
        enrollment: {
          select: {
            student: {
              select: {
                id: true,
                admissionNo: true,
                firstName: true,
                lastName: true,
              },
            },
            section: {
              select: {
                id: true,
                name: true,
                class: {
                  select: { id: true, name: true },
                },
              },
            },
          },
        },
        submission: {
          select: {
            id: true,
            submittedAt: true,
            submittedBy: {
              select: {
                firstName: true,
                lastName: true,
                employeeNo: true,
              },
            },
          },
        },
      },
      orderBy: [
        { attendanceDate: "desc" },
        { enrollment: { section: { class: { sortOrder: "asc" } } } },
        { enrollment: { section: { name: "asc" } } },
        { enrollment: { student: { firstName: "asc" } } },
        { id: "asc" },
      ],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.attendance.count({ where }),
  ]);

  return {
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function findAdminAttendanceReportRecords({
  academicYearId,
  startDate,
  endDate,
  classId,
  sectionId,
  studentId,
}: {
  academicYearId: string;
  startDate: Date;
  endDate: Date;
  classId?: string;
  sectionId?: string;
  studentId?: string;
}) {
  return prisma.attendance.findMany({
    where: {
      attendanceDate: { gte: startDate, lte: endDate },
      enrollment: {
        academicYearId,
        ...(studentId ? { studentId } : {}),
        ...(sectionId
          ? { sectionId }
          : classId
            ? { section: { classId } }
            : {}),
      },
    },
    select: {
      id: true,
      attendanceDate: true,
      status: true,
      enrollment: {
        select: {
          student: {
            select: {
              id: true,
              admissionNo: true,
              firstName: true,
              lastName: true,
            },
          },
          section: {
            select: {
              id: true,
              name: true,
              class: {
                select: { id: true, name: true, sortOrder: true },
              },
            },
          },
        },
      },
    },
    orderBy: [
      { attendanceDate: "asc" },
      { enrollment: { section: { class: { sortOrder: "asc" } } } },
      { enrollment: { section: { name: "asc" } } },
      { enrollment: { student: { firstName: "asc" } } },
      { id: "asc" },
    ],
  });
}

export async function findAdminAttendanceSubmissionMonitoring(
  academicYearId: string,
  attendanceDate: Date,
) {
  const [sections, submissions] = await Promise.all([
    prisma.section.findMany({
      where: {
        enrollments: { some: { academicYearId } },
      },
      select: {
        id: true,
        name: true,
        class: {
          select: { id: true, name: true, sortOrder: true },
        },
        assignments: {
          where: {
            classSubject: { academicYearId },
          },
          select: {
            teacher: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                employeeNo: true,
              },
            },
          },
          orderBy: [{ teacher: { firstName: "asc" } }, { id: "asc" }],
        },
      },
      orderBy: [
        { class: { sortOrder: "asc" } },
        { name: "asc" },
        { id: "asc" },
      ],
    }),
    prisma.attendanceSubmission.findMany({
      where: {
        academicYearId,
        attendanceDate,
      },
      select: {
        id: true,
        sectionId: true,
        submittedAt: true,
        submittedBy: {
          select: {
            firstName: true,
            lastName: true,
            employeeNo: true,
          },
        },
      },
    }),
  ]);

  const submissionBySection = new Map(
    submissions.map((submission) => [submission.sectionId, submission]),
  );

  return sections.map((section) => {
    const submission = submissionBySection.get(section.id);
    const teachers = new Map(
      section.assignments
        .map((assignment) => assignment.teacher)
        .map((teacher) => [teacher.id, teacher]),
    );

    return {
      sectionId: section.id,
      sectionName: section.name,
      classId: section.class.id,
      className: section.class.name,
      assignedTeachers: [...teachers.values()],
      status: submission ? ("SUBMITTED" as const) : ("PENDING" as const),
      submissionId: submission?.id ?? null,
      submittedAt: submission?.submittedAt ?? null,
      submittedBy: submission?.submittedBy ?? null,
    };
  });
}

export async function findAdminAttendanceSubmissionById(
  submissionId: string,
) {
  return prisma.attendanceSubmission.findUnique({
    where: { id: submissionId },
    select: {
      id: true,
      attendanceDate: true,
      submittedAt: true,
      academicYear: {
        select: { id: true, name: true },
      },
      section: {
        select: {
          id: true,
          name: true,
          class: { select: { id: true, name: true } },
        },
      },
      submittedBy: {
        select: {
          firstName: true,
          lastName: true,
          employeeNo: true,
        },
      },
      attendance: {
        select: {
          id: true,
          status: true,
          enrollment: {
            select: {
              student: {
                select: {
                  admissionNo: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
        orderBy: [
          { enrollment: { student: { firstName: "asc" } } },
          { enrollment: { student: { lastName: "asc" } } },
          { enrollment: { student: { admissionNo: "asc" } } },
          { id: "asc" },
        ],
      },
    },
  });
}

export function attendanceDateFromString(value: string) {
  return new Date(`${value}T00:00:00.000Z`);
}

export async function findAttendanceSectionRoster(
  academicYearId: string,
  sectionId: string,
  teacherId: string,
) {
  return prisma.enrollment.findMany({
    where: {
      academicYearId,
      sectionId,
      academicYear: { id: academicYearId },
      section: {
        assignments: {
          some: {
            teacherId,
            classSubject: { academicYearId },
          },
        },
      },
    },
    select: {
      id: true,
      student: {
        select: {
          id: true,
          admissionNo: true,
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: [
      { student: { firstName: "asc" } },
      { student: { lastName: "asc" } },
      { student: { admissionNo: "asc" } },
      { id: "asc" },
    ],
  });
}

export async function findTeacherAttendanceAssignments(
  teacherId: string,
  academicYearId: string,
) {
  const assignments = await prisma.teacherAssignment.findMany({
    where: {
      teacherId,
      classSubject: { academicYearId },
    },
    select: {
      section: {
        select: {
          id: true,
          name: true,
          class: {
            select: {
              id: true,
              name: true,
              sortOrder: true,
            },
          },
        },
      },
    },
    orderBy: [
      { section: { class: { sortOrder: "asc" } } },
      { section: { name: "asc" } },
      { id: "asc" },
    ],
  });

  const sections = new Map<
    string,
    (typeof assignments)[number]["section"]
  >();

  for (const assignment of assignments) {
    sections.set(assignment.section.id, assignment.section);
  }

  return [...sections.values()];
}

export async function findSectionAttendanceSubmission(
  academicYearId: string,
  sectionId: string,
  attendanceDate: Date,
) {
  return prisma.attendanceSubmission.findUnique({
    where: {
      academicYearId_sectionId_attendanceDate: {
        academicYearId,
        sectionId,
        attendanceDate,
      },
    },
    select: {
      id: true,
      submittedAt: true,
      submittedBy: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          employeeNo: true,
        },
      },
      attendance: {
        select: {
          id: true,
          status: true,
          attendanceDate: true,
          enrollment: {
            select: {
              id: true,
              student: {
                select: {
                  id: true,
                  admissionNo: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
        orderBy: [
          { enrollment: { student: { firstName: "asc" } } },
          { enrollment: { student: { lastName: "asc" } } },
          { enrollment: { student: { admissionNo: "asc" } } },
          { id: "asc" },
        ],
      },
    },
  });
}

export async function findTeacherSectionSubmissions(
  teacherId: string,
  academicYearId: string,
  sectionIds: string[],
) {
  return prisma.attendanceSubmission.findMany({
    where: {
      academicYearId,
      sectionId: { in: sectionIds },
      submittedByTeacherId: teacherId,
    },
    select: {
      id: true,
      attendanceDate: true,
      submittedAt: true,
      section: {
        select: {
          id: true,
          name: true,
          class: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      attendance: {
        select: {
          status: true,
          enrollment: {
            select: {
              student: {
                select: {
                  id: true,
                  admissionNo: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: [
      { attendanceDate: "desc" },
      { submittedAt: "desc" },
      { id: "asc" },
    ],
  });
}

export async function submitSectionAttendance(
  teacherId: string,
  input: SubmitSectionAttendanceInput,
): Promise<SubmitAttendanceResult> {
  const attendanceDate = attendanceDateFromString(input.attendanceDate);

  return prisma.$transaction(
    async (tx) => {
      const [teacher, academicYear, section] = await Promise.all([
        tx.teacher.findFirst({
          where: { id: teacherId, isActive: true },
          select: { id: true },
        }),
        tx.academicYear.findUnique({
          where: { id: input.academicYearId },
          select: { id: true },
        }),
        tx.section.findUnique({
          where: { id: input.sectionId },
          select: { id: true, classId: true },
        }),
      ]);

      if (!teacher) {
        return { status: "TEACHER_NOT_AUTHORIZED" };
      }

      if (!academicYear) {
        return { status: "ACADEMIC_YEAR_NOT_FOUND" };
      }

      if (!section) {
        return { status: "SECTION_NOT_FOUND" };
      }

      const authorizedAssignment = await tx.teacherAssignment.findFirst({
        where: {
          teacherId,
          sectionId: input.sectionId,
          classSubject: {
            academicYearId: input.academicYearId,
            classId: section.classId,
          },
        },
        select: { id: true },
      });

      if (!authorizedAssignment) {
        return { status: "TEACHER_NOT_AUTHORIZED" };
      }

      const existingSubmission =
        await tx.attendanceSubmission.findUnique({
          where: {
            academicYearId_sectionId_attendanceDate: {
              academicYearId: input.academicYearId,
              sectionId: input.sectionId,
              attendanceDate,
            },
          },
          select: { id: true },
        });

      if (existingSubmission) {
        return { status: "ALREADY_SUBMITTED" };
      }

      const roster = await tx.enrollment.findMany({
        where: {
          academicYearId: input.academicYearId,
          sectionId: input.sectionId,
        },
        select: { id: true },
        orderBy: { id: "asc" },
      });

      const rosterIds = new Set(roster.map((entry) => entry.id));
      const submittedIds = new Set(
        input.entries.map((entry) => entry.enrollmentId),
      );

      if (
        roster.length === 0 ||
        rosterIds.size !== submittedIds.size ||
        [...rosterIds].some((id) => !submittedIds.has(id))
      ) {
        return { status: "ROSTER_CHANGED" };
      }

      const submission = await tx.attendanceSubmission.create({
        data: {
          academicYearId: input.academicYearId,
          sectionId: input.sectionId,
          attendanceDate,
          submittedByTeacherId: teacherId,
        },
        select: { id: true },
      });

      await tx.attendance.createMany({
        data: input.entries.map((entry) => ({
          enrollmentId: entry.enrollmentId,
          submissionId: submission.id,
          attendanceDate,
          status: entry.status,
        })),
      });

      return { status: "SUCCESS", submissionId: submission.id };
    },
    {
      isolationLevel: "Serializable",
    },
  );
}
