
"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  finalizeApplicantAdmissionService,
} from "../../admission/services/admission-finalization.service";

const paymentIdSchema = z.string().uuid();

export type MockPaymentActionResult = {
  success: boolean;
  message: string;
  paymentStatus?: string;
  applicationStatus?: string;
  alreadyFinalized?: boolean;
};

export async function confirmMockAdmissionPaymentAction(
  paymentId: string,
): Promise<MockPaymentActionResult> {
  // 1. Validate payment ID.
  const parsed = paymentIdSchema.safeParse(paymentId);

  if (!parsed.success) {
    return {
      success: false,
      message: "Invalid payment reference.",
    };
  }

  // 2. Authenticate applicant.
  const { userId } = await auth();

  if (!userId) {
    return {
      success: false,
      message: "Please sign in to continue.",
    };
  }

  // 3. MOCK confirmation must never run in production.
  if (
    process.env.NODE_ENV === "production" ||
    process.env.PAYMENT_PROVIDER !== "MOCK"
  ) {
    return {
      success: false,
      message: "Mock payment confirmation is unavailable.",
    };
  }

  try {
    // 4. Verify payment ownership, verify provider response,
    // and atomically finalize the admission.
    const result = await finalizeApplicantAdmissionService({
      paymentId: parsed.data,
      applicantClerkId: userId,
    });

    // 5. Refresh applicant-facing pages.
    revalidatePath("/admission/status");
    revalidatePath(`/admission/payment/${parsed.data}`);

    return {
      success: true,
      message: result.alreadyFinalized
        ? "Your admission has already been completed."
        : "Payment confirmed and admission completed successfully.",
      paymentStatus: "PAID",
      applicationStatus: "PAYMENT_COMPLETED",
      alreadyFinalized: result.alreadyFinalized,
    };
  } catch (error) {
    console.error(
      "Mock admission payment confirmation failed:",
      error,
    );

    return {
      success: false,
      message: "Unable to complete admission. Please try again.",
    };
  }
}
