import { prisma } from "@/src/lib/prisma";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  let event;

  try {
    event = await verifyWebhook(req);
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 400 },
    );
  }

  if (event.type !== "user.created") {
    return NextResponse.json({ received: true });
  }

  const clerkUser = event.data as {
    id: string;
    email_addresses: {
      email_address: string;
      id: string;
    }[];
    primary_email_address_id: string | null;
    public_metadata?: {
      schoolexInvitationId?: string;
    };
  };

  const invitationId = clerkUser.public_metadata?.schoolexInvitationId;

  // Ignore users who were not invited through Schoolex.
  if (!invitationId) {
    return NextResponse.json({ received: true });
  }

  const primaryEmail = clerkUser.email_addresses.find(
    (email) => email.id === clerkUser.primary_email_address_id,
  )?.email_address;

  if (!primaryEmail) {
    return NextResponse.json(
      { error: "Primary email not found" },
      { status: 400 },
    );
  }

  const email = primaryEmail.toLowerCase();

  try {
    await prisma.$transaction(async (tx) => {
      // Idempotency: Clerk may retry webhook delivery.
      const existingUser = await tx.user.findUnique({
        where: { clerkId: clerkUser.id },
      });

      if (existingUser) {
        return;
      }

      const invitation = await tx.accountInvitation.findUnique({
        where: { id: invitationId },
      });

      if (!invitation || invitation.status !== "PENDING") {
        throw new Error("Invitation is invalid or no longer pending.");
      }

      if (invitation.email.toLowerCase() !== email) {
        throw new Error("Invitation email does not match.");
      }

      const username =
        `${invitation.role.toLowerCase()}_` +
        invitation.profileId.replaceAll("-", "");

      const user = await tx.user.create({
        data: {
          username,
          email,
          clerkId: clerkUser.id,
          role: invitation.role,
          isActive: true,
        },
      });

      let connected = false;

      if (invitation.profileType === "TEACHER") {
        const result = await tx.teacher.updateMany({
          where: {
            id: invitation.profileId,
            userId: null,
          },
          data: {
            userId: user.id,
          },
        });

        connected = result.count === 1;
      }

      if (invitation.profileType === "STUDENT") {
        const result = await tx.student.updateMany({
          where: {
            id: invitation.profileId,
            userId: null,
          },
          data: {
            userId: user.id,
          },
        });

        connected = result.count === 1;
      }

      if (invitation.profileType === "GUARDIAN") {
        const result = await tx.guardian.updateMany({
          where: {
            id: invitation.profileId,
            userId: null,
          },
          data: {
            userId: user.id,
          },
        });

        connected = result.count === 1;
      }

      if (!connected) {
        throw new Error("Could not connect account to profile.");
      }

      await tx.accountInvitation.update({
        where: { id: invitation.id },
        data: {
          status: "ACCEPTED",
          acceptedAt: new Date(),
        },
      });
    });

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Clerk webhook processing failed:", error);

    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 },
    );
  }
}
