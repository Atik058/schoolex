import "server-only";

import type { Prisma } from "@/generated/prisma/browser";
import { prisma } from "@/src/lib/prisma";
import type { InitialEnrollmentInput } from "../schemas/initial-enrollment.schema";
import type { InitialEnrollmentSectionQuery } from "../schemas/initial-enrollment-query.schema";

const initialEnrollmentAcademicYearSelect = {
  id: true,
  name: true,
  startDate: true,
  endDate: true,
} satisfies Prisma.AcademicYearSelect;

const initialEnrollmentClassSelect = {
  id: true,
  name: true,
  sortOrder: true,
} satisfies Prisma.ClassSelect;

export async function findInitialEnrollmentOptions() {
  const [academicYears, classes] = await prisma.$transaction([
    prisma.academicYear.findMany({
      where: { isActive: true },
      select: initialEnrollmentAcademicYearSelect,
      orderBy: [{ startDate: "desc" }, { id: "asc" }],
    }),
    prisma.class.findMany({
      select: initialEnrollmentClassSelect,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
  ]);

  return { academicYears, classes };
}

export async function findInitialEnrollmentSectionAvailability({
  academicYearId,
  classId,
}: InitialEnrollmentSectionQuery) {
  const [academicYear, classRecord] = await Promise.all([
    prisma.academicYear.findFirst({
      where: {
        id: academicYearId,
        isActive: true,
      },
      select: { id: true },
    }),
    prisma.class.findUnique({
      where: { id: classId },
      select: { id: true },
    }),
  ]);

  if (!academicYear) {
    return { status: "ACADEMIC_YEAR_NOT_ACTIVE" as const };
  }

  if (!classRecord) {
    return { status: "CLASS_NOT_FOUND" as const };
  }

  const sections = await prisma.section.findMany({
    where: { classId },
    select: {
      id: true,
      name: true,
      capacity: true,
      _count: {
        select: {
          enrollments: {
            where: { academicYearId },
          },
        },
      },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });

  return {
    status: "OK" as const,
    sections: sections.map(({ _count, ...section }) => ({
      ...section,
      enrolledCount: _count.enrollments,
      availableSeats:
        section.capacity === null
          ? null
          : Math.max(0, section.capacity - _count.enrollments),
      isFull:
        section.capacity !== null &&
        _count.enrollments >= section.capacity,
    })),
  };
}

type CreateInitialEnrollmentResult =
  | { status: "APPLICATION_NOT_FOUND" }
  | { status: "APPLICATION_NOT_PAID" }
  | { status: "PAYMENT_NOT_PAID" }
  | { status: "STUDENT_NOT_FOUND" }
  | { status: "ACADEMIC_YEAR_NOT_ACTIVE" }
  | { status: "CLASS_NOT_FOUND" }
  | { status: "SECTION_NOT_FOUND" }
  | { status: "SECTION_CLASS_MISMATCH" }
  | { status: "ALREADY_ENROLLED" }
  | { status: "SECTION_FULL" }
  | { status: "SUCCESS" };

async function createInitialEnrollmentInTransaction(
  tx: Prisma.TransactionClient,
  input: InitialEnrollmentInput,
): Promise<CreateInitialEnrollmentResult> {
  const application = await tx.admissionApplication.findUnique({
    where: { id: input.applicationId },
    select: {
      status: true,
      student: {
        select: { id: true },
      },
      payments: {
        where: { status: "PAID" },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!application) {
    return { status: "APPLICATION_NOT_FOUND" };
  }

  if (application.status !== "PAYMENT_COMPLETED") {
    return { status: "APPLICATION_NOT_PAID" };
  }

  if (application.payments.length === 0) {
    return { status: "PAYMENT_NOT_PAID" };
  }

  if (!application.student) {
    return { status: "STUDENT_NOT_FOUND" };
  }

  const [academicYear, classRecord, section] = await Promise.all([
    tx.academicYear.findFirst({
      where: {
        id: input.academicYearId,
        isActive: true,
      },
      select: { id: true },
    }),
    tx.class.findUnique({
      where: { id: input.classId },
      select: { id: true },
    }),
    tx.section.findUnique({
      where: { id: input.sectionId },
      select: {
        id: true,
        classId: true,
        capacity: true,
        _count: {
          select: {
            enrollments: {
              where: { academicYearId: input.academicYearId },
            },
          },
        },
      },
    }),
  ]);

  if (!academicYear) {
    return { status: "ACADEMIC_YEAR_NOT_ACTIVE" };
  }

  if (!classRecord) {
    return { status: "CLASS_NOT_FOUND" };
  }

  if (!section) {
    return { status: "SECTION_NOT_FOUND" };
  }

  if (section.classId !== input.classId) {
    return { status: "SECTION_CLASS_MISMATCH" };
  }

  const existingEnrollment = await tx.enrollment.findUnique({
    where: {
      studentId_academicYearId: {
        studentId: application.student.id,
        academicYearId: input.academicYearId,
      },
    },
    select: { id: true },
  });

  if (existingEnrollment) {
    return { status: "ALREADY_ENROLLED" };
  }

  if (
    section.capacity !== null &&
    section._count.enrollments >= section.capacity
  ) {
    return { status: "SECTION_FULL" };
  }

  await tx.enrollment.create({
    data: {
      studentId: application.student.id,
      academicYearId: input.academicYearId,
      sectionId: section.id,
    },
  });

  return { status: "SUCCESS" };
}

function isSerializationConflict(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2034"
  );
}

export async function createInitialEnrollment(
  input: InitialEnrollmentInput,
): Promise<CreateInitialEnrollmentResult> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await prisma.$transaction(
        (tx) => createInitialEnrollmentInTransaction(tx, input),
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      if (!isSerializationConflict(error) || attempt === 3) {
        throw error;
      }
    }
  }

  throw new Error("Unable to create the enrollment after multiple attempts.");
}
