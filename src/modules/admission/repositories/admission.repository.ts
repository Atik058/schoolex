
import "server-only";

import { prisma } from "@/src/lib/prisma";
import { Prisma } from "@/generated/prisma/browser";

import { randomUUID } from "node:crypto";
// -----------------------------------------------------------------------------
// TYPES
// -----------------------------------------------------------------------------

export type CreateAdmissionDocumentData = {
  type: "STUDENT_PHOTO" | "SUPPORTING_DOCUMENT";
  originalName: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
};

export type CreateAdmissionApplicationData = {
  applicantClerkId: string;
  uploadBatchId: string; 
  applicantEmail?: string | null;
  requestedClassId: string;

  studentFirstName: string;
  studentLastName?: string;
  dateOfBirth: Date;
  gender: "MALE" | "FEMALE" | "OTHER";
  studentPhone?: string;
  presentAddress: string;
  permanentAddress?: string;
  previousSchool?: string;
  previousClass?: string;

  guardianFirstName: string;
  guardianLastName?: string;
  relationship: string;
  guardianPhone: string;
  guardianOccupation?: string;
  guardianAddress?: string;

  documents: CreateAdmissionDocumentData[];
};

export type GetAdmissionApplicationsParams = {
  page: number;
  limit: number;
  search?: string;
  status?: "PENDING_REVIEW"
    | "APPROVED_AWAITING_PAYMENT"
    | "PAYMENT_COMPLETED"
    | "REJECTED";
  classId?: string;
  sortBy?: "submittedAt" | "studentFirstName";
  sortOrder?: "asc" | "desc";
};

// -----------------------------------------------------------------------------
// FIND ACTIVE APPLICATION
// -----------------------------------------------------------------------------

export async function findActiveAdmissionApplication(
  applicantClerkId: string,
) {
  return prisma.admissionApplication.findFirst({
    where: {
      applicantClerkId,
      status: {
        in: [
          "PENDING_REVIEW",
          "APPROVED_AWAITING_PAYMENT",
        ],
      },
    },
    select: {
      id: true,
      status: true,
    },
  });
}

// -----------------------------------------------------------------------------
// CREATE ADMISSION APPLICATION
// -----------------------------------------------------------------------------

export async function createAdmissionApplication(
  data: CreateAdmissionApplicationData,
) {
  const { documents, ...applicationData } = data;

  return prisma.admissionApplication.create({
    data: {
      ...applicationData,

      documents: {
        create: documents,
      },
    },

    include: {
      documents: true,
    },
  });
}

// -----------------------------------------------------------------------------
// FIND ADMISSION APPLICATION DETAILS
// -----------------------------------------------------------------------------


export async function findApplicantAdmissionApplication(
  applicantClerkId: string,
) {
  return prisma.admissionApplication.findFirst({
    where: { applicantClerkId },
    select: {
      id: true,
      status: true,
      submittedAt: true,
      approvedAt: true,
      rejectedAt: true,
      paidAt: true,
      rejectionReason: true,
      admissionFee: true,
      currency: true,

      requestedClass: {
        select: {
          id: true,
          name: true,
        },
      },

      studentFirstName: true,
      studentLastName: true,

      documents: {
        select: {
          id: true,
          type: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
        },
      },
    },
    orderBy: {
      submittedAt: "desc",
    },
  });
}

// -----------------------------------------------------------------------------
// CREATE OR FIND APPLICANT ADMISSION PAYMENT
// -----------------------------------------------------------------------------

export async function createOrFindApplicantAdmissionPayment(
  applicantClerkId: string,
) {
  return prisma.$transaction(async (tx) => {
    // 1. Find the applicant's latest application.

    const application = await tx.admissionApplication.findFirst({
      where: {
        applicantClerkId,
      },
      select: {
        id: true,
        status: true,
        admissionFee: true,
        currency: true,
        payments: {
          where: {
            status: {
              in: ["PENDING", "INITIATED"],
            },
          },
          orderBy: {
            createdAt: "desc",
          },
          take: 1,
          select: {
            id: true,
            amount: true,
            currency: true,
            gateway: true,
            status: true,
          },
        },
      },
      orderBy: {
        submittedAt: "desc",
      },
    });

    if (!application) {
      return { type: "NOT_FOUND" as const };
    }

    // 2. Check whether payment has already been completed.

    const completedPayment = await tx.admissionPayment.findFirst({
      where: {
        applicationId: application.id,
        status: "PAID",
      },
      select: {
        id: true,
      },
    });

    if (
      completedPayment ||
      application.status === "PAYMENT_COMPLETED"
    ) {
      return { type: "ALREADY_PAID" as const };
    }

    // 3. Only approved applications can initiate payment.

    if (application.status !== "APPROVED_AWAITING_PAYMENT") {
      return { type: "NOT_APPROVED" as const };
    }

    // 4. Reuse an existing unfinished payment attempt.

    const existingPayment = application.payments[0];

    if (existingPayment) {
      return {
        type: "EXISTING" as const,
        payment: existingPayment,
      };
    }

    // 5. Create a new mock payment attempt.

    const payment = await tx.admissionPayment.create({
      data: {
        applicationId: application.id,
        gateway: "MOCK",
        status: "PENDING",
        amount: application.admissionFee,
        currency: application.currency,
      },
      select: {
        id: true,
        amount: true,
        currency: true,
        gateway: true,
        status: true,
      },
    });

    return {
      type: "CREATED" as const,
      payment,
    };
  });
}

// -----------------------------------------------------------------------------
// FIND APPLICANT ADMISSION PAYMENT
// -----------------------------------------------------------------------------

