
import "server-only";

import { prisma } from "@/src/lib/prisma";
import type { Prisma } from "@/generated/prisma/browser";

// -----------------------------------------------------
// TYPES
// -----------------------------------------------------

export type GetSectionsParams = {
  page: number;
  limit: number;
  search?: string;
  classId?: string;
  sortOrder?: "asc" | "desc";
};

// -----------------------------------------------------
// SELECT
// -----------------------------------------------------

const sectionListSelect = {
  id: true,
  name: true,
  capacity: true,
  createdAt: true,

  class: {
    select: {
      id: true,
      name: true,
      sortOrder: true,
    },
  },

  _count: {
    select: {
      enrollments: {
        where: {
          academicYear: {
            is: {
              isActive: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.SectionSelect;

export type AdminSectionListItem = Prisma.SectionGetPayload<{
  select: typeof sectionListSelect;
}>;

// -----------------------------------------------------
// GET SECTIONS
// -----------------------------------------------------

export async function getSections({
  page,
  limit,
  search,
  classId,
  sortOrder = "asc",
}: GetSectionsParams) {
  const safePage =
    Number.isFinite(page) && page > 0
      ? Math.floor(page)
      : 1;

  const safeLimit =
    Number.isFinite(limit) && limit > 0
      ? Math.min(Math.floor(limit), 100)
      : 10;

  const skip = (safePage - 1) * safeLimit;

  const normalizedSearch = search?.trim();

  const where: Prisma.SectionWhereInput = {
    ...(classId && { classId }),

    ...(normalizedSearch && {
      OR: [
        {
          name: {
            contains: normalizedSearch,
            mode: "insensitive",
          },
        },
        {
          class: {
            is: {
              name: {
                contains: normalizedSearch,
                mode: "insensitive",
              },
            },
          },
        },
      ],
    }),
  };

  const [data, total] = await prisma.$transaction([
    prisma.section.findMany({
      where,
      select: sectionListSelect,
      skip,
      take: safeLimit,
      orderBy: [
        {
          class: {
            sortOrder: "asc",
          },
        },
        {
          name: sortOrder,
        },
        {
          id: "asc",
        },
      ],
    }),

    prisma.section.count({
      where,
    }),
  ]);

  return {
    data,

    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

// -----------------------------------------------------
// GET SECTION SUMMARY
// -----------------------------------------------------

export async function getSectionSummary() {
  const [totalSections, totalEnrolledStudents] =
    await prisma.$transaction([
      prisma.section.count(),

      prisma.enrollment.count({
        where: {
          academicYear: {
            is: {
              isActive: true,
            },
          },
        },
      }),
    ]);

  return {
    totalSections,
    totalEnrolledStudents,
  };
}

// -----------------------------------------------------
// GET SECTION BY ID
// -----------------------------------------------------

export async function getSectionById(id: string) {
  return prisma.section.findUnique({
    where: { id },

    select: {
      id: true,
      name: true,
      classId: true,
      capacity: true,
      createdAt: true,

      class: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
}

export async function getSectionDetailsById(id: string) {
  const activeAcademicYear = await prisma.academicYear.findFirst({
    where: { isActive: true },
    select: { id: true },
  });

  return prisma.section.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      classId: true,
      capacity: true,
      createdAt: true,
      class: {
        select: {
          id: true,
          name: true,
          classSubjects: {
            where: {
              academicYearId: {
                in: activeAcademicYear ? [activeAcademicYear.id] : [],
              },
            },
            select: {
              id: true,
              subject: {
                select: {
                  id: true,
                  name: true,
                  code: true,
                },
              },
              assignments: {
                where: {
                  sectionId: id,
                },
                select: {
                  id: true,
                  teacher: {
                    select: {
                      id: true,
                      employeeNo: true,
                    },
                  },
                },
              },
            },
            orderBy: [{ subject: { name: "asc" } }, { id: "asc" }],
          },
        },
      },
    },
  });
}

export type AssignSectionTeacherResult =
  | { status: "SECTION_NOT_FOUND" }
  | { status: "NO_ACTIVE_ACADEMIC_YEAR" }
  | { status: "SUBJECT_NOT_AVAILABLE" }
  | { status: "TEACHER_NOT_ACTIVE" }
  | { status: "SUCCESS" };

export async function saveSectionTeacherAssignment({
  sectionId,
  classSubjectId,
  teacherId,
}: {
  sectionId: string;
  classSubjectId: string;
  teacherId: string;
}): Promise<AssignSectionTeacherResult> {
  return prisma.$transaction(
    async (tx) => {
      const section = await tx.section.findUnique({
        where: { id: sectionId },
        select: { id: true, classId: true },
      });

      if (!section) {
        return { status: "SECTION_NOT_FOUND" };
      }

      const activeAcademicYear = await tx.academicYear.findFirst({
        where: { isActive: true },
        select: { id: true },
      });

      if (!activeAcademicYear) {
        return { status: "NO_ACTIVE_ACADEMIC_YEAR" };
      }

      const classSubject = await tx.classSubject.findFirst({
        where: {
          id: classSubjectId,
          classId: section.classId,
          academicYearId: activeAcademicYear.id,
        },
        select: { id: true },
      });

      if (!classSubject) {
        return { status: "SUBJECT_NOT_AVAILABLE" };
      }

      const teacher = await tx.teacher.findFirst({
        where: {
          id: teacherId,
          isActive: true,
        },
        select: { id: true },
      });

      if (!teacher) {
        return { status: "TEACHER_NOT_ACTIVE" };
      }

      await tx.teacherAssignment.upsert({
        where: {
          sectionId_classSubjectId: {
            sectionId,
            classSubjectId,
          },
        },
        create: {
          sectionId,
          classSubjectId,
          teacherId,
        },
        update: {
          teacherId,
        },
      });

      return { status: "SUCCESS" };
    },
    {
      isolationLevel: "Serializable",
    },
  );
}

// -----------------------------------------------------
// CREATE SECTION
// -----------------------------------------------------

export type CreateSectionData = {
  name: string;
  classId: string;
  capacity?: number | null;
};

export async function createSection(data: CreateSectionData) {
  return prisma.section.create({
    data: {
      name: data.name,
      classId: data.classId,
      capacity: data.capacity ?? null,
    },
  });
}

// -----------------------------------------------------
// UPDATE SECTION
// -----------------------------------------------------

export type UpdateSectionData = {
  name?: string;
  capacity?: number | null;
};

export async function updateSection(
  id: string,
  data: UpdateSectionData
) {
  return prisma.section.update({
    where: { id },
    data,
  });
}

export async function findSectionByClassAndName(
  classId: string,
  name: string,
) {
  return prisma.section.findUnique({
    where: {
      classId_name: {
        classId,
        name,
      },
    },
    select: {
      id: true,
      name: true,
      classId: true,
    },
  });
}

