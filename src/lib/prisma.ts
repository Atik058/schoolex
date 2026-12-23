import "server-only";

import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured");
}

if (process.env.VERCEL) {
  try {
    const dbUrl = new URL(connectionString);

    console.info("[Database connection diagnostic]", {
      validUrl: true,
      protocol: dbUrl.protocol,
      hostname: dbUrl.hostname,
      port: dbUrl.port,
      database: dbUrl.pathname,
      sslmode: dbUrl.searchParams.get("sslmode"),
      pgbouncer: dbUrl.searchParams.get("pgbouncer"),
    });
  } catch {
    console.error("[Database connection diagnostic]", {
      validUrl: false,
      valueType: typeof connectionString,
      valueLength: connectionString.length,
      startsWithPostgres:
        connectionString.startsWith("postgres://") ||
        connectionString.startsWith("postgresql://"),
    });
  }
}

const adapter = new PrismaPg({
  connectionString,
});

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  process.env.NODE_ENV === "production"
    ? (globalForPrisma.prisma ?? new PrismaClient({ adapter }))
    : new PrismaClient({ adapter });

if (process.env.NODE_ENV === "production") {
  globalForPrisma.prisma = prisma;
}