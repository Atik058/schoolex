
import { z } from "zod";

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

// Convert empty optional form fields into undefined.
function optionalString(maxLength: number) {
  return z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === ""
        ? undefined
        : value,
    z.string().trim().max(maxLength).optional(),
  );
}

// -----------------------------------------------------------------------------
// Phone Number
// -----------------------------------------------------------------------------

const phoneSchema = z
  .string()
  .trim()
  .min(7, "Phone number must contain at least 7 characters.")
  .max(20, "Phone number cannot exceed 20 characters.")
  .regex(
    /^[+\d\s()-]+$/,
    "Please provide a valid phone number.",
  );

// -----------------------------------------------------------------------------
// Admission Application
// -----------------------------------------------------------------------------

export const admissionApplicationSchema = z.object({
  // Requested class
  requestedClassId: z.uuid("Please select a valid class."),

  // Student information
  studentFirstName: z
    .string()
    .trim()
    .min(1, "Student first name is required.")
    .max(100, "Student first name cannot exceed 100 characters."),

  studentLastName: optionalString(100),

  dateOfBirth: z
    .iso.date()
    .refine(
      (date) => date <= new Date().toISOString().slice(0, 10),
      "Date of birth cannot be in the future.",
    ),

  gender: z.enum(["MALE", "FEMALE", "OTHER"], {
    error: "Please select a valid gender.",
  }),

  studentPhone: z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === ""
        ? undefined
        : value,
    phoneSchema.optional(),
  ),

  presentAddress: z
    .string()
    .trim()
    .min(1, "Present address is required.")
    .max(1000, "Present address cannot exceed 1000 characters."),

  permanentAddress: optionalString(1000),

  previousSchool: optionalString(200),

  previousClass: optionalString(100),

  // Guardian information
  guardianFirstName: z
    .string()
    .trim()
    .min(1, "Guardian first name is required.")
    .max(100, "Guardian first name cannot exceed 100 characters."),

  guardianLastName: optionalString(100),

  relationship: z
    .string()
    .trim()
    .min(1, "Relationship is required.")
    .max(50, "Relationship cannot exceed 50 characters."),

  guardianPhone: phoneSchema,

  guardianOccupation: optionalString(100),

  guardianAddress: optionalString(1000),
});

// -----------------------------------------------------------------------------
// Inferred Types
// -----------------------------------------------------------------------------

export type AdmissionApplicationInput = z.infer<
  typeof admissionApplicationSchema
>;
