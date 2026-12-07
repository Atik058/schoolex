import { redirect } from "next/navigation"; 

import {
  getAdminSections,
  getAdminSectionSummary,
} from "./section.service";

import type { SectionQueryInput } from "../schemas/section.schema";
import type { User } from "@/generated/prisma/client";

export async function getSectionsForUser(
  user: User,
  params: SectionQueryInput
) {
  switch (user.role) {
    case "ADMIN": {
      const [result, summary] = await Promise.all([
        getAdminSections(params),
        getAdminSectionSummary(),
      ]);

      return {
        role: "ADMIN" as const,
        result,
        summary,
      };
    }

    // Implement when teacher section access is ready.
    case "TEACHER":
      redirect("/unauthorized");

    // Implement when student section access is ready.
    case "STUDENT":
      redirect("/unauthorized");

    // Implement when guardian section access is ready.
    case "GUARDIAN":
      redirect("/unauthorized");

    default:
      redirect("/unauthorized");
  }
}