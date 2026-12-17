import { prisma } from "@/src/lib/prisma";



export async function seedClasses() {
  for (let grade = 1; grade <= 10; grade++) {
    const name = `Grade ${grade}`;

    await prisma.class.upsert({
      where: { name },
      create: {
        name,
        sortOrder: grade,
      },
      update: {
        sortOrder: grade,
      },
    });
  }

  console.log("Classes seeded successfully.");
}
