
import type { Prisma } from "@/generated/prisma/browser";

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