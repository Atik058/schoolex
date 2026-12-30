import { NextRequest, NextResponse } from "next/server";

import {
  handleSSLCommerzIpnService,
  parseSSLCommerzFormData,
} from "@/src/modules/payment/services/sslcommerz-notification.service";
import { logPaymentEvent } from "@/src/modules/payment/services/payment-logger";

export async function POST(request: NextRequest) {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { received: false, error: "Invalid form payload" },
      { status: 400 },
    );
  }

  const parsed = parseSSLCommerzFormData(formData);

  if (!parsed.success) {
    return NextResponse.json(
      { received: false, error: "Invalid IPN payload" },
      { status: 400 },
    );
  }

  try {
    const result = await handleSSLCommerzIpnService(parsed.data);

    return NextResponse.json(
      {
        received: result.httpStatus === 200,
        outcome: result.outcome,
        message: result.message,
      },
      { status: result.httpStatus },
    );
  } catch (error) {
    logPaymentEvent("error", {
      event: "ipn_unexpected_error",
      gateway: "SSLCOMMERZ",
      tran_id: parsed.data.tran_id,
      val_id: parsed.data.val_id,
      outcome: "error",
      reason: error instanceof Error ? error.message : "Unknown error",
    });

    return NextResponse.json(
      { received: false, error: "Unable to process notification" },
      { status: 500 },
    );
  }
}
