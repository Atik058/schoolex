import "server-only";

import { prisma } from "@/src/lib/prisma";
import type {
  ExaminationStatus,
  Prisma,
} from "@/generated/prisma/client";
import type {
  CreateExaminationInput,
  SaveExaminationMarksInput,
  UpdateExaminationInput,
} from "../schemas/examination.schema";

export type CreateExaminationResult =
  | { status: "SUCCESS"; examinationId: string }
  | { status: "ACADEMIC_YEAR_NOT_FOUND" }
  | { status: "INVALID_SUBJECT_ASSIGNMENTS" };

export type UpdateExaminationResult =
  | { status: "SUCCESS"; examinationId: string }
  | { status: "EXAMINATION_NOT_FOUND" }
  | { status: "EXAMINATION_NOT_DRAFT" }
  | { status: "ACADEMIC_YEAR_NOT_FOUND" }
  | { status: "INVALID_SUBJECT_ASSIGNMENTS" }
  | { status: "HAS_MARKS" };

export type ChangeExaminationStatusResult =
  | { status: "SUCCESS" }
  | { status: "EXAMINATION_NOT_FOUND" }
  | { status: "INVALID_STATUS_TRANSITION" };

export type TeacherMarkRosterEntry = {
  id: string;
  student: {
    id: string;
    admissionNo: string;
    firstName: string;
    lastName: string | null;
  };
  marks: {
    outcome: "PERCENTAGE" | "ABSENT" | "EXEMPT";
    percentage: Prisma.Decimal | null;
  }[];
};

export type TeacherMarkRosterResult =
  | {
      status: "SUCCESS";
      examination: {
        id: string;
        name: string;
        academicYear: { id: string; name: string };
      };
      examinationSubjectId: string;
      subject: { id: string; name: string; code: string };
      section: {
        id: string;
        name: string;
        class: { id: string; name: string };
      };
      roster: TeacherMarkRosterEntry[];
    }
  | { status: "EXAMINATION_SUBJECT_NOT_FOUND" }
  | { status: "EXAMINATION_NOT_OPEN" }
  | { status: "TEACHER_NOT_AUTHORIZED" };

export type SaveExaminationMarksResult =
  | { status: "SUCCESS"; savedCount: number }
  | { status: "EXAMINATION_SUBJECT_NOT_FOUND" }
  | { status: "EXAMINATION_NOT_OPEN" }
  | { status: "TEACHER_NOT_AUTHORIZED" }
  | { status: "INVALID_ROSTER" };

