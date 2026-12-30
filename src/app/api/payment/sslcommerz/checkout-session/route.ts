import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { getApplicantAdmissionPaymentService } from "@/src/modules/admission/services/admission.service";
import {
  getSSLCommerzCheckoutViewState,
  isSafeSSLCommerzCheckoutUrl,
} from "@/src/modules/payment/services/sslcommerz-checkout.utils";

async function extractPaymentId(request: Request): Promise<string | null> {
  const url = new URL(request.url);
  const fromQuery = url.searchParams.get("paymentId")?.trim();
  if (fromQuery) {
    return fromQuery;
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  try {
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;
      if (typeof body.paymentId === "string" && body.paymentId.trim()) {
        return body.paymentId.trim();
      }
      if (typeof body.order === "string" && body.order.trim()) {
        return body.order.trim();
      }
    } else if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const formData = await request.formData();
      const raw = formData.get("paymentId") ?? formData.get("order");
      if (typeof raw === "string" && raw.trim()) {
        return raw.trim();
      }
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Returns the already-created SSLCOMMERZ GatewayPageURL for an authenticated
 * applicant's active payment attempt. Used by Easy Checkout `embed.min.js`.
 *
 * IMPORTANT: Never creates a new AdmissionPayment row when the popup is opened,
 * closed, or reopened.
 */
export async function POST(request: Request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json(
      {
        status: "fail",
        data: null,
        message: "Authentication required.",
      },
      { status: 401 },
    );
  }

  const paymentId = await extractPaymentId(request);

  if (!paymentId) {
    return NextResponse.json(
      {
        status: "fail",
        data: null,
        message: "paymentId is required.",
      },
      { status: 400 },
    );
  }

  const result = await getApplicantAdmissionPaymentService(paymentId, userId);

  if (!result || result.payment.gateway !== "SSLCOMMERZ") {
    return NextResponse.json(
      {
        status: "fail",
        data: null,
        message: "Active SSLCOMMERZ payment attempt not found.",
      },
      { status: 404 },
    );
  }

  const viewState = getSSLCommerzCheckoutViewState({
    status: result.payment.status,
    checkoutCreationState: result.payment.checkoutCreationState,
    checkoutUrl: result.payment.checkoutUrl,
    checkoutExpiresAt: result.payment.checkoutExpiresAt,
  });

  if (
    viewState !== "ready" ||
    !isSafeSSLCommerzCheckoutUrl(result.payment.checkoutUrl)
  ) {
    return NextResponse.json(
      {
        status: "fail",
        data: null,
        message: "This payment attempt is not ready for checkout.",
      },
      { status: 409 },
    );
  }

  return NextResponse.json({
    status: "success",
    data: result.payment.checkoutUrl,
    logo: "",
  });
}
