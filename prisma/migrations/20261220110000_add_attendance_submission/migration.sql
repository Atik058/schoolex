-- AlterEnum
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "Attendance"
        WHERE "status"::text IN ('LATE', 'EXCUSED')
    ) THEN
        RAISE EXCEPTION 'Cannot remove LATE or EXCUSED attendance statuses because historical attendance rows use them';
    END IF;
END $$;

BEGIN;
CREATE TYPE "AttendanceStatus_new" AS ENUM ('PRESENT', 'ABSENT');
ALTER TABLE "Attendance" ALTER COLUMN "status" TYPE "AttendanceStatus_new" USING ("status"::text::"AttendanceStatus_new");
ALTER TYPE "AttendanceStatus" RENAME TO "AttendanceStatus_old";
ALTER TYPE "AttendanceStatus_new" RENAME TO "AttendanceStatus";
DROP TYPE "public"."AttendanceStatus_old";
COMMIT;

-- AlterTable
ALTER TABLE "Attendance" ADD COLUMN     "submissionId" UUID;

-- CreateTable
CREATE TABLE "AttendanceSubmission" (
    "id" UUID NOT NULL,
    "academicYearId" UUID NOT NULL,
    "sectionId" UUID NOT NULL,
    "attendanceDate" DATE NOT NULL,
    "submittedByTeacherId" UUID NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AttendanceSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AttendanceSubmission_sectionId_attendanceDate_idx" ON "AttendanceSubmission"("sectionId", "attendanceDate");

-- CreateIndex
CREATE INDEX "AttendanceSubmission_submittedByTeacherId_idx" ON "AttendanceSubmission"("submittedByTeacherId");

-- CreateIndex
CREATE UNIQUE INDEX "AttendanceSubmission_academicYearId_sectionId_attendanceDat_key" ON "AttendanceSubmission"("academicYearId", "sectionId", "attendanceDate");

-- CreateIndex
CREATE INDEX "Attendance_submissionId_idx" ON "Attendance"("submissionId");

-- AddForeignKey
ALTER TABLE "AttendanceSubmission" ADD CONSTRAINT "AttendanceSubmission_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "AcademicYear"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceSubmission" ADD CONSTRAINT "AttendanceSubmission_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceSubmission" ADD CONSTRAINT "AttendanceSubmission_submittedByTeacherId_fkey" FOREIGN KEY ("submittedByTeacherId") REFERENCES "Teacher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "AttendanceSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
