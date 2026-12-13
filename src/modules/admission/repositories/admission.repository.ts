
import "server-only";

import { prisma } from "@/src/lib/prisma";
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