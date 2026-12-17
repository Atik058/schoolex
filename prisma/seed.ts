import { prisma } from "@/src/lib/prisma";
import { seedSubjects } from "./subject-seed";

async function main() {
  console.log("Starting database seeding...");

  // await seedAcademicYears();
  // await seedClasses();
  await seedSubjects();

  console.log("Database seeding completed.");
}

main()
  .catch((error) => {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
