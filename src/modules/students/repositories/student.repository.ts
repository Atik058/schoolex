import "server-only";

import type { Prisma } from "@/generated/prisma/browser";
import { prisma } from "@/src/lib/prisma";
import type {
  StudentGuardianInput,
  StudentQueryInput,
  UpdateStudentInput,
} from "../schemas/student.schema";

const studentListSelect = {
  id: true,
  admissionNo: true,
  firstName: true,
  lastName: true,
  gender: true,
  admissionDate: true,
  admissionApplication: {
    select: {
      documents: {
        where: { type: "STUDENT_PHOTO" },
        select: {
          storagePath: true,
        },
        take: 1,
      },
    },
  },
  enrollments: {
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
    where: {},
    take: 1,
  },
} satisfies Prisma.StudentSelect;

const studentDetailsSelect = {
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
      id: true,
      submittedAt: true,
      requestedClass: {
        select: { name: true },
      },
      documents: {
        where: { type: "STUDENT_PHOTO" },
        select: { storagePath: true },
        take: 1,
      },
    },
  },
  guardians: {
    select: {
      relationship: true,
      isPrimary: true,
      isEmergencyContact: true,
      guardian: {
        select: {
          id: true,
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
              id: true,
              name: true,
            },
          },
        },
      },
    },
    orderBy: [{ academicYear: { startDate: "desc" } }, { id: "asc" }],
  },
} satisfies Prisma.StudentSelect;

export type StudentDirectoryItem = Prisma.StudentGetPayload<{
  select: typeof studentListSelect;
}>;

export type StudentDetails = Prisma.StudentGetPayload<{
  select: typeof studentDetailsSelect;
}>;

const guardianStudentListSelect = {
  id: true,
  admissionNo: true,
  firstName: true,
  lastName: true,
  admissionApplication: {
    select: {
      documents: {
        where: { type: "STUDENT_PHOTO" as const },
        select: { storagePath: true },
        take: 1,
      },
    },
  },
  enrollments: {
    select: {
      academicYear: {
        select: {
          id: true,
          name: true,
        },
      },
      section: {
        select: {
          name: true,
          class: {
            select: { name: true },
          },
        },
      },
    },
  },
} satisfies Prisma.StudentSelect;

const guardianStudentDetailsSelect = {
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
        where: { type: "STUDENT_PHOTO" as const },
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
          name: true,
          class: {
            select: { name: true },
          },
        },
      },
    },
    orderBy: [{ academicYear: { startDate: "desc" } }, { id: "asc" }],
  },
} satisfies Prisma.StudentSelect;

export type GuardianStudentListItem = Prisma.StudentGetPayload<{
  select: typeof guardianStudentListSelect;
}>;

export type GuardianStudentDetails = Prisma.StudentGetPayload<{
  select: typeof guardianStudentDetailsSelect;
}>;

export async function findGuardianByUserId(userId: string) {
  return prisma.guardian.findUnique({
    where: { userId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      address: true,
      occupation: true,
    },
  });
}

export async function findActiveAcademicYears() {
  return prisma.academicYear.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
    },
  });
}

export async function findGuardianStudents(
  guardianId: string,
  activeAcademicYearId: string,
) {
  return prisma.student.findMany({
    where: {
      guardians: {
        some: { guardianId },
      },
    },
    select: {
      ...guardianStudentListSelect,
      enrollments: {
        ...guardianStudentListSelect.enrollments,
        where: { academicYearId: activeAcademicYearId },
        take: 1,
      },
    },
    orderBy: [
      { firstName: "asc" },
      { lastName: "asc" },
      { admissionNo: "asc" },
    ],
  });
}

export async function findGuardianStudentDetails(
  guardianId: string,
  studentId: string,
) {
  return prisma.student.findFirst({
    where: {
      id: studentId,
      guardians: {
        some: { guardianId },
      },
    },
    select: guardianStudentDetailsSelect,
  });
}

