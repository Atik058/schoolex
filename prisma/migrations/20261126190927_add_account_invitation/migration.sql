-- CreateEnum
CREATE TYPE "AccountInvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED', 'FAILED');

-- CreateEnum
CREATE TYPE "AccountProfileType" AS ENUM ('TEACHER', 'STUDENT', 'GUARDIAN');

-- CreateTable
CREATE TABLE "AccountInvitation" (
    "id" UUID NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL,
    "profileType" "AccountProfileType" NOT NULL,
    "profileId" UUID NOT NULL,
    "clerkInvitationId" TEXT,
    "status" "AccountInvitationStatus" NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccountInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AccountInvitation_clerkInvitationId_key" ON "AccountInvitation"("clerkInvitationId");

-- CreateIndex
CREATE INDEX "AccountInvitation_email_idx" ON "AccountInvitation"("email");

-- CreateIndex
CREATE INDEX "AccountInvitation_status_idx" ON "AccountInvitation"("status");

-- CreateIndex
CREATE INDEX "AccountInvitation_profileType_profileId_idx" ON "AccountInvitation"("profileType", "profileId");
