
import { findAdminClasses } from "../repositories/roleBased.repository";
import type { ClassQueryParams } from "../types/class-query-params";

export async function getAdminClasses(params: ClassQueryParams) {
  return findAdminClasses(params);
}
