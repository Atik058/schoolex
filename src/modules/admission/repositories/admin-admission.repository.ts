import "server-only";

import type { Prisma } from "@/generated/prisma/browser";
import { prisma } from "@/src/lib/prisma";
import { z } from "zod";

// -----------------------------------------------------------------------------
// TYPES
// -----------------------------------------------------------------------------

export type GetAdminAdmissionsParams = {
  page: number;
  limit: number;
  search?: string;
  status?:
    | "PENDING_REVIEW"
    | "APPROVED_AWAITING_PAYMENT"
    | "PAYMENT_COMPLETED"
    | "REJECTED";
  classId?: string;
  sortBy?: "submittedAt" | "studentFirstName";
  sortOrder?: "asc" | "desc";
};

const unenrolledAdmissionApplicationWhere = {
  OR: [
    { student: { is: null } },
    { student: { is: { enrollments: { none: {} } } } },
  ],
} satisfies Prisma.AdmissionApplicationWhereInput;

// -----------------------------------------------------------------------------
// ADMIN: GET ADMISSION APPLICATIONS
// -----------------------------------------------------------------------------

export async function getAdminAdmissions(params: GetAdminAdmissionsParams) {
  const page = Math.max(1, Math.floor(params.page || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(params.limit || 10)));
  const skip = (page - 1) * limit;

  const search = params.search?.trim();
  const applicationIdSearch =
    search && z.uuid().safeParse(search).success ? search : undefined;

  const filters: Prisma.AdmissionApplicationWhereInput[] = [
    unenrolledAdmissionApplicationWhere,
    ...(params.status ? [{ status: params.status }] : []),
    ...(params.classId ? [{ requestedClassId: params.classId }] : []),
    ...(search
      ? [
          {
            OR: [
              {
                studentFirstName: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                studentLastName: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                guardianFirstName: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                guardianLastName: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              {
                applicantEmail: {
                  contains: search,
                  mode: "insensitive" as const,
                },
              },
              ...(applicationIdSearch
                ? [{ id: { equals: applicationIdSearch } }]
                : []),
            ],
          },
        ]
      : []),
  ];

  const where: Prisma.AdmissionApplicationWhereInput = {
    AND: filters,
  };

  const [data, total] = await prisma.$transaction([
    prisma.admissionApplication.findMany({
      where,
      select: {
        id: true,
        studentFirstName: true,
        studentLastName: true,
        guardianFirstName: true,
        guardianLastName: true,
        guardianPhone: true,
        applicantEmail: true,
        status: true,
        submittedAt: true,
        requestedClass: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        {
          [params.sortBy ?? "submittedAt"]: params.sortOrder ?? "desc",
        },
        {
          id: "desc",
        },
      ],
      skip,
      take: limit,
    }),

    prisma.admissionApplication.count({ where }),
  ]);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

// -----------------------------------------------------------------------------
// ADMIN: GET ADMISSION SUMMARY
// -----------------------------------------------------------------------------

export async function getAdminAdmissionSummary() {
  const [
    totalApplications,
    pendingReview,
    approvedAwaitingPayment,
    paymentCompleted,
    rejected,
  ] = await prisma.$transaction([
    prisma.admissionApplication.count({
      where: unenrolledAdmissionApplicationWhere,
    }),
    prisma.admissionApplication.count({
      where: {
        AND: [
          unenrolledAdmissionApplicationWhere,
          { status: "PENDING_REVIEW" },
        ],
      },
    }),
    prisma.admissionApplication.count({
      where: {
        AND: [
          unenrolledAdmissionApplicationWhere,
          { status: "APPROVED_AWAITING_PAYMENT" },
        ],
      },
    }),
    prisma.admissionApplication.count({
      where: {
        AND: [
          unenrolledAdmissionApplicationWhere,
          { status: "PAYMENT_COMPLETED" },
        ],
      },
    }),
    prisma.admissionApplication.count({
      where: {
        AND: [
          unenrolledAdmissionApplicationWhere,
          { status: "REJECTED" },
        ],
      },
    }),
  ]);

  return {
    totalApplications,
    pendingReview,
    approvedAwaitingPayment,
    paymentCompleted,
    rejected,
  };
}

// -----------------------------------------------------------------------------
// ADMIN: GET ADMISSION APPLICATION DETAILS
// -----------------------------------------------------------------------------

export async function getAdminAdmissionById(id: string) {
  return prisma.admissionApplication.findUnique({
    where: { id },
    select: {
      id: true,
      applicantEmail: true,

      status: true,
      submittedAt: true,
      reviewedAt: true,
      approvedAt: true,
      rejectedAt: true,
      paidAt: true,
      rejectionReason: true,
      adminNotes: true,

      admissionFee: true,
      currency: true,

      requestedClass: {
        select: {
          id: true,
          name: true,
        },
      },

      student: {
        select: {
          id: true,
          admissionNo: true,
          enrollments: {
            select: {
              id: true,
              enrolledAt: true,
              academicYear: {
                select: {
                  id: true,
                  name: true,
                },
              },
              section: {
                select: {
                  id: true,
                  name: true,
                  class: {
                    select: {
                      id: true,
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

      studentFirstName: true,
      studentLastName: true,
      dateOfBirth: true,
      gender: true,
      studentPhone: true,
      presentAddress: true,
      permanentAddress: true,
      previousSchool: true,
      previousClass: true,

      guardianFirstName: true,
      guardianLastName: true,
      relationship: true,
      guardianPhone: true,
      guardianOccupation: true,
      guardianAddress: true,

      reviewedBy: {
        select: {
          id: true,
          username: true,
        },
      },

      documents: {
        select: {
          id: true,
          type: true,
          originalName: true,
          mimeType: true,
          sizeBytes: true,
          storagePath: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: "asc",
        },
      },

      payments: {
        select: {
          id: true,
          gateway: true,
          status: true,
          amount: true,
          currency: true,
          providerReference: true,
          providerSessionId: true,
          providerTransactionId: true,
          providerResponseCode: true,
          validationId: true,
          bankTranId: true,
          checkoutCreationState: true,
          checkoutLastError: true,
          initiatedAt: true,
          paidAt: true,
          failedAt: true,
          checkoutExpiresAt: true,
          refundReference: true,
          refundAmount: true,
          refundedAt: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });
}

// -----------------------------------------------------------------------------
// ADMIN: REVIEW ADMISSION APPLICATION
// -----------------------------------------------------------------------------

export async function reviewAdmissionApplication(
  id: string,
  reviewerId: string,
  decision: "APPROVE" | "REJECT",
  rejectionReason?: string,
) {
  const now = new Date();

  const result = await prisma.admissionApplication.updateMany({
    where: {
      id,
      status: "PENDING_REVIEW",
    },
    data: {
      status: decision === "APPROVE" ? "APPROVED_AWAITING_PAYMENT" : "REJECTED",

      reviewedById: reviewerId,
      reviewedAt: now,

      approvedAt: decision === "APPROVE" ? now : null,
      rejectedAt: decision === "REJECT" ? now : null,

      rejectionReason: decision === "REJECT" ? rejectionReason : null,
    },
  });

  return {
    success: result.count === 1,
  };
}
