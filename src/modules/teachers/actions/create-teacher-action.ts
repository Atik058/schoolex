
"use server";

import { clerkClient } from "@clerk/nextjs/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { requireAdmin } from "../../auth/services/authorization.service";
import { createTeacherSchema } from "../schemas/teacher-schema";
import { prisma } from "@/src/lib/prisma";

export type TeacherFormState = {
  success: boolean;
  message: string;
  errors?: Record<string, string[]>;
};

const credentialsSchema = z.object({
  password: z
    .string()
    .min(8, "Password must be at least 8 characters."),
  confirmPassword: z
    .string()
    .min(8, "Please confirm the password."),
});

function getFormString(formData: FormData, name: string): string {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function createUsername(employeeNo: string): string {
  const prefix = employeeNo
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 30);

  return `${prefix || "teacher"}-${randomUUID().slice(0, 8)}`;
}

export async function createTeacherAction(
  _previousState: TeacherFormState,
  formData: FormData,
): Promise<TeacherFormState> {
  let clerkUserId: string | null = null;

  try {
    // Ensure only an admin can create teacher accounts.
    await requireAdmin();

    // Validate teacher profile information.
    const parsed = createTeacherSchema.safeParse({
      employeeNo: getFormString(formData, "employeeNo"),
      firstName: getFormString(formData, "firstName"),
      lastName: getFormString(formData, "lastName"),
      email: getFormString(formData, "email"),
      phone: getFormString(formData, "phone"),
      address: getFormString(formData, "address"),
      joiningDate: getFormString(formData, "joiningDate"),
    });

    if (!parsed.success) {
      return {
        success: false,
        message: "Please correct the teacher information.",
        errors: parsed.error.flatten().fieldErrors,
      };
    }

    // Validate password fields.
    const credentials = credentialsSchema.safeParse({
      password: getFormString(formData, "password"),
      confirmPassword: getFormString(formData, "confirmPassword"),
    });

    if (!credentials.success) {
      return {
        success: false,
        message: "Please correct the password fields.",
        errors: credentials.error.flatten().fieldErrors,
      };
    }

    const { password, confirmPassword } = credentials.data;

    if (password !== confirmPassword) {
      return {
        success: false,
        message: "Passwords do not match.",
        errors: {
          confirmPassword: ["Passwords do not match."],
        },
      };
    }

    const data = parsed.data;
    const email = data.email.trim().toLowerCase();

    // Check duplicate employee number.
    const existingEmployee = await prisma.teacher.findUnique({
      where: {
        employeeNo: data.employeeNo,
      },
      select: {
        id: true,
      },
    });

    if (existingEmployee) {
      return {
        success: false,
        message: "This employee number is already in use.",
      };
    }

    // Check duplicate Schoolex email.
    const existingUser = await prisma.user.findUnique({
      where: {
        email,
      },
      select: {
        id: true,
      },
    });

    if (existingUser) {
      return {
        success: false,
        message: "This email already belongs to a Schoolex account.",
      };
    }

    // Convert date input to a date-only value.
    const joiningDate = data.joiningDate
      ? new Date(`${data.joiningDate}T00:00:00.000Z`)
      : null;

    if (joiningDate && Number.isNaN(joiningDate.getTime())) {
      return {
        success: false,
        message: "Invalid joining date.",
      };
    }

    const client = await clerkClient();

    // Create the teacher's authentication account in Clerk.
    // The email is reserved and remains unverified.
    const clerkUser = await client.users.createUser({
      emailAddress: [email],
      emailAddressIdentificationStatus: ["reserved"],
      password,
      firstName: data.firstName,
      ...(data.lastName
        ? { lastName: data.lastName }
        : {}),
    });

    clerkUserId = clerkUser.id;

    // Create the Schoolex User and Teacher records together.
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: createUsername(data.employeeNo),
          email,
          clerkId: clerkUser.id,
          role: "TEACHER",
          isActive: true,
        },
      });

      await tx.teacher.create({
        data: {
          userId: user.id,
          employeeNo: data.employeeNo,
          firstName: data.firstName,
          lastName: data.lastName || null,
          email,
          phone: data.phone || null,
          address: data.address || null,
          joiningDate,
        },
      });
    });

    return {
      success: true,
      message: "Teacher account created successfully.",
    };
  } catch (error) {
    console.error("Create teacher account failed:", error);

    // If Clerk account creation succeeded but the database
    // transaction failed, attempt to remove the Clerk user.
    if (clerkUserId) {
      try {
        const client = await clerkClient();

        await client.users.deleteUser(clerkUserId);
      } catch (cleanupError) {
        console.error(
          "Failed to clean up Clerk user after database failure:",
          cleanupError,
        );
      }
    }

    return {
      success: false,
      message:
        "Could not create the teacher account. Check the information and try again.",
    };
  }
}
