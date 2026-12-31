import "server-only";

import { randomUUID } from "node:crypto";

import { prisma } from "@/src/lib/prisma";
import type {
  Prisma,
  PrismaClient,
} from "@/generated/prisma/client";
import { lockAdmissionApplication } from "./admission-payment-lock.repository";

// -----------------------------------------------------------------------------
// GENERATE GUARDIAN USERNAME
// -----------------------------------------------------------------------------

export async function generateGuardianUsername(
  firstName: string,
  tx: Prisma.TransactionClient,
) {
  const baseUsername = firstName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]/g, "");

  if (!baseUsername) {
    throw new Error("Unable to generate username from guardian name.");
  }

  let username = baseUsername;
  let suffix = 2;

  while (
    await tx.user.findUnique({
      where: { username },
      select: { id: true },
    })
  ) {
    username = `${baseUsername}${suffix}`;
    suffix++;
  }

  return username;
}

// -----------------------------------------------------------------------------
// GENERATE ADMISSION NUMBER
// -----------------------------------------------------------------------------

function generateAdmissionNumber() {
  return `ADM-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

// -----------------------------------------------------------------------------
// FINALIZE ADMISSION AFTER VERIFIED PAYMENT
// -----------------------------------------------------------------------------

export type FinalizeAdmissionInput = {
  paymentId: string;
  applicationId: string;
  providerReference: string;
  providerTransactionId?: string;
  responseCode?: string;
  validationId?: string;
  bankTranId?: string;
};

function isSerializationConflictError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }

  if ("code" in error && error.code === "P2034") {
    return true;
  }

  if ("originalCode" in error && error.originalCode === "40001") {
    return true;
  }

  if ("meta" in error) {
    const meta = error.meta;
    if (
      typeof meta === "object" &&
      meta !== null &&
      "driverAdapterError" in meta &&
      isSerializationConflictError(meta.driverAdapterError)
    ) {
      return true;
    }
  }

  if ("cause" in error) {
    return isSerializationConflictError(error.cause);
  }

  return false;
}

export async function finalizeAdmissionAfterPayment(
  input: FinalizeAdmissionInput,
  repositoryClient: PrismaClient = prisma,
) {
  // Retry serialization conflicts caused by concurrent requests.
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await repositoryClient.$transaction(
        async (tx) => {
          await lockAdmissionApplication(tx, input.applicationId);

          // 1. Find the payment and its application.
          const payment = await tx.admissionPayment.findUnique({
            where: { id: input.paymentId },
            select: {
              id: true,
              applicationId: true,
              gateway: true,
              status: true,
              providerReference: true,
            },
          });

          if (!payment) {
            throw new Error("Admission payment was not found.");
          }

          if (payment.applicationId !== input.applicationId) {
            throw new Error(
              "Payment does not belong to this admission application.",
            );
          }

          if (payment.providerReference !== input.providerReference) {
            throw new Error("Payment provider reference does not match.");
          }

          // 2. Find the admission application.
          const application = await tx.admissionApplication.findUnique({
            where: { id: input.applicationId },
          });

          if (!application) {
            throw new Error("Admission application was not found.");
          }

          // 3. Handle an already-finalized application.
          if (application.status === "PAYMENT_COMPLETED") {
            const existingStudent = await tx.student.findUnique({
              where: {
                admissionApplicationId: application.id,
              },
              select: {
                id: true,
                guardians: {
                  select: {
                    guardianId: true,
                  },
                },
              },
            });

            if (!existingStudent || !application.userId) {
              throw new Error(
                "Completed application is missing its official records.",
              );
            }

            if (payment.status === "PAID") {
              return {
                applicationId: application.id,
                paymentId: payment.id,
                userId: application.userId,
                studentId: existingStudent.id,
                guardianId: existingStudent.guardians[0]?.guardianId ?? null,
                alreadyFinalized: true,
                duplicateCharge: false,
              };
            }

            if (payment.status === "REFUND_PENDING") {
              return {
                applicationId: application.id,
                paymentId: payment.id,
                userId: application.userId,
                studentId: existingStudent.id,
                guardianId: existingStudent.guardians[0]?.guardianId ?? null,
                alreadyFinalized: true,
                duplicateCharge: true,
              };
            }

            if (
              payment.status === "PENDING" ||
              payment.status === "INITIATED" ||
              payment.status === "EXPIRED"
            ) {
              const duplicateUpdate = await tx.admissionPayment.updateMany({
                where: {
                  id: input.paymentId,
                  applicationId: input.applicationId,
                  providerReference: input.providerReference,
                  status: {
                    in: ["PENDING", "INITIATED", "EXPIRED"],
                  },
                },
                data: {
                  status: "REFUND_PENDING",
                  providerTransactionId: input.providerTransactionId,
                  providerResponseCode: input.responseCode,
                  gatewayResponseCode: input.responseCode,
                  paidAt: new Date(),
                  validationId: input.validationId,
                  bankTranId: input.bankTranId,
                  checkoutLastError:
                    "Duplicate verified charge: admission was already finalized by another payment attempt. Manual refund required.",
                },
              });

              if (duplicateUpdate.count !== 1) {
                throw new Error("Unable to record duplicate verified charge.");
              }

              return {
                applicationId: application.id,
                paymentId: payment.id,
                userId: application.userId,
                studentId: existingStudent.id,
                guardianId: existingStudent.guardians[0]?.guardianId ?? null,
                alreadyFinalized: true,
                duplicateCharge: true,
              };
            }

            throw new Error(
              "Completed application received an unexpected payment record status.",
            );
          }

          // 4. The application must have been approved.
          if (application.status !== "APPROVED_AWAITING_PAYMENT") {
            throw new Error("Admission application is not awaiting payment.");
          }

          // 5. Verify the payment state.
          if (
            payment.status !== "PENDING" &&
            payment.status !== "INITIATED" &&
            payment.status !== "EXPIRED" &&
            payment.status !== "PAID"
          ) {
            throw new Error("Payment is not eligible for finalization.");
          }

          // 6. Mark payment as PAID, if it has not already been paid.
          if (payment.status !== "PAID") {
            const paymentUpdate = await tx.admissionPayment.updateMany({
              where: {
                id: input.paymentId,
                applicationId: input.applicationId,
                providerReference: input.providerReference,
                status: {
                  in: ["PENDING", "INITIATED", "EXPIRED"],
                },
              },
              data: {
                status: "PAID",
                providerTransactionId: input.providerTransactionId,
                providerResponseCode: input.responseCode,
                gatewayResponseCode: input.responseCode,
                paidAt: new Date(),
                validationId: input.validationId,
                bankTranId: input.bankTranId,
              },
            });

            if (paymentUpdate.count !== 1) {
              throw new Error("Unable to update the admission payment.");
            }
          }

          // 7. Find or create the official Guardian User.
          let user = await tx.user.findUnique({
            where: {
              clerkId: application.applicantClerkId,
            },
            include: {
              guardian: true,
            },
          });

          if (user && user.role !== "GUARDIAN") {
            throw new Error(
              "The applicant's existing account is not a guardian account.",
            );
          }

          if (!user) {
            const username = await generateGuardianUsername(
              application.guardianFirstName,
              tx,
            );

            user = await tx.user.create({
              data: {
                username,
                email: application.applicantEmail,
                clerkId: application.applicantClerkId,
                role: "GUARDIAN",
                isActive: true,
              },
              include: {
                guardian: true,
              },
            });
          }

          // 8. Find or create the Guardian record.
          let guardian = user.guardian;

          if (!guardian) {
            guardian = await tx.guardian.create({
              data: {
                userId: user.id,
                firstName: application.guardianFirstName,
                lastName: application.guardianLastName,
                phone: application.guardianPhone,
                email: application.applicantEmail,
                address: application.guardianAddress,
                occupation: application.guardianOccupation,
              },
            });
          }

          // 9. Create the Student record.
          const student = await tx.student.create({
            data: {
              admissionNo: generateAdmissionNumber(),
              firstName: application.studentFirstName,
              lastName: application.studentLastName,
              dateOfBirth: application.dateOfBirth,
              gender: application.gender,
              phone: application.studentPhone,
              presentAddress: application.presentAddress,
              permanentAddress: application.permanentAddress,
              admissionDate: new Date(),
              admissionApplicationId: application.id,
            },
          });

          // 10. Link the Student and Guardian.
          await tx.studentGuardian.create({
            data: {
              studentId: student.id,
              guardianId: guardian.id,
              relationship: application.relationship,
              isPrimary: true,
              isEmergencyContact: false,
            },
          });

          // 11. Finalize the admission application.
          const applicationUpdate = await tx.admissionApplication.updateMany({
            where: {
              id: application.id,
              status: "APPROVED_AWAITING_PAYMENT",
              userId: null,
            },
            data: {
              status: "PAYMENT_COMPLETED",
              userId: user.id,
              paidAt: new Date(),
            },
          });

          if (applicationUpdate.count !== 1) {
            throw new Error("Unable to finalize the admission application.");
          }

          // 12. Return the finalized records.
          return {
            applicationId: application.id,
            paymentId: payment.id,
            userId: user.id,
            studentId: student.id,
            guardianId: guardian.id,
            alreadyFinalized: false,
            duplicateCharge: false,
          };
        },
        {
          isolationLevel: "Serializable",
        },
      );
    } catch (error) {
      if (isSerializationConflictError(error) && attempt < 3) {
        continue;
      }

      throw error;
    }
  }

  throw new Error("Unable to finalize admission after multiple attempts.");
}
