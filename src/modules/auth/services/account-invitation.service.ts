import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import type { CreateAccountInvitationInput } from "../schemas/account-invitation.schema";
import { prisma } from "@/src/lib/prisma";

export async function createAccountInvitation(
  input: CreateAccountInvitationInput,
  createdById: string,
) {
  const email = input.email.trim().toLowerCase();

  // Ensure role and profile type match.
  if (input.role !== input.profileType) {
    throw new Error("Role and profile type do not match.");
  }

  // Check that the profile exists and is not already connected.
  if (input.profileType === "TEACHER") {
    const profile = await prisma.teacher.findUnique({
      where: { id: input.profileId },
      select: { id: true, userId: true },
    });

    if (!profile || profile.userId) {
      throw new Error("Teacher profile does not exist or already has an account.");
    }
  }

  if (input.profileType === "STUDENT") {
    const profile = await prisma.student.findUnique({
      where: { id: input.profileId },
      select: { id: true, userId: true },
    });

    if (!profile || profile.userId) {
      throw new Error("Student profile does not exist or already has an account.");
    }
  }

  if (input.profileType === "GUARDIAN") {
    const profile = await prisma.guardian.findUnique({
      where: { id: input.profileId },
      select: { id: true, userId: true },
    });

    if (!profile || profile.userId) {
      throw new Error("Guardian profile does not exist or already has an account.");
    }
  }

  // Prevent duplicate Schoolex accounts.
  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser) {
    throw new Error("An account with this email already exists.");
  }

  // Create the Schoolex invitation record first.
  const invitationRecord = await prisma.accountInvitation.create({
    data: {
      email,
      role: input.role,
      profileType: input.profileType,
      profileId: input.profileId,
      createdById,
    },
  });

  try {
    // Send the invitation through Clerk.
    const client = await clerkClient();

    const clerkInvitation =
      await client.invitations.createInvitation({
        emailAddress: email,
        publicMetadata: {
          schoolexInvitationId: invitationRecord.id,
        },
      });

    // Save Clerk's invitation ID.
    await prisma.accountInvitation.update({
      where: { id: invitationRecord.id },
      data: {
        clerkInvitationId: clerkInvitation.id,
      },
    });

    return invitationRecord;
  } catch (error) {
    await prisma.accountInvitation.update({
      where: { id: invitationRecord.id },
      data: {
        status: "FAILED",
      },
    });

    throw error;
  }
}