
import { redirect } from "next/navigation";

import {
  getAdminSubjects,
  getAdminSubjectSummary,
} from "./subject.service";

import type { SubjectQueryInput } from "../schemas/subject.schema";
import type { User } from "@/generated/prisma/client";

// -----------------------------------------------------------------------------
// Get Subjects For User
// -----------------------------------------------------------------------------

export async function getSubjectsForUser(
  user: User,
  params: SubjectQueryInput,
) {
  switch (user.role) {
    case "ADMIN": {
      const [result, summary] = await Promise.all([
        getAdminSubjects(params),
        getAdminSubjectSummary(),
      ]);

      return {
        role: "ADMIN" as const,
        result,
        summary,
      };
    }

    // Subject management is currently admin-only.
    case "TEACHER":
      redirect("/unauthorized");

    case "STUDENT":
      redirect("/unauthorized");

    case "GUARDIAN":
      redirect("/unauthorized");

    default:
      redirect("/unauthorized");
  }
}
