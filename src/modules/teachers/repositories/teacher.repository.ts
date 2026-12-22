
import "server-only";

import type { Prisma } from "@/generated/prisma/browser";
import { prisma } from "@/src/lib/prisma";
import type {
  CreateTeacherInput,
  UpdateTeacherProfileInput,
} from "../schemas/teacher-schema";

const teacherDetailsSelect = {
  id: true,
  employeeNo: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  address: true,
  joiningDate: true,
  isActive: true,
  user: {
    select: {
      email: true,
      role: true,
      isActive: true,
    },
  },
  assignments: {
    select: {
      id: true,
      classSubject: {
        select: {
          academicYear: {
            select: {
              name: true,
              isActive: true,
            },
          },
          subject: {
            select: {
              name: true,
              code: true,
            },
          },
        },
      },
      section: {
        select: {
          name: true,
          class: {
            select: {
              name: true,
            },
          },
        },
      },
    },
    orderBy: [
      { classSubject: { academicYear: { startDate: "desc" } } },
      { id: "asc" },
    ],
  },
} satisfies Prisma.TeacherSelect;

export type AdminTeacherDetails = Prisma.TeacherGetPayload<{
  select: typeof teacherDetailsSelect;
}>;

const teacherPortalProfileSelect = {
  id: true,
  employeeNo: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  address: true,
  joiningDate: true,
  isActive: true,
  user: {
    select: {
      email: true,
      role: true,
      isActive: true,
    },
  },
} satisfies Prisma.TeacherSelect;

const teacherAssignmentSelect = {
  id: true,
  classSubject: {
    select: {
      academicYear: {
        select: {
          id: true,
          name: true,
          isActive: true,
          startDate: true,
          endDate: true,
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
} satisfies Prisma.TeacherAssignmentSelect;

export type TeacherPortalProfile = Prisma.TeacherGetPayload<{
  select: typeof teacherPortalProfileSelect;
}>;

export type TeacherTeachingAssignment =
  Prisma.TeacherAssignmentGetPayload<{
    select: typeof teacherAssignmentSelect;
  }>;

type CreateTeacherRecordsInput = {
  data: CreateTeacherInput;
  clerkId: string;
  username: string;
};

export async function createTeacherRecords({
  data,
  clerkId,
  username,
}: CreateTeacherRecordsInput) {
  const joiningDate = data.joiningDate
    ? new Date(`${data.joiningDate}T00:00:00.000Z`)
    : null;

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username,
        email: data.email,
        clerkId,
        role: "TEACHER",
        isActive: true,
      },
    });

    const teacher = await tx.teacher.create({
      data: {
        userId: user.id,
        employeeNo: data.employeeNo,
        firstName: data.firstName,
        lastName: data.lastName || null,
        email: data.email,
        phone: data.phone || null,
        address: data.address || null,
        joiningDate,
      },
    });

    return { user, teacher };
  });
}


export async function getTeachers() {
  return prisma.teacher.findMany({
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      employeeNo: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      isActive: true,
      joiningDate: true,
    },
  });
}

export async function getActiveTeachersForAssignment() {
  return prisma.teacher.findMany({
    where: {
      isActive: true,
    },
    orderBy: [{ employeeNo: "asc" }, { id: "asc" }],
    select: {
      id: true,
      employeeNo: true,
      firstName: true,
      lastName: true,
    },
  });
}

export async function getTeacherDetails(id: string) {
  return prisma.teacher.findUnique({
    where: { id },
    select: teacherDetailsSelect,
  });
}

export async function updateTeacherProfile(
  data: UpdateTeacherProfileInput,
) {
  const { id, ...profile } = data;

  return prisma.teacher.update({
    where: { id },
    data: profile,
    select: { id: true },
  });
}

export async function setTeacherActiveStatus(
  id: string,
  isActive: boolean,
) {
  return prisma.$transaction(async (tx) => {
    const teacher = await tx.teacher.findUnique({
      where: { id },
      select: { id: true, userId: true },
    });

    if (!teacher) {
      return null;
    }

    await tx.teacher.update({
      where: { id },
      data: { isActive },
    });

    if (teacher.userId) {
      await tx.user.update({
        where: { id: teacher.userId },
        data: { isActive },
      });
    }

    return { id: teacher.id, isActive };
  });
}

export async function getTeacherPortalProfile(id: string) {
  return prisma.teacher.findUnique({
    where: { id },
    select: teacherPortalProfileSelect,
  });
}

export async function getTeacherAcademicYears(id: string) {
  const [assignedYears, activeYears] = await prisma.$transaction([
    prisma.academicYear.findMany({
      where: {
        classSubjects: {
          some: {
            assignments: {
              some: { teacherId: id },
            },
          },
        },
      },
      select: {
        id: true,
        name: true,
        isActive: true,
        startDate: true,
        endDate: true,
      },
      orderBy: [{ startDate: "desc" }, { id: "asc" }],
    }),
    prisma.academicYear.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        isActive: true,
        startDate: true,
        endDate: true,
      },
      orderBy: [{ startDate: "desc" }, { id: "asc" }],
    }),
  ]);

  return { assignedYears, activeYears };
}

export async function getTeacherAssignments(
  teacherId: string,
  academicYearId: string,
) {
  return prisma.teacherAssignment.findMany({
    where: {
      teacherId,
      classSubject: { academicYearId },
    },
    select: teacherAssignmentSelect,
    orderBy: [
      { section: { class: { sortOrder: "asc" } } },
      { section: { name: "asc" } },
      { classSubject: { subject: { name: "asc" } } },
      { id: "asc" },
    ],
  });
}

