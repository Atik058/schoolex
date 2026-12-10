import "server-only";
import {
  findAdminClasses,
  findAdminClassDetails,
  findAvailableSubjectsForClass,
} from "../repositories/class.repository";

import type { ClassQueryParams } from "../types/class-query-params";

export async function getAdminClasses(params: ClassQueryParams) {
  return findAdminClasses(params);
}

export async function getAdminClassDetails(id: string) {
  return findAdminClassDetails(id);
}

export async function getAdminAvailableSubjects(classId: string) {
  return findAvailableSubjectsForClass(classId);
}