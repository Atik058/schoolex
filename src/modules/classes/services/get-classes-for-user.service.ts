
import { getAdminClasses } from "./admin-class.service";
// import { getTeacherClasses } from "./teacher-class.service";
// import { getStudentClass } from "./student-class.service";

import type { ClassQueryParams } from "../types/class-query-params";

export async function getClassesForUser(
  user: {
    id: string;
    role: string;
  },
  params: ClassQueryParams,
) {
  switch (user.role) {
    case "ADMIN":
      return getAdminClasses(params);

    // case "TEACHER":
    //   return getTeacherClasses(user.id, params);

    // case "STUDENT":
    //   return getStudentClass(user.id);

    default:
      throw new Error("UNAUTHORIZED");
  }
}
