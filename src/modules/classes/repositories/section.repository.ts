
import { prisma } from "@/src/lib/prisma";

export async function findClassById(classId: string) {
  return prisma.class.findUnique({
    where: { id: classId },
    select: { id: true },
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
    select: { id: true },
  });
}

export async function createSection(data: {
  classId: string;
  name: string;
  capacity: number | null;
}) {
  return prisma.section.create({
    data,
  });
}
