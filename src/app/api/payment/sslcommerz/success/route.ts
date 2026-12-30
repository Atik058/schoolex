import { NextRequest, NextResponse } from "next/server";

import {
  buildSSLCommerzStatusRedirectUrl,
  handleSSLCommerzSuccessCallbackService,
} from "@/src/modules/payment/services/sslcommerz-notification.service";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    await handleSSLCommerzSuccessCallbackService(formData);
  } catch (error) {
    console.warn("[sslcommerz-success] Unable to parse callback payload", {
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }

  const redirectUrl = buildSSLCommerzStatusRedirectUrl(
    request.url,
    "success",
  );

  return NextResponse.redirect(redirectUrl, { status: 303 });
}
