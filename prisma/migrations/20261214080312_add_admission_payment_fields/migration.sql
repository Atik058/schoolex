/*
  Warnings:

  - A unique constraint covering the columns `[validationId]` on the table `AdmissionPayment` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "AdmissionPayment_validationId_key" ON "AdmissionPayment"("validationId");
