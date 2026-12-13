import "server-only";
import { prisma } from "@/src/lib/prisma";
import type { Prisma } from "@/generated/prisma/browser";
import type { ClassQueryParams } from "../types/class-query-params";

const adminClassListSelect = {
  id: true,
  name: true,
  sortOrder: true,
  sections: {
    select: {
      id: true,
      name: true,
      capacity: true,
    },
    orderBy: {
      name: "asc",
    },
  },
} satisfies Prisma.ClassSelect;

export type AdminClassListItem = Prisma.ClassGetPayload<{
  select: typeof adminClassListSelect;
}>;

export async function findAdminClasses(params: ClassQueryParams) {
  const { page, limit, search, sortOrder = "asc" } = params;

  const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;

  const safeLimit =
    Number.isFinite(limit) && limit > 0 ? Math.min(Math.floor(limit), 100) : 10;

  const skip = (safePage - 1) * safeLimit;

  const where: Prisma.ClassWhereInput = {
    ...(search?.trim() && {
      name: {
        contains: search.trim(),
        mode: "insensitive",
      },
    }),
  };

  const orderBy: Prisma.ClassOrderByWithRelationInput[] = [
    { sortOrder },
    { id: "asc" },
  ];

  const [classes, total] = await prisma.$transaction([
    prisma.class.findMany({
      where,
      select: adminClassListSelect,
      skip,
      take: safeLimit,
      orderBy,
    }),

    prisma.class.count({ where }),
  ]);

  return {
    data: classes,
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit),
    },
  };
}

// Class details for admin

const adminClassDetailsSelect = {
  id: true,
  name: true,
  sortOrder: true,

  sections: {
    select: {
      id: true,
      name: true,
      capacity: true,
    },
    orderBy: {
      name: "asc",
    },
  },

  classSubjects: {
    select: {
      id: true,
      subject: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
    },
    orderBy: {
      subject: {
        name: "asc",
      },
    },
  },
} satisfies Prisma.ClassSelect;

export type AdminClassDetails = Prisma.ClassGetPayload<{
  select: typeof adminClassDetailsSelect;
}>;

export async function findAdminClassDetails(id: string) {
  const academicYear = await prisma.academicYear.findFirst({
    where: {
      isActive: true,
    },
    select: {
      id: true,
      name: true,
    },
  });

  const classDetails = await prisma.class.findUnique({
    where: {
      id,
    },
    select: {
      id: true,
      name: true,
      sortOrder: true,

      sections: {
        select: {
          id: true,
          name: true,
          capacity: true,
        },
        orderBy: {
          name: "asc",
        },
      },

      classSubjects: {
        where: {
          academicYearId: {
            in: academicYear ? [academicYear.id] : [],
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
        },

        orderBy: {
          subject: {
            name: "asc",
          },
        },
      },
    },
  });

  if (!classDetails) {
    return null;
  }

  return {
    class: classDetails,
    academicYear,
  };
}

// -----------------------------------------------------
// GET AVAILABLE SUBJECTS FOR CLASS
// -----------------------------------------------------

export type AvailableSubject = {
  id: string;
  name: string;
  code: string;
};

export async function findAvailableSubjectsForClass(classId: string) {
  const academicYear = await prisma.academicYear.findFirst({
    where: {
      isActive: true,
    },
    select: {
      id: true,
      name: true,
    },
  });

  if (!academicYear) {
    return {
      academicYear: null,
      subjects: [] as AvailableSubject[],
    };
  }

  const subjects = await prisma.subject.findMany({
    where: {
      classSubjects: {
        none: {
          classId,
          academicYearId: academicYear.id,
        },
      },
    },
    select: {
      id: true,
      name: true,
      code: true,
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });

  return {
    academicYear,
    subjects,
  };
}

// -----------------------------------------------------
// CREATE CLASS SUBJECT ASSIGNMENTS
// -----------------------------------------------------

export type CreateClassSubjectAssignmentsResult =
  | { status: "CLASS_NOT_FOUND" }
  | { status: "NO_ACTIVE_ACADEMIC_YEAR" }
  | { status: "INVALID_SUBJECTS" }
  | {
      status: "SUCCESS";
      createdCount: number;
      academicYearName: string;
    };

export async function createClassSubjectAssignments(
  classId: string,
  subjectIds: string[],
): Promise<CreateClassSubjectAssignmentsResult> {
  return prisma.$transaction(async (tx) => {
    const classItem = await tx.class.findUnique({
      where: { id: classId },
      select: { id: true },
    });

    if (!classItem) {
      return { status: "CLASS_NOT_FOUND" };
    }

    const academicYear = await tx.academicYear.findFirst({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
      },
    });

    if (!academicYear) {
      return { status: "NO_ACTIVE_ACADEMIC_YEAR" };
    }

    const subjects = await tx.subject.findMany({
      where: {
        id: {
          in: subjectIds,
        },
      },
      select: {
        id: true,
      },
    });

    if (subjects.length !== subjectIds.length) {
      return { status: "INVALID_SUBJECTS" };
    }

    const result = await tx.classSubject.createMany({
      data: subjectIds.map((subjectId) => ({
        classId,
        subjectId,
        academicYearId: academicYear.id,
      })),
      skipDuplicates: true,
    });

    return {
      status: "SUCCESS",
      createdCount: result.count,
      academicYearName: academicYear.name,
    };
  });
}


// -----------------------------------------------------
// DELETE CLASS SUBJECT ASSIGNMENT
// -----------------------------------------------------

export type DeleteClassSubjectResult =
  | { status: "NOT_FOUND" }
  | { status: "HAS_TEACHER_ASSIGNMENTS" }
  | { status: "USED_IN_EXAMINATION" }
  | { status: "SUCCESS" };

export async function deleteClassSubjectAssignment(
  classSubjectId: string,
  classId: string,
): Promise<DeleteClassSubjectResult> {
  return prisma.$transaction(
    async (tx) => {
      const assignment = await tx.classSubject.findFirst({
        where: {
          id: classSubjectId,
          classId,
        },
        select: {
          id: true,
          academicYearId: true,
          subjectId: true,
          _count: {
            select: {
              assignments: true,
            },
          },
        },
      });

      if (!assignment) {
        return { status: "NOT_FOUND" };
      }

      if (assignment._count.assignments > 0) {
        return { status: "HAS_TEACHER_ASSIGNMENTS" };
      }

      const examinationUsage = await tx.examinationSubject.findFirst({
        where: {
          subjectId: assignment.subjectId,
          examinationClass: {
            is: {
              classId: assignment.id,
              examination: {
                is: {
                  academicYearId: assignment.academicYearId,
                },
              },
            },
          },
        },
        select: {
          id: true,
        },
      });

      if (examinationUsage) {
        return { status: "USED_IN_EXAMINATION" };
      }

      await tx.classSubject.delete({
        where: {
          id: assignment.id,
        },
      });

      return { status: "SUCCESS" };
    },
    {
      isolationLevel: "Serializable",
    },
  );
}

export async function findAdmissionClasses() {
  return prisma.class.findMany({
    select: {
      id: true,
      name: true,
      sortOrder: true,
    },
    orderBy: [
      { sortOrder: "asc" },
      { id: "asc" },
    ],
  });
}