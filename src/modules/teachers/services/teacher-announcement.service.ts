import "server-only";

import { z } from "zod";

import {
  findTeacherAnnouncement,
  findTeacherAnnouncements,
} from "../repositories/teacher-announcement.repository";

export async function getTeacherAnnouncementsService(teacherId: string) {
  if (!z.uuid().safeParse(teacherId).success) {
    throw new Error("A valid teacher profile is required.");
  }

  return findTeacherAnnouncements(teacherId, new Date());
}

export async function getTeacherAnnouncementDetailsService(
  teacherId: string,
  announcementId: string,
) {
  if (
    !z.uuid().safeParse(teacherId).success ||
    !z.uuid().safeParse(announcementId).success
  ) {
    return null;
  }

  return findTeacherAnnouncement(
    teacherId,
    announcementId,
    new Date(),
  );
}
