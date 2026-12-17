/*
  Warnings:

  - A unique constraint covering the columns `[providerReference]` on the table `AdmissionPayment` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[providerSessionId]` on the table `AdmissionPayment` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[providerTransactionId]` on the table `AdmissionPayment` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "AdmissionPayment" ADD COLUMN     "checkoutUrl" TEXT,
ADD COLUMN     "providerReference" VARCHAR(255),
ADD COLUMN     "providerResponseCode" VARCHAR(100),
ADD COLUMN     "providerSessionId" VARCHAR(255),
ADD COLUMN     "providerTransactionId" VARCHAR(100);

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionPayment_providerReference_key" ON "AdmissionPayment"("providerReference");

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionPayment_providerSessionId_key" ON "AdmissionPayment"("providerSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionPayment_providerTransactionId_key" ON "AdmissionPayment"("providerTransactionId");
