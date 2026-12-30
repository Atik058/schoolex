import { NextRequest, NextResponse } from "next/server";

import { buildSSLCommerzStatusRedirectUrl } from "@/src/modules/payment/services/sslcommerz-notification.service";

export async function POST(request: NextRequest) {
  // Browser cancel callbacks are never treated as proof of payment state.
  // Final status is always derived from authoritative server-side records/IPN.
  const redirectUrl = buildSSLCommerzStatusRedirectUrl(
    request.url,
    "cancelled",
  );

  return NextResponse.redirect(redirectUrl, { status: 303 });
}