export async function findStudentDirectoryOptions() {
  const [academicYears, classes] = await prisma.$transaction([
    prisma.academicYear.findMany({
      select: { id: true, name: true, isActive: true },
      orderBy: [{ startDate: "desc" }, { id: "asc" }],
    }),
    prisma.class.findMany({
      select: {
        id: true,
        name: true,
        sortOrder: true,
        sections: {
          select: { id: true, name: true },
          orderBy: [{ name: "asc" }, { id: "asc" }],
        },
      },
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    }),
  ]);

  return { academicYears, classes };
}

export async function findStudentDirectory({
  page,
  limit,
  search,
  academicYearId,
  classId,
  sectionId,
  sortBy,
  sortOrder,
}: StudentQueryInput) {
  const skip = (page - 1) * limit;
  const searchTerms = search?.trim().split(/\s+/).filter(Boolean) ?? [];
  const enrollmentWhere: Prisma.EnrollmentWhereInput = {
    ...(academicYearId ? { academicYearId } : {}),
    ...(classId || sectionId
      ? {
          section: {
            is: {
              ...(classId ? { classId } : {}),
              ...(sectionId ? { id: sectionId } : {}),
            },
          },
        }
      : {}),
  };

  const where: Prisma.StudentWhereInput = {
    ...(searchTerms.length > 0 && {
      AND: searchTerms.map((term) => ({
        OR: [
          { firstName: { contains: term, mode: "insensitive" } },
          { lastName: { contains: term, mode: "insensitive" } },
          { admissionNo: { contains: term, mode: "insensitive" } },
        ],
      })),
    }),
    ...((classId || sectionId) && {
      enrollments: {
        some: enrollmentWhere,
      },
    }),
  };

  const orderBy: Prisma.StudentOrderByWithRelationInput[] =
    sortBy === "name"
      ? [
          { firstName: sortOrder },
          { lastName: sortOrder },
          { admissionNo: "asc" },
          { id: "asc" },
        ]
      : sortBy === "admissionNo"
        ? [{ admissionNo: sortOrder }, { id: "asc" }]
        : [{ admissionDate: sortOrder }, { admissionNo: "asc" }, { id: "asc" }];

  const [students, total] = await prisma.$transaction([
    prisma.student.findMany({
      where,
      select: {
        ...studentListSelect,
        enrollments: {
          ...studentListSelect.enrollments,
          where: academicYearId ? { academicYearId } : {},
          orderBy: [{ academicYear: { startDate: "desc" } }, { id: "asc" }],
        },
      },
      skip,
      take: limit,
      orderBy,
    }),
    prisma.student.count({ where }),
  ]);

  return {
    data: students,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function findStudentDetails(id: string) {
  return prisma.student.findUnique({
    where: { id },
    select: studentDetailsSelect,
  });
}

export async function updateStudent(data: UpdateStudentInput) {
  const { id, ...studentData } = data;
  return prisma.student.update({
    where: { id },
    data: studentData,
    select: { id: true },
  });
}

export async function findGuardianOptions(studentId: string, search: string) {
  return prisma.guardian.findMany({
    where: {
      students: {
        none: { studentId },
      },
      OR: [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
    },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }, { id: "asc" }],
    take: 10,
  });
}

export async function findGuardian(id: string) {
  return prisma.guardian.findUnique({
    where: { id },
    select: { id: true },
  });
}

export async function findStudent(id: string) {
  return prisma.student.findUnique({
    where: { id },
    select: { id: true },
  });
}

export async function createStudentGuardian(data: StudentGuardianInput) {
  return prisma.studentGuardian.create({
    data: {
      studentId: data.studentId,
      guardianId: data.guardianId,
      relationship: data.relationship || null,
      isPrimary: data.isPrimary,
      isEmergencyContact: data.isEmergencyContact,
    },
  });
}

export async function updateStudentGuardian(data: StudentGuardianInput) {
  return prisma.studentGuardian.update({
    where: {
      studentId_guardianId: {
        studentId: data.studentId,
        guardianId: data.guardianId,
      },
    },
    data: {
      relationship: data.relationship || null,
      isPrimary: data.isPrimary,
      isEmergencyContact: data.isEmergencyContact,
    },
  });
}

export async function deleteStudentGuardian(
  studentId: string,
  guardianId: string,
) {
  return prisma.studentGuardian.deleteMany({
    where: { studentId, guardianId },
  });
}
