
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
