import { z } from "zod";

export const createTeacherSchema = z.object({
  employeeNo: z
    .string()
    .trim()
    .min(1, "Employee number is required")
    .max(50, "Employee number must be 50 characters or less"),

  firstName: z
    .string()
    .trim()
    .min(1, "First name is required")
    .max(100),

  lastName: z
    .string()
    .trim()
    .max(100)
    .optional()
    .or(z.literal("")),

  email: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(255)
    .transform((value) => value.toLowerCase()),

  phone: z
    .string()
    .trim()
    .max(20)
    .optional()
    .or(z.literal("")),

  address: z
    .string()
    .trim()
    .optional()
    .or(z.literal("")),

  joiningDate: z
    .string()
    .optional()
    .or(z.literal("")),
});


export const credentialsSchema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters."),
  confirmPassword: z
    .string()
    .min(8, "Please confirm the password."),
});

export type CreateTeacherInput = z.infer<
  typeof createTeacherSchema
>;