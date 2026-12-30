"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";

import {
  adminReverifyPaymentSchema,
  adminResolveRefundSchema,
} from "../schemas/admin-payment.schema";
import {
  AdminPaymentServiceError,
  reverifyAdminAdmissionPaymentService,
  resolveAdminManualRefundService,
} from "../services/admin-payment.service";

export type AdminPaymentActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

const ADMISSION_LIST_PATH = "/management/admission";

function mapZodErrors(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>) {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of issues) {
    const field = String(issue.path[0] ?? "form");
    if (!fieldErrors[field]) {
      fieldErrors[field] = [];
    }
    fieldErrors[field].push(issue.message);
  }

  return fieldErrors;
}

export async function reverifyAdmissionPaymentAction(
  _prevState: AdminPaymentActionState,
  formData: FormData,
): Promise<AdminPaymentActionState> {
  await requireAdmin();

  const parsed = adminReverifyPaymentSchema.safeParse({
    applicationId: formData.get("applicationId"),
    paymentId: formData.get("paymentId"),
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Invalid payment verification request.",
      fieldErrors: mapZodErrors(parsed.error.issues),
    };
  }

  try {
    const result = await reverifyAdminAdmissionPaymentService(parsed.data);

    revalidatePath(ADMISSION_LIST_PATH);
    revalidatePath(`${ADMISSION_LIST_PATH}/${parsed.data.applicationId}`);

    return {
      success: true,
      message: result.message,
    };
  } catch (error) {
    if (error instanceof AdminPaymentServiceError) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error("Admin payment re-verification failed:", error);

    return {
      success: false,
      message: "Unable to re-verify payment with SSLCOMMERZ. Please try again.",
    };
  }
}

export async function resolveManualRefundAction(
  _prevState: AdminPaymentActionState,
  formData: FormData,
): Promise<AdminPaymentActionState> {
  const admin = await requireAdmin();

  const rawAuditNote = formData.get("auditNote");
  const parsed = adminResolveRefundSchema.safeParse({
    applicationId: formData.get("applicationId"),
    paymentId: formData.get("paymentId"),
    refundReference: formData.get("refundReference"),
    refundAmount: formData.get("refundAmount"),
    auditNote:
      typeof rawAuditNote === "string" && rawAuditNote.trim().length > 0
        ? rawAuditNote
        : undefined,
  });

  if (!parsed.success) {
    return {
      success: false,
      message: "Please correct the refund details and try again.",
      fieldErrors: mapZodErrors(parsed.error.issues),
    };
  }

  try {
    const result = await resolveAdminManualRefundService(parsed.data, {
      id: admin.id,
      username: admin.username,
    });

    revalidatePath(ADMISSION_LIST_PATH);
    revalidatePath(`${ADMISSION_LIST_PATH}/${parsed.data.applicationId}`);

    return {
      success: true,
      message: result.message,
    };
  } catch (error) {
    if (error instanceof AdminPaymentServiceError) {
      return {
        success: false,
        message: error.message,
      };
    }

    console.error("Admin manual refund resolution failed:", error);

    return {
      success: false,
      message: "Unable to record manual refund resolution. Please try again.",
    };
  }
}
