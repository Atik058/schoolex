import "server-only";

import type { Prisma } from "@/generated/prisma/browser";
import { prisma } from "@/src/lib/prisma";

const teacherStudentEnrollmentSelect = {
  id: true,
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
    },
  },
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
} satisfies Prisma.EnrollmentSelect;

const teacherStudentDetailsSelect = {
  id: true,
  admissionNo: true,
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  gender: true,
  phone: true,
  presentAddress: true,
  permanentAddress: true,
  admissionDate: true,
  admissionApplication: {
    select: {
      documents: {
        where: { type: "STUDENT_PHOTO" },
        select: { storagePath: true },
        take: 1,
      },
    },
  },
  guardians: {
    select: {
      guardianId: true,
      relationship: true,
      isPrimary: true,
      isEmergencyContact: true,
      guardian: {
        select: {
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
        },
      },
    },
    orderBy: [{ isPrimary: "desc" }, { guardianId: "asc" }],
  },
  enrollments: {
    select: {
      id: true,
      enrolledAt: true,
      academicYear: {
        select: {
          id: true,
          name: true,
          isActive: true,
        },
      },
      section: {
        select: {
          id: true,
          name: true,
          class: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.StudentSelect;

export type TeacherStudentEnrollment = Prisma.EnrollmentGetPayload<{
  select: typeof teacherStudentEnrollmentSelect;
}>;

export type TeacherStudentDetails = Prisma.StudentGetPayload<{
  select: typeof teacherStudentDetailsSelect;
}>;

export async function findTeacherStudentEnrollments({
  teacherId,
  academicYearId,
  classId,
  sectionId,
}: {
  teacherId: string;
  academicYearId: string;
  classId?: string;
  sectionId?: string;
}) {
  return prisma.enrollment.findMany({
    where: {
      academicYearId,
      section: {
        assignments: {
          some: {
            teacherId,
            classSubject: { academicYearId },
          },
        },
        ...(classId ? { classId } : {}),
        ...(sectionId ? { id: sectionId } : {}),
      },
    },
    select: teacherStudentEnrollmentSelect,
    orderBy: [
      { section: { class: { sortOrder: "asc" } } },
      { section: { name: "asc" } },
      { student: { firstName: "asc" } },
      { student: { lastName: "asc" } },
      { student: { admissionNo: "asc" } },
      { id: "asc" },
    ],
  });
}

export async function findTeacherStudentDetails({
  teacherId,
  studentId,
  academicYearId,
}: {
  teacherId: string;
  studentId: string;
  academicYearId: string;
}) {
  return prisma.student.findFirst({
    where: {
      id: studentId,
      enrollments: {
        some: {
          academicYearId,
          section: {
            assignments: {
              some: {
                teacherId,
                classSubject: { academicYearId },
              },
            },
          },
        },
      },
    },
    select: {
      ...teacherStudentDetailsSelect,
      enrollments: {
        ...teacherStudentDetailsSelect.enrollments,
        where: { academicYearId },
      },
    },
  });
}
