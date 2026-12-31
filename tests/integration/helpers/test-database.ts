import { PrismaPg } from "@prisma/adapter-pg";
import { Client } from "pg";

import { PrismaClient } from "@/generated/prisma/client";

export const LOCAL_TEST_DATABASE = {
  host: "localhost",
  port: 5433,
  database: "schoolex_test",
  user: "schoolex_test",
} as const;

type TestDatabaseTarget = {
  connectionString: string;
  host: string;
  port: number;
  database: string;
  user: string;
};

function readTestDatabaseTarget(): TestDatabaseTarget {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL must point to the isolated local integration-test database.",
    );
  }

  const url = new URL(connectionString);

  if (
    url.hostname !== LOCAL_TEST_DATABASE.host ||
    url.port !== String(LOCAL_TEST_DATABASE.port) ||
    url.pathname.replace(/^\/+/, "") !== LOCAL_TEST_DATABASE.database ||
    url.username !== LOCAL_TEST_DATABASE.user
  ) {
    throw new Error(
      "Refusing to use a database outside localhost:5433/schoolex_test.",
    );
  }

  return {
    connectionString,
    host: url.hostname,
    port: Number(url.port),
    database: url.pathname.replace(/^\/+/, ""),
    user: url.username,
  };
}

export function createTestPrismaClient() {
  const target = readTestDatabaseTarget();
  const adapter = new PrismaPg({
    connectionString: target.connectionString,
    ssl: false,
  });

  return new PrismaClient({ adapter });
}

function isLoopbackAddress(address: string | null): boolean {
  if (!address) {
    return false;
  }

  const normalized = address
    .toLowerCase()
    .split("%")[0]
    .split("/")[0];

  return (
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "0:0:0:0:0:0:0:1" ||
    normalized === "::ffff:127.0.0.1" ||
    normalized === "0:0:0:0:0:ffff:7f00:1" ||
    normalized === "172.17.0.2"
  );
}

export async function assertTestDatabaseSafe(prisma: PrismaClient) {
  const target = readTestDatabaseTarget();

  const result = await prisma.$queryRaw<
    Array<{
      database: string;
      userName: string;
      serverAddress: string | null;
      serverPort: number;
    }>
  >`
    SELECT
      current_database() AS "database",
      current_user AS "userName",
      inet_server_addr()::text AS "serverAddress",
      inet_server_port() AS "serverPort"
  `;

  const connection = result[0];

  if (
    target.host !== LOCAL_TEST_DATABASE.host ||
    target.port !== LOCAL_TEST_DATABASE.port ||
    target.database !== LOCAL_TEST_DATABASE.database ||
    target.user !== LOCAL_TEST_DATABASE.user ||
    connection === undefined ||
    connection?.database !== LOCAL_TEST_DATABASE.database ||
    connection?.userName !== LOCAL_TEST_DATABASE.user ||
    !isLoopbackAddress(connection.serverAddress) ||
    (connection.serverPort !== 5432 && connection.serverPort !== 5433)
  ) {
    throw new Error(
      "Refusing database write: connected database does not match the isolated local test database.",
    );
  }

  return connection;
}

export async function verifyTestDatabaseTargetBeforeWrite(
  prisma: PrismaClient,
) {
  return assertTestDatabaseSafe(prisma);
}

export async function disposeTestPrismaClient(prisma: PrismaClient) {
  await prisma.$disconnect();
}

export async function verifyRawTestDatabaseTarget() {
  const target = readTestDatabaseTarget();
  const client = new Client({
    host: target.host,
    port: target.port,
    database: target.database,
    user: target.user,
    password: new URL(target.connectionString).password,
    ssl: false,
  });

  await client.connect();

  try {
    const result = await client.query(
      `SELECT current_database() AS "database", current_user AS "userName", inet_server_addr()::text AS "serverAddress", inet_server_port() AS "serverPort"`,
    );

    return result.rows[0];
  } finally {
    await client.end();
  }
}
