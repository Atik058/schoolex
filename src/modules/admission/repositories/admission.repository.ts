
import "server-only";

import { prisma } from "@/src/lib/prisma";
import {
  Prisma,
  type PrismaClient,
} from "@/generated/prisma/client";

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
      student: {
        select: {
          enrollments: {
            select: {
              enrolledAt: true,
              academicYear: {
                select: {
                  name: true,
                },
              },
              section: {
                select: {
                  name: true,
                  class: {
                    select: {
                      name: true,
                    },
                  },
                },
              },
            },
            orderBy: {
              enrolledAt: "desc",
            },
          },
        },
      },
    },
    orderBy: {
      submittedAt: "desc",
    },
  });
}


// -----------------------------------------------------------------------------
// FIND APPLICANT ADMISSION PAYMENT
// -----------------------------------------------------------------------------

export async function findApplicantAdmissionPayment(
  paymentId: string,
  applicantClerkId: string,
  repositoryClient: PrismaClient = prisma,
) {
  return repositoryClient.admissionPayment.findFirst({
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
      providerReference: true,
      providerSessionId: true,
      checkoutUrl: true,
      checkoutCreationState: true,
      checkoutExpiresAt: true,
      checkoutLastError: true,
      paidAt: true,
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
// FIND APPLICANT APPLICATION FOR PAYMENT
// -----------------------------------------------------------------------------

export async function findApplicantApplicationForPayment(
  applicantClerkId: string,
) {
  return prisma.admissionApplication.findFirst({
    where: {
      applicantClerkId,
    },
    orderBy: {
      submittedAt: "desc",
    },
    select: {
      id: true,
      status: true,
      admissionFee: true,
      currency: true,
      studentFirstName: true,
      studentLastName: true,
      guardianFirstName: true,
      guardianLastName: true,
      guardianPhone: true,
      applicantEmail: true,
      payments: {
        where: {
          status: "PAID",
        },
        select: {
          id: true,
        },
        take: 1,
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
