-- AlterEnum
ALTER TYPE "PaymentGateway" ADD VALUE 'MOCK';

-- AlterTable
ALTER TABLE "AdmissionPayment" ALTER COLUMN "gateway" DROP DEFAULT;
