/*
  Warnings:

  - You are about to drop the `AccountInvitation` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropIndex
DROP INDEX "Subject_name_key";

-- DropTable
DROP TABLE "AccountInvitation";

-- DropEnum
DROP TYPE "AccountInvitationStatus";
