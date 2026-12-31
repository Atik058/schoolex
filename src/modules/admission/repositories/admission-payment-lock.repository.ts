import "server-only";

import type { Prisma } from "@/generated/prisma/browser";

export async function lockAdmissionApplication(
  tx: Prisma.TransactionClient,
  applicationId: string,
) {
  const applications = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT "id"
    FROM "AdmissionApplication"
    WHERE "id" = ${applicationId}::uuid
    FOR UPDATE
  `;

  if (applications.length === 0) {
    throw new Error("Admission application was not found.");
  }
}
