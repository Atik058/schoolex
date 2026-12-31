import { NextRequest, NextResponse } from "next/server";

import {
  buildSSLCommerzStatusRedirectUrl,
  handleSSLCommerzSuccessCallbackService,
} from "@/src/modules/payment/services/sslcommerz-notification.service";
import { logPaymentEvent } from "@/src/modules/payment/services/payment-logger";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    await handleSSLCommerzSuccessCallbackService(formData);
  } catch (error) {
    logPaymentEvent("warn", {
      event: "callback_error",
      gateway: "SSLCOMMERZ",
      outcome: "parse_error",
      reason: error instanceof Error ? error.message : "Unknown error",
    });
  }

  const redirectUrl = buildSSLCommerzStatusRedirectUrl(
    request.url,
    "success",
  );

  return NextResponse.redirect(redirectUrl, { status: 303 });
}
