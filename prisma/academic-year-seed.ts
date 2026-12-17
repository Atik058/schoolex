import { prisma } from "@/src/lib/prisma";


export async function seedAcademicYears() {
  const startYear = 2020;
  const endYear = 2040;

  for (let year = startYear; year <= endYear; year++) {
    const name = String(year);

    await prisma.academicYear.upsert({
      where: { name },

      create: {
        name,
        startDate: new Date(Date.UTC(year, 0, 1)),
        endDate: new Date(Date.UTC(year, 11, 31)),
        isActive: false,
      },

      update: {
        startDate: new Date(Date.UTC(year, 0, 1)),
        endDate: new Date(Date.UTC(year, 11, 31)),
      },
    });
  }

  console.log("Academic years seeded.");
}
