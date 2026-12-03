
import { prisma } from "@/src/lib/prisma";
import type { ClassQueryParams } from "../types/class-query-params";

export async function findAdminClasses(params: ClassQueryParams) {
  const { page, limit, search, sortOrder = "asc" } = params;

  const where = {
    ...(search
      ? {
          name: {
            contains: search,
            mode: "insensitive" as const,
          },
        }
      : {}),
  };

  const [classes, total] = await prisma.$transaction([
    prisma.class.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: {
        sortOrder,
      },
      include: {
        sections: true,
      },
    }),

    prisma.class.count({ where }),
  ]);

  return {
    data: classes,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}
