
import "server-only";

import { prisma } from "@/src/lib/prisma";
import type { Prisma } from "@/generated/prisma/browser";

// -----------------------------------------------------
// TYPES
// -----------------------------------------------------

export type GetSubjectsParams = {
  page: number;
  limit: number;
  search?: string;
  sortBy?: "name" | "code" | "createdAt";
  sortOrder?: "asc" | "desc";
};

// -----------------------------------------------------
// SELECT
// -----------------------------------------------------

const subjectListSelect = {
  id: true,
  name: true,
  code: true,
  createdAt: true,
} satisfies Prisma.SubjectSelect;

export type AdminSubjectListItem = Prisma.SubjectGetPayload<{
  select: typeof subjectListSelect;
}>;

// -----------------------------------------------------
// GET SUBJECTS
// -----------------------------------------------------

export async function getSubjects({
  page,
  limit,
  search,
  sortBy = "name",
  sortOrder = "asc",
}: GetSubjectsParams) {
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

  const where: Prisma.SubjectWhereInput = {
    ...(normalizedSearch && {
      OR: [
        {
          name: {
            contains: normalizedSearch,
            mode: "insensitive",
          },
        },
        {
          code: {
            contains: normalizedSearch,
            mode: "insensitive",
          },
        },
      ],
    }),
  };

  const orderBy: Prisma.SubjectOrderByWithRelationInput[] = [
    {
      [sortBy]: sortOrder,
    },
    {
      id: "asc",
    },
  ];

  const [data, total] = await prisma.$transaction([
    prisma.subject.findMany({
      where,
      select: subjectListSelect,
      skip,
      take: safeLimit,
      orderBy,
    }),

    prisma.subject.count({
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
// GET SUBJECT SUMMARY
// -----------------------------------------------------

export async function getSubjectSummary() {
  const totalSubjects = await prisma.subject.count();

  return {
    totalSubjects,
  };
}

// -----------------------------------------------------
// GET SUBJECT BY ID
// -----------------------------------------------------

export async function getSubjectById(id: string) {
  return prisma.subject.findUnique({
    where: { id },

    select: {
      id: true,
      name: true,
      code: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

// -----------------------------------------------------
// FIND SUBJECT BY CODE
// -----------------------------------------------------

export async function findSubjectByCode(code: string) {
  return prisma.subject.findUnique({
    where: { code },

    select: {
      id: true,
      name: true,
      code: true,
    },
  });
}

// -----------------------------------------------------
// CREATE SUBJECT
// -----------------------------------------------------

export type CreateSubjectData = {
  name: string;
  code: string;
};

export async function createSubject(data: CreateSubjectData) {
  return prisma.subject.create({
    data: {
      name: data.name,
      code: data.code,
    },
  });
}

// -----------------------------------------------------
// UPDATE SUBJECT
// -----------------------------------------------------

export type UpdateSubjectData = {
  name?: string;
  code?: string;
};

export async function updateSubject(
  id: string,
  data: UpdateSubjectData
) {
  return prisma.subject.update({
    where: { id },
    data,
  });
}
