import "server-only";

import { redirect } from "next/navigation";
import { UserRole } from "@/generated/prisma/client";
import { getCurrentUser } from "./auth.service";
import { auth } from "@clerk/nextjs/server";

export async function requireRole(
  allowedRoles: UserRole[]
) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/sign-in");
  }

  if (!allowedRoles.includes(user.role)) {
    redirect("/unauthorized");
  }

  return user;
}

export async function requireAdmin() {
  return requireRole([UserRole.ADMIN]);
}

export async function requireTeacher() {
  const user = await requireRole([UserRole.TEACHER]);
  const teacher = user.teacher;

  if (!teacher) {
    redirect("/unauthorized");
  }

  return { ...user, teacher };
}

export async function requireAuthenticatedClerkUser() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  return userId;
}