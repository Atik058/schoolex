/*
  Warnings:

  - A unique constraint covering the columns `[admissionApplicationId]` on the table `Student` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "AdmissionApplicationStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED_AWAITING_PAYMENT', 'PAYMENT_COMPLETED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AdmissionDocumentType" AS ENUM ('STUDENT_PHOTO', 'SUPPORTING_DOCUMENT');

-- CreateEnum
CREATE TYPE "AdmissionPaymentStatus" AS ENUM ('PENDING', 'INITIATED', 'PAID', 'FAILED', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED');

-- CreateEnum
CREATE TYPE "PaymentGateway" AS ENUM ('SSLCOMMERZ');

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "admissionApplicationId" UUID;

-- CreateTable
CREATE TABLE "AdmissionApplication" (
    "id" UUID NOT NULL,
    "applicantClerkId" TEXT NOT NULL,
    "applicantEmail" VARCHAR(255),
    "requestedClassId" UUID NOT NULL,
    "studentFirstName" VARCHAR(100) NOT NULL,
    "studentLastName" VARCHAR(100),
    "dateOfBirth" DATE NOT NULL,
    "gender" "Gender" NOT NULL,
    "studentPhone" VARCHAR(20),
    "presentAddress" TEXT NOT NULL,
    "permanentAddress" TEXT,
    "previousSchool" VARCHAR(200),
    "previousClass" VARCHAR(100),
    "guardianFirstName" VARCHAR(100) NOT NULL,
    "guardianLastName" VARCHAR(100),
    "relationship" VARCHAR(50) NOT NULL,
    "guardianPhone" VARCHAR(20) NOT NULL,
    "guardianOccupation" VARCHAR(100),
    "guardianAddress" TEXT,
    "status" "AdmissionApplicationStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMP(3),
    "rejectionReason" TEXT,
    "adminNotes" TEXT,
    "admissionFee" DECIMAL(10,2) NOT NULL DEFAULT 600.00,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'BDT',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "studentId" UUID,
    "userId" UUID,

    CONSTRAINT "AdmissionApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdmissionDocument" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "type" "AdmissionDocumentType" NOT NULL,
    "originalName" VARCHAR(255) NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mimeType" VARCHAR(100) NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdmissionDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdmissionPayment" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "gateway" "PaymentGateway" NOT NULL DEFAULT 'SSLCOMMERZ',
    "status" "AdmissionPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'BDT',
    "transactionId" VARCHAR(100),
    "sessionKey" VARCHAR(255),
    "validationId" VARCHAR(100),
    "bankTranId" VARCHAR(100),
    "initiatedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "refundReference" VARCHAR(100),
    "refundAmount" DECIMAL(10,2),
    "refundedAt" TIMESTAMP(3),
    "gatewayResponseCode" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdmissionPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdmissionApplication_applicantClerkId_status_idx" ON "AdmissionApplication"("applicantClerkId", "status");

-- CreateIndex
CREATE INDEX "AdmissionApplication_status_submittedAt_idx" ON "AdmissionApplication"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "AdmissionApplication_requestedClassId_idx" ON "AdmissionApplication"("requestedClassId");

-- CreateIndex
CREATE INDEX "AdmissionApplication_reviewedById_idx" ON "AdmissionApplication"("reviewedById");

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionDocument_storagePath_key" ON "AdmissionDocument"("storagePath");

-- CreateIndex
CREATE INDEX "AdmissionDocument_applicationId_type_idx" ON "AdmissionDocument"("applicationId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionPayment_transactionId_key" ON "AdmissionPayment"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionPayment_sessionKey_key" ON "AdmissionPayment"("sessionKey");

-- CreateIndex
CREATE INDEX "AdmissionPayment_applicationId_status_idx" ON "AdmissionPayment"("applicationId", "status");

-- CreateIndex
CREATE INDEX "AdmissionPayment_status_createdAt_idx" ON "AdmissionPayment"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Student_admissionApplicationId_key" ON "Student"("admissionApplicationId");

-- AddForeignKey
ALTER TABLE "Student" ADD CONSTRAINT "Student_admissionApplicationId_fkey" FOREIGN KEY ("admissionApplicationId") REFERENCES "AdmissionApplication"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionApplication" ADD CONSTRAINT "AdmissionApplication_requestedClassId_fkey" FOREIGN KEY ("requestedClassId") REFERENCES "Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionApplication" ADD CONSTRAINT "AdmissionApplication_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionApplication" ADD CONSTRAINT "AdmissionApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionDocument" ADD CONSTRAINT "AdmissionDocument_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "AdmissionApplication"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmissionPayment" ADD CONSTRAINT "AdmissionPayment_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "AdmissionApplication"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "AdmissionApplication_one_active_per_applicant"
ON "AdmissionApplication" ("applicantClerkId")
WHERE "status" IN (
  'PENDING_REVIEW',
  'APPROVED_AWAITING_PAYMENT'
);