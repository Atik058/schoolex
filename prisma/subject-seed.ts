import { prisma } from "@/src/lib/prisma";

export async function seedSubjects() {
  const subjects = [
    { name: "English", code: "ENG-101" },
    { name: "Bangla", code: "BAN-102" },
    { name: "Mathematics", code: "MAT-103" },
    { name: "General Science", code: "SCI-104" },
    { name: "Physics", code: "PHY-105" },
    { name: "Chemistry", code: "CHE-106" },
    { name: "Biology", code: "BIO-107" },
    { name: "Higher Mathematics", code: "HMA-108" },
    { name: "ICT", code: "ICT-109" },
    { name: "Social Science", code: "SOC-110" },
    { name: "English", code: "ENG-111" },
    { name: "Bangla", code: "BAN-112" },
    { name: "Mathematics", code: "MAT-113" },
    { name: "General Science", code: "SCI-114" },
    { name: "History", code: "HIS-115" },
    { name: "Geography", code: "GEO-116" },
    { name: "Civics", code: "CIV-117" },
    { name: "Economics", code: "ECO-118" },
    { name: "Accounting", code: "ACC-119" },
    { name: "Business Studies", code: "BUS-120" },
    { name: "English", code: "ENG-121" },
    { name: "Bangla", code: "BAN-122" },
    { name: "Mathematics", code: "MAT-123" },
    { name: "Physics", code: "PHY-124" },
    { name: "Chemistry", code: "CHE-125" },
    { name: "Biology", code: "BIO-126" },
    { name: "Higher Mathematics", code: "HMA-127" },
    { name: "ICT", code: "ICT-128" },
    { name: "Accounting", code: "ACC-129" },
    { name: "Finance and Banking", code: "FIN-130" },
    { name: "English", code: "ENG-131" },
    { name: "Bangla", code: "BAN-132" },
    { name: "Mathematics", code: "MAT-133" },
    { name: "Physics", code: "PHY-134" },
    { name: "Chemistry", code: "CHE-135" },
    { name: "Biology", code: "BIO-136" },
    { name: "Higher Mathematics", code: "HMA-137" },
    { name: "ICT", code: "ICT-138" },
    { name: "Statistics", code: "STA-139" },
    { name: "Economics", code: "ECO-140" },
    { name: "English", code: "ENG-141" },
    { name: "Bangla", code: "BAN-142" },
    { name: "Mathematics", code: "MAT-143" },
    { name: "Physics", code: "PHY-144" },
    { name: "Chemistry", code: "CHE-145" },
    { name: "Biology", code: "BIO-146" },
    { name: "Accounting", code: "ACC-147" },
    { name: "Business Studies", code: "BUS-148" },
    { name: "Finance and Banking", code: "FIN-149" },
    { name: "Management", code: "MGT-150" },
  ];

  for (const subject of subjects) {
    await prisma.subject.upsert({
      where: { code: subject.code },
      create: subject,
      update: {
        name: subject.name,
      },
    });
  }

  console.log("Subjects seeded successfully.");
}
