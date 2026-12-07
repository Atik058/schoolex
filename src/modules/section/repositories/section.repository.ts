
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