export async function findApplicantAdmissionPayment(
  paymentId: string,
  applicantClerkId: string,
) {
  return prisma.admissionPayment.findFirst({
    where: {
      id: paymentId,
      application: {
        applicantClerkId,
      },
    },
    select: {
      id: true,
      gateway: true,
      status: true,
      amount: true,
      currency: true,
      createdAt: true,
      application: {
        select: {
          id: true,
          status: true,
          studentFirstName: true,
          studentLastName: true,
          requestedClass: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });
}

// -----------------------------------------------------------------------------
// FINALIZE MOCK ADMISSION PAYMENT
// -----------------------------------------------------------------------------

function generateAdmissionNumber() {
  const timestamp = Date.now().toString(36).toUpperCase();
  const randomPart = randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();

  return `ADNU${timestamp}${randomPart}`;
}

async function generateGuardianUsername(
  tx: Prisma.TransactionClient,
  firstName: string,
) {
  const normalizedName = firstName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 45);

  const base = normalizedName || "guardian";

  let username = base;
  let suffix = 1;

  while (
    await tx.user.findUnique({
      where: { username },
      select: { id: true },
    })
  ) {
    suffix += 1;
    username = `${base}${suffix}`;
  }

  return username;
}

export async function finalizeMockAdmissionPayment(
  paymentId: string,
  applicantClerkId: string,
) {
  return prisma.$transaction(
    async (tx) => {
      // 1. Verify payment ownership and load its application.
      const payment = await tx.admissionPayment.findFirst({
        where: {
          id: paymentId,
          gateway: "MOCK",
          application: {
            applicantClerkId,
          },
        },
        select: {
          id: true,
          status: true,
          application: {
            select: {
              id: true,
              status: true,
              applicantClerkId: true,
              applicantEmail: true,
              studentFirstName: true,
              studentLastName: true,
              dateOfBirth: true,
              gender: true,
              studentPhone: true,
              presentAddress: true,
              permanentAddress: true,
              guardianFirstName: true,
              guardianLastName: true,
              relationship: true,
              guardianPhone: true,
              guardianOccupation: true,
              guardianAddress: true,
              student: {
                select: { id: true },
              },
            },
          },
        },
      });

      if (!payment) {
        return { type: "NOT_FOUND" as const };
      }

      const application = payment.application;

      // 2. Handle repeated confirmation.
      if (
        payment.status === "PAID" &&
        application.status === "PAYMENT_COMPLETED" &&
        application.student
      ) {
        return {
          type: "ALREADY_COMPLETED" as const,
          studentId: application.student.id,
        };
      }

      // A paid payment without a completed application/student indicates
      // inconsistent data. Do not silently create another set of records.
      if (payment.status === "PAID") {
        throw new Error(
          "Payment is marked PAID but admission finalization is incomplete.",
        );
      }

      // 3. Validate application and payment states.
      if (
        application.status !== "APPROVED_AWAITING_PAYMENT"
      ) {
        return { type: "APPLICATION_NOT_APPROVED" as const };
      }

      if (
        payment.status !== "PENDING" &&
        payment.status !== "INITIATED"
      ) {
        return { type: "PAYMENT_NOT_PAYABLE" as const };
      }

      // 4. Prevent duplicate student creation.
      if (application.student) {
        throw new Error(
          "A student already exists for an unpaid admission application.",
        );
      }

      // 5. Find or create the Guardian's official User account.
      let user = await tx.user.findUnique({
        where: {
          clerkId: applicantClerkId,
        },
        select: {
          id: true,
          role: true,
          guardian: {
            select: { id: true },
          },
        },
      });

      if (user && user.role !== "GUARDIAN") {
        throw new Error(
          "The applicant's existing account is not a Guardian account.",
        );
      }

      if (!user) {
        const username = await generateGuardianUsername(
          tx,
          application.guardianFirstName,
        );

        user = await tx.user.create({
          data: {
            username,
            email: application.applicantEmail,
            clerkId: applicantClerkId,
            role: "GUARDIAN",
          },
          select: {
            id: true,
            role: true,
            guardian: {
              select: { id: true },
            },
          },
        });
      }

      // 6. Find or create Guardian profile.
      let guardianId = user.guardian?.id;

      if (!guardianId) {
        const guardian = await tx.guardian.create({
          data: {
            userId: user.id,
            firstName: application.guardianFirstName,
            lastName: application.guardianLastName,
            phone: application.guardianPhone,
            email: application.applicantEmail,
            address: application.guardianAddress,
            occupation: application.guardianOccupation,
          },
          select: {
            id: true,
          },
        });

        guardianId = guardian.id;
      }

      // 7. Create official Student and Guardian relationship.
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
          guardians: {
            create: {
              guardianId,
              relationship: application.relationship,
              isPrimary: true,
              isEmergencyContact: true,
            },
          },
        },
        select: {
          id: true,
          admissionNo: true,
        },
      });

      // 8. Mark payment and application completed in the same transaction.
      await tx.admissionPayment.update({
        where: { id: payment.id },
        data: {
          status: "PAID",
          paidAt: new Date(),
          initiatedAt: new Date(),
          transactionId: `MOCK-${payment.id}`,
          gatewayResponseCode: "MOCK_SUCCESS",
        },
      });

      await tx.admissionApplication.update({
        where: { id: application.id },
        data: {
          status: "PAYMENT_COMPLETED",
          paidAt: new Date(),
        },
      });

      return {
        type: "SUCCESS" as const,
        studentId: student.id,
        admissionNo: student.admissionNo,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );
}