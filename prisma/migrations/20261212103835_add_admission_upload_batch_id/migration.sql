/*
  Warnings:

  - You are about to drop the column `studentId` on the `AdmissionApplication` table. All the data in the column will be lost.
  - You are about to drop the column `address` on the `Student` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[uploadBatchId]` on the table `AdmissionApplication` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `uploadBatchId` to the `AdmissionApplication` table without a default value. This is not possible if the table is not empty.
  - Added the required column `presentAddress` to the `Student` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "AdmissionApplication" DROP COLUMN "studentId",
ADD COLUMN     "uploadBatchId" UUID NOT NULL;

-- AlterTable
ALTER TABLE "Student" DROP COLUMN "address",
ADD COLUMN     "permanentAddress" TEXT,
ADD COLUMN     "presentAddress" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionApplication_uploadBatchId_key" ON "AdmissionApplication"("uploadBatchId");
