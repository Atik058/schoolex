import "server-only";

import type { Prisma } from "@/generated/prisma/browser";
import { prisma } from "@/src/lib/prisma";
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
