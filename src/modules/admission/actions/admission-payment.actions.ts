"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@clerk/nextjs/server";

import {
  initiateApplicantAdmissionPaymentService,
  AdmissionServiceError,
} from "@/src/modules/admission/services/admission.service";

// -----------------------------------------------------------------------------
// TYPES
// -----------------------------------------------------------------------------
export type AdmissionPaymentActionState = {
  success: boolean;
  message: string;
  payment?: {
    id: string;
    amount: string;
    currency: string;
    gateway: string;
    checkoutUrl?: string | null;
  };
};

// -----------------------------------------------------------------------------
// INITIATE ADMISSION PAYMENT
// -----------------------------------------------------------------------------

export async function initiateAdmissionPaymentAction(): Promise<AdmissionPaymentActionState> {
  // 1. Authenticate applicant.

  const { userId } = await auth();

  if (!userId) {
    return {
      success: false,
      message: "Please sign in to continue.",
    };
  }

  // 2. Initiate payment.

  try {
    const payment = await initiateApplicantAdmissionPaymentService(userId);

    revalidatePath("/admission/status");

    return {
      success: true,
      message: "Payment is ready.",
      payment,
    };
  } catch (error) {
    if (error instanceof AdmissionServiceError) {
      switch (error.code) {
        case "APPLICATION_NOT_FOUND":
          return {
            success: false,
            message: "No admission application was found.",
          };

        case "APPLICATION_NOT_APPROVED":
          return {
            success: false,
            message: "Your application is not approved for payment yet.",
          };

        case "PAYMENT_ALREADY_COMPLETED":
          return {
            success: false,
            message: "Your admission payment has already been completed.",
          };

        case "PAYMENT_ACTIVE_ATTEMPT_CONFLICT":
          return {
            success: false,
            message:
              "An active payment attempt already exists with another provider. Continue that checkout or wait for it to expire.",
          };
      }
    }

    console.error("Admission payment initiation error:", error);

    return {
      success: false,
      message: "Unable to initiate payment. Please try again.",
    };
  }
}