
import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

import { admissionUploadRequestSchema } from "@/src/modules/admission/schemas/admission-file.schema";

import {
  authorizeAdmissionUploads,
} from "@/src/modules/admission/services/admission-upload-manifest.service";

// -----------------------------------------------------------------------------
// POST /api/admission/upload/authorize
// -----------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    // 1. Verify applicant authentication.
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }

    // 2. Parse request body.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    // 3. Validate requested files.
    const validation = admissionUploadRequestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid upload request.",
          issues: validation.error.issues,
        },
        { status: 400 },
      );
    }

    // 4. Generate server-authorized upload credentials.
    const authorization = await authorizeAdmissionUploads(
      userId,
      validation.data,
    );

    // 5. Return upload credentials and signed manifest.
    return NextResponse.json(
      {
        message: "Upload authorization created successfully.",
        data: authorization,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("Admission upload authorization error:", error);

    return NextResponse.json(
      { error: "Could not authorize admission file uploads." },
      { status: 500 },
    );
  }
}
