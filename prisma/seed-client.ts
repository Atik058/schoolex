import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

dotenv.config({ path: ".env.local" });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured");
}

const ca = readFileSync("prisma/certs/supabase-ca.crt", "utf8");
const adapter = new PrismaPg({
  connectionString,
  ssl: { ca },
});

export const prisma = new PrismaClient({ adapter });
