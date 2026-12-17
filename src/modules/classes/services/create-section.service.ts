import "server-only";
import {
  createSection,
  findClassById,
  findSectionByClassAndName,
} from "../repositories/section.repository";

type CreateSectionData = {
  classId: string;
  name: string;
  capacity: number | null;
};

export async function createSectionService(data: CreateSectionData) {
  const existingClass = await findClassById(data.classId);

  if (!existingClass) {
    throw new Error("CLASS_NOT_FOUND");
  }

  const existingSection = await findSectionByClassAndName(
    data.classId,
    data.name,
  );

  if (existingSection) {
    throw new Error("SECTION_ALREADY_EXISTS");
  }

  return createSection(data);
}
