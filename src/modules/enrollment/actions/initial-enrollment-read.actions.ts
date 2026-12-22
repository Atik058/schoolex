"use server";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import {
  getInitialEnrollmentSectionAvailabilityService,
  InitialEnrollmentReadError,
} from "../services/initial-enrollment-read.service";

export type InitialEnrollmentSectionsResult =
  | {
      success: true;
      sections: Awaited<
        ReturnType<typeof getInitialEnrollmentSectionAvailabilityService>
      >;
    }
  | {
      success: false;
      message: string;
    };

export async function getInitialEnrollmentSectionsAction(
  input: unknown,
): Promise<InitialEnrollmentSectionsResult> {
  await requireAdmin();

  try {
    const sections =
      await getInitialEnrollmentSectionAvailabilityService(input);

    return {
      success: true,
      sections,
    };
  } catch (error) {
    if (error instanceof InitialEnrollmentReadError) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error("[getInitialEnrollmentSectionsAction]", error);

    return {
      success: false,
      message: "Unable to load section availability. Please try again.",
    };
  }
}
