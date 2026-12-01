
import "server-only";

import { prisma } from "@/src/lib/prisma";
import type { CreateTeacherInput } from "../schemas/teacher-schema";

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

