
import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import { randomUUID } from "node:crypto";

import type { CreateTeacherInput } from "../schemas/teacher-schema";
import { createTeacherRecords } from "../repositories/teacher.repository";

function createUsername(employeeNo: string): string {
  const prefix = employeeNo
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 30);

  return `${prefix || "teacher"}-${randomUUID().slice(0, 8)}`;
}

export async function createTeacherAccount(
  data: CreateTeacherInput,
  password: string,
) {
  const email = data.email.trim().toLowerCase();

  let clerkUserId: string | null = null;

  try {
    const client = await clerkClient();

    const clerkUser = await client.users.createUser({
      emailAddress: [email],
      emailAddressIdentificationStatus: ["reserved"],
      password,
      firstName: data.firstName,
      ...(data.lastName ? { lastName: data.lastName } : {}),
    });

    clerkUserId = clerkUser.id;

    await createTeacherRecords({
      data: {
        ...data,
        email,
      },
      clerkId: clerkUser.id,
      username: createUsername(data.employeeNo),
    });
  } catch (error) {
    if (clerkUserId) {
      try {
        const client = await clerkClient();
        await client.users.deleteUser(clerkUserId);
      } catch (cleanupError) {
        console.error("Clerk cleanup failed:", cleanupError);
      }
    }

    throw error;
  }
}
