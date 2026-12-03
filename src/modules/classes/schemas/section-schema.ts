
import { z } from "zod";

export const createSectionSchema = z.object({
  classId: z.string().uuid("Please select a valid class."),

  name: z
    .string()
    .trim()
    .min(1, "Section name is required.")
    .max(50, "Section name cannot exceed 50 characters."),

  capacity: z.preprocess(
    (value) => {
      if (typeof value === "string" && value.trim() === "") {
        return null;
      }

      if (typeof value === "string") {
        return Number(value);
      }

      return value;
    },
    z
      .number()
      .int("Capacity must be a whole number.")
      .positive("Capacity must be greater than zero.")
      .nullable(),
  ),
});
