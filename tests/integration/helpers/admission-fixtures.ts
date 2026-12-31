import { randomUUID } from "node:crypto";

import type { PrismaClient } from "@/generated/prisma/client";

import { assertTestDatabaseSafe } from "./test-database";

export type AdmissionFixture = {
  applicationId: string;
  applicantClerkId: string;
  uploadBatchId: string;
  classId: string;
  className: string;
  studentId: string | null;
  guardianId: string | null;
  userId: string | null;
};

export async function createAdmissionApplicationFixture(
  prisma: PrismaClient,
): Promise<AdmissionFixture> {
  await assertTestDatabaseSafe(prisma);

  const suffix = randomUUID();
  const className = `IT-${suffix.slice(0, 8)}-${suffix.slice(9, 17)}`;
  const applicantClerkId = `integration_${suffix}`;
  const uploadBatchId = randomUUID();

  const applicationClass = await prisma.class.create({
    data: {
      name: className,
      sortOrder: 999_999,
    },
    select: {
      id: true,
      name: true,
    },
  });

  try {
    const application = await prisma.admissionApplication.create({
      data: {
        applicantClerkId,
        uploadBatchId,
        applicantEmail: `${applicantClerkId}@example.test`,
        requestedClassId: applicationClass.id,
        studentFirstName: "Integration",
        studentLastName: "Applicant",
        dateOfBirth: new Date("2010-01-01T00:00:00.000Z"),
        gender: "MALE",
        presentAddress: "Synthetic integration test address",
        relationship: "Guardian",
        guardianFirstName: "Integration",
        guardianLastName: "Guardian",
        guardianPhone: "01700000000",
        status: "APPROVED_AWAITING_PAYMENT",
        admissionFee: "600.00",
        currency: "BDT",
      },
      select: {
        id: true,
        applicantClerkId: true,
        uploadBatchId: true,
      },
    });

    return {
      applicationId: application.id,
      applicantClerkId: application.applicantClerkId,
      uploadBatchId: application.uploadBatchId,
      classId: applicationClass.id,
      className: applicationClass.name,
      studentId: null,
      guardianId: null,
      userId: null,
    };
  } catch (error) {
    await prisma.class.delete({
      where: {
        id: applicationClass.id,
      },
    });
    throw error;
  }
}

export function recordAdmissionFixtureOwnership(
  fixture: AdmissionFixture,
  ownership: {
    studentId?: string | null;
    guardianId?: string | null;
    userId?: string | null;
  },
) {
  fixture.studentId = ownership.studentId ?? fixture.studentId;
  fixture.guardianId = ownership.guardianId ?? fixture.guardianId;
  fixture.userId = ownership.userId ?? fixture.userId;
}

export async function cleanupAdmissionApplicationFixture(
  prisma: PrismaClient,
  fixture: AdmissionFixture,
) {
  await assertTestDatabaseSafe(prisma);

  await prisma.$transaction(async (tx) => {
    const application = await tx.admissionApplication.findUnique({
      where: {
        id: fixture.applicationId,
      },
      select: {
        userId: true,
        student: {
          select: {
            id: true,
            guardians: {
              select: {
                guardianId: true,
              },
            },
          },
        },
      },
    });

    await tx.admissionPayment.deleteMany({
      where: {
        applicationId: fixture.applicationId,
      },
    });

    await tx.admissionDocument.deleteMany({
      where: {
        applicationId: fixture.applicationId,
      },
    });

    const studentId = application?.student?.id ?? fixture.studentId;

    if (studentId) {
      await tx.studentGuardian.deleteMany({
        where: {
          studentId,
        },
      });
    }

    if (studentId) {
      await tx.student.deleteMany({
        where: {
          id: studentId,
          admissionApplicationId: fixture.applicationId,
        },
      });
    }

    await tx.admissionApplication.deleteMany({
      where: {
        id: fixture.applicationId,
      },
    });

    const ownedUserId = application?.userId ?? fixture.userId;

    let ownedGuardianId =
      application?.student?.guardians.find(
        (relationship) =>
          relationship.guardianId === fixture.guardianId,
      )?.guardianId ?? fixture.guardianId;

    if (ownedUserId && !ownedGuardianId) {
      const ownedGuardian = await tx.guardian.findFirst({
        where: {
          userId: ownedUserId,
        },
        select: {
          id: true,
        },
      });

      ownedGuardianId = ownedGuardian?.id ?? null;
    }

    if (ownedGuardianId) {
      const guardian = await tx.guardian.findUnique({
        where: {
          id: ownedGuardianId,
        },
        select: {
          userId: true,
        },
      });

      const sharedGuardian = await tx.studentGuardian.findFirst({
        where: {
          guardianId: ownedGuardianId,
        },
        select: {
          studentId: true,
        },
      });

      if (
        guardian &&
        guardian.userId === ownedUserId &&
        !sharedGuardian
      ) {
        await tx.guardian.delete({
          where: {
            id: ownedGuardianId,
          },
        });
      }
    }

    if (ownedUserId) {
      const ownedUser = await tx.user.findUnique({
        where: {
          id: ownedUserId,
        },
        select: {
          clerkId: true,
        },
      });

      if (ownedUser?.clerkId === fixture.applicantClerkId) {
        await tx.user.delete({
          where: {
            id: ownedUserId,
          },
        });
      }
    }

    await tx.class.deleteMany({
      where: {
        id: fixture.classId,
        name: fixture.className,
      },
    });
  });
}
