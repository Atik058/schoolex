import "server-only";

import {
  findInitialEnrollmentOptions,
  findInitialEnrollmentSectionAvailability,
} from "../repositories/initial-enrollment.repository";
import { initialEnrollmentSectionQuerySchema } from "../schemas/initial-enrollment-query.schema";

export type InitialEnrollmentReadErrorCode =
  | "INVALID_QUERY"
  | "ACADEMIC_YEAR_NOT_ACTIVE"
  | "CLASS_NOT_FOUND";

export class InitialEnrollmentReadError extends Error {
  constructor(
    public readonly code: InitialEnrollmentReadErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "InitialEnrollmentReadError";
  }
}

export async function getInitialEnrollmentOptionsService() {
  const options = await findInitialEnrollmentOptions();

  return {
    ...options,
    defaultAcademicYearId:
      options.academicYears.length === 1 ? options.academicYears[0].id : null,
  };
}

export async function getInitialEnrollmentSectionAvailabilityService(
  input: unknown,
) {
  const parsed = initialEnrollmentSectionQuerySchema.safeParse(input);

  if (!parsed.success) {
    throw new InitialEnrollmentReadError(
      "INVALID_QUERY",
      "Invalid academic year or class selection.",
    );
  }

  const result = await findInitialEnrollmentSectionAvailability(parsed.data);

  if (result.status === "ACADEMIC_YEAR_NOT_ACTIVE") {
    throw new InitialEnrollmentReadError(
      result.status,
      "The selected academic year is not active.",
    );
  }

  if (result.status === "CLASS_NOT_FOUND") {
    throw new InitialEnrollmentReadError(
      result.status,
      "The selected class was not found.",
    );
  }

  return result.sections;
}
