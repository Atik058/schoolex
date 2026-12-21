import { prisma } from "./seed-client";
import { seedStudentEnrollments } from "./student-enrollment-seed";

async function main() {
  console.log("Starting student enrollment seeding...");

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Student enrollment seeding is disabled when NODE_ENV is production.",
    );
  }

  const result = await seedStudentEnrollments();
  console.log(
    `Seeded synthetic students for academic year ${result.academicYearName}.`,
  );
  for (const section of result.sections) {
    console.log(
      `${section.className} / ${section.sectionName}: added ${section.added}, total enrolled ${section.total}.`,
    );
  }

  console.log("Student enrollment seeding completed.");
}

main()
  .catch((error) => {
    console.error("Database seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
