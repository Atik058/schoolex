import "server-only";
import { redirect } from "next/navigation";

import { getAdminClasses } from "./admin-class.service";

import type { ClassQueryInput } from "../schemas/class.schema";
import type { User } from "@/generated/prisma/client";

export async function getClassesForUser(
  user: User,
  params: ClassQueryInput,
) {
  switch (user.role) {
    case "ADMIN": {
      const result = await getAdminClasses(params);

      return {
        role: "ADMIN" as const,
        result,
      };
    }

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