import { createHash } from "node:crypto";
import { prisma } from "./seed-client";

const STUDENTS_PER_SECTION = 30;
const SEEDED_STUDENT_ADDRESS = "Synthetic development/test seed record";
const firstNames = [
  "Aisha",
  "Arif",
  "Farah",
  "Hasan",
  "Ibrahim",
  "Jannat",
  "Mahin",
  "Nadia",
  "Rafi",
  "Sadia",
];
const lastNames = [
  "Ahmed",
  "Akter",
  "Chowdhury",
  "Hossain",
  "Islam",
  "Khan",
  "Mia",
  "Rahman",
  "Sarker",
  "Uddin",
];
const genders = ["FEMALE", "MALE", "OTHER"] as const;

type StudentSlot = {
  admissionNo: string;
  firstName: string;
  lastName: string;
  gender: (typeof genders)[number];
};

function createStudentSlot(
  academicYearId: string,
  sectionId: string,
  slot: number,
): StudentSlot {
  const key = createHash("sha256")
    .update(`${academicYearId}:${sectionId}:${slot}`)
    .digest("hex")
    .slice(0, 24);

  return {
    admissionNo: `SEED-${key}`,
    firstName: firstNames[(slot - 1) % firstNames.length],
    lastName: lastNames[
      Math.floor((slot - 1) / firstNames.length) % lastNames.length
    ],
    gender: genders[(slot - 1) % genders.length],
  };
}

export async function seedStudentEnrollments() {
  return prisma.$transaction(
    async (tx) => {
      const activeYears = await tx.academicYear.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
      });

      if (activeYears.length !== 1) {
        throw new Error(
          `Expected exactly one active academic year; found ${activeYears.length}.`,
        );
      }

      const academicYear = activeYears[0];
      const classes = await tx.class.findMany({
        select: {
          id: true,
          name: true,
          sections: {
            select: {
              id: true,
              name: true,
              capacity: true,
              enrollments: {
                where: { academicYearId: academicYear.id },
                select: { studentId: true },
              },
            },
            orderBy: [{ name: "asc" }, { id: "asc" }],
          },
        },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      });

      if (classes.length === 0) {
        throw new Error("No classes exist; seed classes and sections first.");
      }

      const classesWithoutSections = classes.filter(
        (classRecord) => classRecord.sections.length === 0,
      );
      if (classesWithoutSections.length > 0) {
        throw new Error(
          `These classes have no sections: ${classesWithoutSections
            .map((classRecord) => classRecord.name)
            .join(", ")}.`,
        );
      }

      const sectionPlans = classes.flatMap((classRecord) =>
        classRecord.sections.map((section) => ({
          className: classRecord.name,
          section,
          slots: Array.from({ length: STUDENTS_PER_SECTION }, (_, index) =>
            createStudentSlot(academicYear.id, section.id, index + 1),
          ),
        })),
      );
      const allAdmissionNumbers = sectionPlans.flatMap((plan) =>
        plan.slots.map((slot) => slot.admissionNo),
      );
      const existingStudents = await tx.student.findMany({
        where: { admissionNo: { in: allAdmissionNumbers } },
        select: {
          id: true,
          admissionNo: true,
          firstName: true,
          lastName: true,
          presentAddress: true,
        },
      });
      const studentsByAdmissionNo = new Map(
        existingStudents.map((student) => [student.admissionNo, student]),
      );
      const existingStudentIds = existingStudents.map((student) => student.id);
      const existingEnrollments =
        existingStudentIds.length > 0
          ? await tx.enrollment.findMany({
              where: {
                academicYearId: academicYear.id,
                studentId: { in: existingStudentIds },
              },
              select: { studentId: true, sectionId: true },
            })
          : [];
      const enrollmentByStudentId = new Map(
        existingEnrollments.map((enrollment) => [
          enrollment.studentId,
          enrollment.sectionId,
        ]),
      );
      const issues: string[] = [];
      const newEnrollmentsBySection = new Map<string, number>();

      for (const plan of sectionPlans) {
        let missingEnrollments = 0;

        for (const slot of plan.slots) {
          const existingStudent = studentsByAdmissionNo.get(slot.admissionNo);
          if (!existingStudent) {
            missingEnrollments += 1;
            continue;
          }

          if (
            existingStudent.presentAddress !== SEEDED_STUDENT_ADDRESS ||
            existingStudent.firstName !== slot.firstName ||
            existingStudent.lastName !== slot.lastName
          ) {
            issues.push(
              `${plan.className} / ${plan.section.name}: admission number ${slot.admissionNo} belongs to a non-seed student.`,
            );
            continue;
          }

          const enrolledSectionId = enrollmentByStudentId.get(
            existingStudent.id,
          );
          if (enrolledSectionId === plan.section.id) {
            continue;
          }

          if (enrolledSectionId) {
            issues.push(
              `${plan.className} / ${plan.section.name}: seeded student ${slot.admissionNo} is already enrolled in another section for ${academicYear.name}.`,
            );
            continue;
          }

          missingEnrollments += 1;
        }

        newEnrollmentsBySection.set(plan.section.id, missingEnrollments);
        const currentEnrollmentCount = plan.section.enrollments.length;
        if (
          plan.section.capacity !== null &&
          currentEnrollmentCount + missingEnrollments > plan.section.capacity
        ) {
          issues.push(
            `${plan.className} / ${plan.section.name}: capacity ${plan.section.capacity} cannot fit ${missingEnrollments} remaining seed enrollments (currently ${currentEnrollmentCount} enrolled).`,
          );
        }
      }

      if (issues.length > 0) {
        throw new Error(
          `Student seed preflight failed; no records were written:\n- ${issues.join("\n- ")}`,
        );
      }

      for (const plan of sectionPlans) {
        const missingStudentSlots = plan.slots.filter(
          (slot) => !studentsByAdmissionNo.has(slot.admissionNo),
        );

        if (missingStudentSlots.length > 0) {
          await tx.student.createMany({
            data: missingStudentSlots.map((slot) => ({
              admissionNo: slot.admissionNo,
              firstName: slot.firstName,
              lastName: slot.lastName,
              gender: slot.gender,
              presentAddress: SEEDED_STUDENT_ADDRESS,
            })),
          });
        }

        const sectionStudents = await tx.student.findMany({
          where: {
            admissionNo: {
              in: plan.slots.map((slot) => slot.admissionNo),
            },
          },
          select: { id: true, admissionNo: true },
        });
        const studentIdByAdmissionNo = new Map(
          sectionStudents.map((student) => [
            student.admissionNo,
            student.id,
          ]),
        );
        const enrollmentsToCreate = plan.slots.flatMap((slot) => {
          const studentId = studentIdByAdmissionNo.get(slot.admissionNo);
          if (!studentId || enrollmentByStudentId.has(studentId)) {
            return [];
          }

          return [
            {
              studentId,
              academicYearId: academicYear.id,
              sectionId: plan.section.id,
            },
          ];
        });

        if (enrollmentsToCreate.length > 0) {
          await tx.enrollment.createMany({
            data: enrollmentsToCreate,
          });
        }
      }

      const sectionResults = [];
      for (const plan of sectionPlans) {
        const added = newEnrollmentsBySection.get(plan.section.id) ?? 0;
        sectionResults.push({
          className: plan.className,
          sectionName: plan.section.name,
          added,
          total: plan.section.enrollments.length + added,
        });
      }

      return {
        academicYearName: academicYear.name,
        sections: sectionResults,
      };
    },
    { isolationLevel: "Serializable", timeout: 30_000 },
  );
}