function dateFromString(value?: string | null) {
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

async function hasValidSubjectAssignments(
  tx: Prisma.TransactionClient,
  academicYearId: string,
  classes: CreateExaminationInput["classes"],
) {
  const classIds = classes.map((item) => item.classId);
  const subjectIds = [...new Set(classes.flatMap((item) => item.subjectIds))];
  const offerings = await tx.classSubject.findMany({
    where: {
      academicYearId,
      classId: { in: classIds },
      subjectId: { in: subjectIds },
    },
    select: {
      classId: true,
      subjectId: true,
    },
  });
  const offeringKeys = new Set(
    offerings.map((item) => `${item.classId}:${item.subjectId}`),
  );

  return classes.every((item) =>
    item.subjectIds.every((subjectId) =>
      offeringKeys.has(`${item.classId}:${subjectId}`),
    ),
  );
}

function createClassRelations(classes: CreateExaminationInput["classes"]) {
  return classes.map((item) => ({
    classId: item.classId,
    subjects: {
      create: item.subjectIds.map((subjectId) => ({ subjectId })),
    },
  }));
}

export async function findAdminExaminationOptions() {
  const [academicYears, classSubjects] = await prisma.$transaction([
    prisma.academicYear.findMany({
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        isActive: true,
      },
      orderBy: [{ startDate: "desc" }, { id: "asc" }],
    }),
    prisma.classSubject.findMany({
      select: {
        academicYearId: true,
        classId: true,
        subjectId: true,
        class: {
          select: {
            id: true,
            name: true,
            sortOrder: true,
          },
        },
        subject: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
      orderBy: [
        { class: { sortOrder: "asc" } },
        { subject: { name: "asc" } },
        { id: "asc" },
      ],
    }),
  ]);

  return { academicYears, classSubjects };
}

export async function findAdminExaminations() {
  return prisma.examination.findMany({
    select: adminExaminationSelect,
    orderBy: [
      { academicYear: { startDate: "desc" } },
      { name: "asc" },
      { id: "asc" },
    ],
  });
}

const adminExaminationSelect = {
  id: true,
  name: true,
  startDate: true,
  endDate: true,
  status: true,
  academicYear: {
    select: {
      id: true,
      name: true,
    },
  },
  classes: {
    select: {
      class: {
        select: {
          id: true,
          name: true,
          sortOrder: true,
        },
      },
      subjects: {
        select: {
          id: true,
          isOptional: true,
          subject: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
      },
    },
    orderBy: [{ class: { sortOrder: "asc" } }, { id: "asc" }],
  },
} satisfies Prisma.ExaminationSelect;

export async function findAdminExaminationById(examinationId: string) {
  return prisma.examination.findUnique({
    where: { id: examinationId },
    select: adminExaminationSelect,
  });
}

export async function createExamination(
  input: CreateExaminationInput,
): Promise<CreateExaminationResult> {
  return prisma.$transaction(
    async (tx) => {
      const academicYear = await tx.academicYear.findUnique({
        where: { id: input.academicYearId },
        select: { id: true },
      });

      if (!academicYear) {
        return { status: "ACADEMIC_YEAR_NOT_FOUND" };
      }

      if (
        !(await hasValidSubjectAssignments(
          tx,
          input.academicYearId,
          input.classes,
        ))
      ) {
        return { status: "INVALID_SUBJECT_ASSIGNMENTS" };
      }

      const examination = await tx.examination.create({
        data: {
          academicYearId: input.academicYearId,
          name: input.name,
          startDate: dateFromString(input.startDate),
          endDate: dateFromString(input.endDate),
          status: "DRAFT",
          classes: { create: createClassRelations(input.classes) },
        },
        select: { id: true },
      });

      return { status: "SUCCESS", examinationId: examination.id };
    },
    { isolationLevel: "Serializable" },
  );
}

export async function updateDraftExamination(
  input: UpdateExaminationInput,
): Promise<UpdateExaminationResult> {
  return prisma.$transaction(
    async (tx) => {
      const examination = await tx.examination.findUnique({
        where: { id: input.examinationId },
        select: { id: true, status: true },
      });

      if (!examination) {
        return { status: "EXAMINATION_NOT_FOUND" };
      }

      if (examination.status !== "DRAFT") {
        return { status: "EXAMINATION_NOT_DRAFT" };
      }

      const marksCount = await tx.studentMark.count({
        where: {
          examinationSubject: {
            examinationClass: {
              examinationId: input.examinationId,
            },
          },
        },
      });

      if (marksCount > 0) {
        return { status: "HAS_MARKS" };
      }

      const academicYear = await tx.academicYear.findUnique({
        where: { id: input.academicYearId },
        select: { id: true },
      });

      if (!academicYear) {
        return { status: "ACADEMIC_YEAR_NOT_FOUND" };
      }

      if (
        !(await hasValidSubjectAssignments(
          tx,
          input.academicYearId,
          input.classes,
        ))
      ) {
        return { status: "INVALID_SUBJECT_ASSIGNMENTS" };
      }

      await tx.examinationClass.deleteMany({
        where: { examinationId: input.examinationId },
      });

      const updatedExamination = await tx.examination.update({
        where: { id: input.examinationId },
        data: {
          academicYearId: input.academicYearId,
          name: input.name,
          startDate: dateFromString(input.startDate),
          endDate: dateFromString(input.endDate),
          classes: { create: createClassRelations(input.classes) },
        },
        select: { id: true },
      });

      return {
        status: "SUCCESS",
        examinationId: updatedExamination.id,
      };
    },
    { isolationLevel: "Serializable" },
  );
}

export async function changeExaminationStatus(
  examinationId: string,
  targetStatus: "OPEN" | "COMPLETED",
): Promise<ChangeExaminationStatusResult> {
  const allowedPreviousStatuses: ExaminationStatus[] =
    targetStatus === "OPEN" ? ["DRAFT", "COMPLETED"] : ["OPEN"];

  return prisma.$transaction(
    async (tx) => {
      const update = await tx.examination.updateMany({
        where: {
          id: examinationId,
          status: { in: allowedPreviousStatuses },
        },
        data: { status: targetStatus },
      });

      if (update.count === 1) {
        return { status: "SUCCESS" };
      }

      const examination = await tx.examination.findUnique({
        where: { id: examinationId },
        select: { id: true },
      });

      return examination
        ? { status: "INVALID_STATUS_TRANSITION" }
        : { status: "EXAMINATION_NOT_FOUND" };
    },
    { isolationLevel: "Serializable" },
  );
}

export async function findTeacherOpenExaminationTargets(teacherId: string) {
  const teacher = await prisma.teacher.findFirst({
    where: { id: teacherId, isActive: true },
    select: { id: true },
  });

  if (!teacher) {
    return [];
  }

  const assignments = await prisma.teacherAssignment.findMany({
    where: { teacherId },
    select: {
      id: true,
      section: {
        select: {
          id: true,
          name: true,
          classId: true,
          class: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      classSubject: {
        select: {
          academicYearId: true,
          classId: true,
          subjectId: true,
          academicYear: {
            select: {
              id: true,
              name: true,
            },
          },
          subject: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
        },
      },
    },
    orderBy: [
      { classSubject: { academicYear: { startDate: "desc" } } },
      { section: { class: { sortOrder: "asc" } } },
      { section: { name: "asc" } },
      { id: "asc" },
    ],
  });
  const validAssignments = assignments.filter(
    (assignment) =>
      assignment.classSubject.classId === assignment.section.classId,
  );

  if (validAssignments.length === 0) {
    return [];
  }

  const examSubjects = await prisma.examinationSubject.findMany({
    where: {
      OR: validAssignments.map((assignment) => ({
        subjectId: assignment.classSubject.subjectId,
        examinationClass: {
          classId: assignment.classSubject.classId,
          examination: {
            academicYearId: assignment.classSubject.academicYearId,
            status: "OPEN",
          },
        },
      })),
    },
    select: {
      id: true,
      subjectId: true,
      subject: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
      examinationClass: {
        select: {
          classId: true,
          examination: {
            select: {
              id: true,
              name: true,
              academicYearId: true,
              startDate: true,
              endDate: true,
              academicYear: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
    },
    orderBy: [
      { examinationClass: { examination: { startDate: "asc" } } },
      { subject: { name: "asc" } },
      { id: "asc" },
    ],
  });

  return examSubjects.flatMap((examSubject) => {
    const exam = examSubject.examinationClass.examination;
    const matchingAssignments = validAssignments.filter((assignment) => {
      const classSubject = assignment.classSubject;

      return (
        classSubject.academicYearId === exam.academicYearId &&
        classSubject.classId === examSubject.examinationClass.classId &&
        classSubject.subjectId === examSubject.subjectId
      );
    });

    return matchingAssignments.map((assignment) => ({
      assignmentId: assignment.id,
      section: assignment.section,
      subject: examSubject.subject,
      examinationSubjectId: examSubject.id,
      examination: {
        id: exam.id,
        name: exam.name,
        startDate: exam.startDate,
        endDate: exam.endDate,
        academicYear: exam.academicYear,
      },
    }));
  });
}

export async function findTeacherExaminationMarkRoster(
  teacherId: string,
  examinationSubjectId: string,
  sectionId: string,
): Promise<TeacherMarkRosterResult> {
  const teacher = await prisma.teacher.findFirst({
    where: { id: teacherId, isActive: true },
    select: { id: true },
  });

  if (!teacher) {
    return { status: "TEACHER_NOT_AUTHORIZED" };
  }

  const examinationSubject = await prisma.examinationSubject.findUnique({
    where: { id: examinationSubjectId },
    select: {
      id: true,
      subjectId: true,
      subject: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
      examinationClass: {
        select: {
          classId: true,
          class: {
            select: {
              id: true,
              name: true,
            },
          },
          examination: {
            select: {
              id: true,
              name: true,
              status: true,
              academicYearId: true,
              academicYear: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!examinationSubject) {
    return { status: "EXAMINATION_SUBJECT_NOT_FOUND" };
  }

  const { examinationClass } = examinationSubject;
  const examination = examinationClass.examination;

  const assignment = await prisma.teacherAssignment.findFirst({
    where: {
      teacherId,
      sectionId,
      section: { classId: examinationClass.classId },
      classSubject: {
        academicYearId: examination.academicYearId,
        classId: examinationClass.classId,
        subjectId: examinationSubject.subjectId,
      },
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
            },
          },
        },
      },
    },
  });

  if (!assignment) {
    return { status: "TEACHER_NOT_AUTHORIZED" };
  }

  if (examination.status !== "OPEN") {
    return { status: "EXAMINATION_NOT_OPEN" };
  }

  const roster = await prisma.enrollment.findMany({
    where: {
      academicYearId: examination.academicYearId,
      sectionId,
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
      marks: {
        where: { examinationSubjectId },
        select: {
          outcome: true,
          percentage: true,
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

  return {
    status: "SUCCESS",
    examination: {
      id: examination.id,
      name: examination.name,
      academicYear: examination.academicYear,
    },
    examinationSubjectId: examinationSubject.id,
    subject: examinationSubject.subject,
    section: assignment.section,
    roster,
  };
}

export async function saveTeacherExaminationMarks(
  teacherId: string,
  input: SaveExaminationMarksInput,
): Promise<SaveExaminationMarksResult> {
  return prisma.$transaction(
    async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { id: teacherId, isActive: true },
        select: { id: true },
      });

      if (!teacher) {
        return { status: "TEACHER_NOT_AUTHORIZED" };
      }

      const examinationSubject =
        await tx.examinationSubject.findUnique({
          where: { id: input.examinationSubjectId },
          select: {
            id: true,
            subjectId: true,
            examinationClass: {
              select: {
                classId: true,
                examination: {
                  select: {
                    academicYearId: true,
                    status: true,
                  },
                },
              },
            },
          },
        });

      if (!examinationSubject) {
        return { status: "EXAMINATION_SUBJECT_NOT_FOUND" };
      }

      const { classId, examination } = examinationSubject.examinationClass;

      const assignment = await tx.teacherAssignment.findFirst({
        where: {
          teacherId,
          sectionId: input.sectionId,
          section: { classId },
          classSubject: {
            academicYearId: examination.academicYearId,
            classId,
            subjectId: examinationSubject.subjectId,
          },
        },
        select: { id: true },
      });

      if (!assignment) {
        return { status: "TEACHER_NOT_AUTHORIZED" };
      }

      if (examination.status !== "OPEN") {
        return { status: "EXAMINATION_NOT_OPEN" };
      }

      const enrollmentIds = input.entries.map((entry) => entry.enrollmentId);
      const eligibleEnrollments = await tx.enrollment.findMany({
        where: {
          id: { in: enrollmentIds },
          academicYearId: examination.academicYearId,
          sectionId: input.sectionId,
        },
        select: { id: true },
      });

      if (eligibleEnrollments.length !== enrollmentIds.length) {
        return { status: "INVALID_ROSTER" };
      }

      for (const entry of input.entries) {
        await tx.studentMark.upsert({
          where: {
            enrollmentId_examinationSubjectId: {
              enrollmentId: entry.enrollmentId,
              examinationSubjectId: input.examinationSubjectId,
            },
          },
          create: {
            enrollmentId: entry.enrollmentId,
            examinationSubjectId: input.examinationSubjectId,
            outcome: entry.outcome,
            percentage:
              entry.outcome === "PERCENTAGE" ? entry.percentage : null,
          },
          update: {
            outcome: entry.outcome,
            percentage:
              entry.outcome === "PERCENTAGE" ? entry.percentage : null,
          },
        });
      }

      return { status: "SUCCESS", savedCount: input.entries.length };
    },
    { isolationLevel: "Serializable" },
  );
}

export async function findGuardianExaminationResults(
  guardianUserId: string,
  studentId: string,
) {
  const student = await prisma.student.findFirst({
    where: {
      id: studentId,
      guardians: {
        some: {
          guardian: { userId: guardianUserId },
        },
      },
    },
    select: {
      id: true,
      admissionNo: true,
      firstName: true,
      lastName: true,
      enrollments: {
        select: {
          id: true,
          academicYearId: true,
          academicYear: {
            select: {
              id: true,
              name: true,
              startDate: true,
            },
          },
          section: {
            select: {
              id: true,
              name: true,
              classId: true,
              class: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
        },
        orderBy: [{ academicYear: { startDate: "desc" } }, { id: "asc" }],
      },
    },
  });

  if (!student || student.enrollments.length === 0) {
    return student ? { student, examinationClasses: [] } : null;
  }

  const enrollmentIds = student.enrollments.map((enrollment) => enrollment.id);
  const classIds = [
    ...new Set(student.enrollments.map((enrollment) => enrollment.section.classId)),
  ];
  const academicYearIds = [
    ...new Set(student.enrollments.map((enrollment) => enrollment.academicYearId)),
  ];

  const examinationClasses = await prisma.examinationClass.findMany({
    where: {
      classId: { in: classIds },
      examination: {
        academicYearId: { in: academicYearIds },
        status: { in: ["OPEN", "COMPLETED"] },
      },
    },
    select: {
      classId: true,
      examination: {
        select: {
          id: true,
          name: true,
          status: true,
          startDate: true,
          endDate: true,
          academicYearId: true,
          academicYear: {
            select: {
              id: true,
              name: true,
              startDate: true,
            },
          },
        },
      },
      subjects: {
        select: {
          id: true,
          subject: {
            select: {
              id: true,
              name: true,
              code: true,
            },
          },
          marks: {
            where: { enrollmentId: { in: enrollmentIds } },
            select: {
              enrollmentId: true,
              outcome: true,
              percentage: true,
            },
          },
        },
        orderBy: [{ subject: { name: "asc" } }, { id: "asc" }],
      },
    },
    orderBy: [
      { examination: { startDate: "desc" } },
      { examination: { name: "asc" } },
      { id: "asc" },
    ],
  });

  return { student, examinationClasses };
}
