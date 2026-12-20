import "server-only";

import type { Prisma } from "@/generated/prisma/browser";
import { prisma } from "@/src/lib/prisma";

function visibleTeacherAnnouncementWhere(
  teacherId: string,
  now: Date,
): Prisma.AnnouncementWhereInput {
  return {
    isPublished: true,
    publishedAt: { not: null, lte: now },
    AND: [
      {
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      {
        OR: [
          { roleAudiences: { some: { role: "TEACHER" } } },
          {
            classAudiences: {
              some: {
                section: {
                  assignments: {
                    some: { teacherId },
                  },
                },
              },
            },
          },
        ],
      },
    ],
  };
}

const teacherAnnouncementSelect = {
  id: true,
  title: true,
  content: true,
  publishedAt: true,
} satisfies Prisma.AnnouncementSelect;

export type TeacherAnnouncement = Prisma.AnnouncementGetPayload<{
  select: typeof teacherAnnouncementSelect;
}>;

export async function findTeacherAnnouncements(
  teacherId: string,
  now: Date,
) {
  return prisma.announcement.findMany({
    where: visibleTeacherAnnouncementWhere(teacherId, now),
    select: teacherAnnouncementSelect,
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
  });
}

export async function findTeacherAnnouncement(
  teacherId: string,
  announcementId: string,
  now: Date,
) {
  return prisma.announcement.findFirst({
    where: {
      id: announcementId,
      ...visibleTeacherAnnouncementWhere(teacherId, now),
    },
    select: teacherAnnouncementSelect,
  });
}
