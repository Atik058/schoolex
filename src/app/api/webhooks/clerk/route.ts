
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const event = await verifyWebhook(req);

    // Schoolex does not currently need to process Clerk webhook events.
    // Official user accounts are created through the admin workflows.
    return NextResponse.json({
      received: true,
      eventType: event.type,
    });
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 400 },
    );
  }
}
