import { auth, clerkClient } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { supabaseAdmin } from "@/src/lib/supabase/admin";

import {
  ADMISSION_FILE_RULES,
  admissionUploadFileSchema,
} from "@/src/modules/admission/schemas/admission-file.schema";

import { admissionApplicationSchema } from "@/src/modules/admission/schemas/admission-application.schema";

import {
  verifyAdmissionUploadManifest,
  type AdmissionUploadManifestFile,
} from "@/src/modules/admission/services/admission-upload-manifest.service";

import {
  AdmissionServiceError,
  submitAdmissionApplicationService,
} from "@/src/modules/admission/services/admission.service";
import { detectFileType } from "@/src/modules/admission/utils/file-signature";

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const ADMISSION_BUCKET = "admission-files";

const MAX_REQUEST_BODY_SIZE = 1024 * 1024;

// -----------------------------------------------------------------------------
// Request Schema
// -----------------------------------------------------------------------------

const admissionSubmissionSchema = z.object({
  manifestToken: z.string().min(1).max(100_000),
  application: admissionApplicationSchema,
});

// -----------------------------------------------------------------------------
// Errors
// -----------------------------------------------------------------------------

class AdmissionUploadVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdmissionUploadVerificationError";
  }
}

// -----------------------------------------------------------------------------
// File Signature Verification
// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// Validate Manifest Files
// -----------------------------------------------------------------------------

function validateManifestFiles(
  files: AdmissionUploadManifestFile[],
  batchId: string,
): void {
  const requestValidation = z
    .array(admissionUploadFileSchema)
    .min(2)
    .safeParse(
      files.map((file) => ({
        category: file.category,
        originalName: file.originalName,
        mimeType: file.mimeType,
        sizeBytes: file.sizeBytes,
      })),
    );

  if (!requestValidation.success) {
    throw new AdmissionUploadVerificationError(
      "The uploaded file information is invalid.",
    );
  }

  const photoCount = files.filter(
    (file) => file.category === "STUDENT_PHOTO",
  ).length;

  const documentCount = files.filter(
    (file) => file.category === "SUPPORTING_DOCUMENT",
  ).length;

  if (photoCount !== 1 || documentCount < 1) {
    throw new AdmissionUploadVerificationError(
      "Exactly one student photo and at least one supporting document are required.",
    );
  }

  const expectedPrefix = `admissions/${batchId}/`;

  const paths = new Set<string>();

  for (const file of files) {
    if (
      typeof file.storagePath !== "string" ||
      !file.storagePath.startsWith(expectedPrefix)
    ) {
      throw new AdmissionUploadVerificationError(
        "An invalid storage path was found.",
      );
    }

    const filename = file.storagePath.slice(expectedPrefix.length);

    // Only server-generated UUID filenames are accepted.
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$/i.test(
        filename,
      )
    ) {
      throw new AdmissionUploadVerificationError(
        "An invalid uploaded file path was found.",
      );
    }

    if (paths.has(file.storagePath)) {
      throw new AdmissionUploadVerificationError(
        "Duplicate uploaded file paths are not allowed.",
      );
    }

    paths.add(file.storagePath);

    const rules = ADMISSION_FILE_RULES[file.category];

    if (
      !rules.allowedMimeTypes.includes(file.mimeType as never) ||
      file.sizeBytes <= 0 ||
      file.sizeBytes > rules.maxSize
    ) {
      throw new AdmissionUploadVerificationError(
        "An uploaded file does not meet the file requirements.",
      );
    }

    const expectedExtension =
      file.mimeType === "image/jpeg"
        ? "jpg"
        : file.mimeType === "image/png"
          ? "png"
          : file.mimeType === "image/webp"
            ? "webp"
            : file.mimeType === "application/pdf"
              ? "pdf"
              : null;

    if (!expectedExtension || !filename.endsWith(`.${expectedExtension}`)) {
      throw new AdmissionUploadVerificationError(
        "The uploaded file extension does not match its file type.",
      );
    }
  }
}

// -----------------------------------------------------------------------------
// Verify Actual Uploaded Files
// -----------------------------------------------------------------------------

async function verifyUploadedFiles(
  files: AdmissionUploadManifestFile[],
): Promise<void> {
  for (const file of files) {
    const { data, error } = await supabaseAdmin.storage
      .from(ADMISSION_BUCKET)
      .download(file.storagePath);

    if (error || !data) {
      throw new AdmissionUploadVerificationError(
        `The uploaded file "${file.originalName}" could not be found.`,
      );
    }

    if (data.size !== file.sizeBytes) {
      throw new AdmissionUploadVerificationError(
        `The uploaded file "${file.originalName}" has an unexpected file size.`,
      );
    }

    const bytes = new Uint8Array(await data.arrayBuffer());

    const detectedType = detectFileType(bytes);

    if (!detectedType || detectedType.mimeType !== file.mimeType) {
      throw new AdmissionUploadVerificationError(
        `The uploaded file "${file.originalName}" does not match its declared file type.`,
      );
    }
  }
}

// -----------------------------------------------------------------------------
// POST /api/admission/submit
// -----------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate applicant.
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }

    // 1.1. Retrieve the authenticated applicant's primary email from Clerk.
    const clerk = await clerkClient();
    const clerkUser = await clerk.users.getUser(userId);

    const applicantEmail = clerkUser.primaryEmailAddress?.emailAddress ?? null;

    if (!applicantEmail) {
      return NextResponse.json(
        {
          error:
            "A primary email address is required to submit an admission application. Please add an email address to your account.",
        },
        { status: 400 },
      );
    }

    // 2. Limit JSON request size.
    const contentLength = Number(request.headers.get("content-length") ?? 0);

    if (contentLength > MAX_REQUEST_BODY_SIZE) {
      return NextResponse.json(
        { error: "Request body is too large." },
        { status: 413 },
      );
    }

    // 3. Parse JSON.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 },
      );
    }

    // 4. Validate request.
    const validation = admissionSubmissionSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Invalid admission submission.",
          issues: validation.error.issues,
        },
        { status: 400 },
      );
    }

    const { manifestToken, application } = validation.data;

    // 5. Verify signed upload manifest.
    let manifest;

    try {
      manifest = verifyAdmissionUploadManifest(manifestToken, userId);
    } catch {
      return NextResponse.json(
        { error: "Invalid or expired admission upload authorization." },
        { status: 400 },
      );
    }

    // 6. Validate manifest structure and file requirements.
    try {
      validateManifestFiles(manifest.files, manifest.batchId);

      // 7. Verify uploaded files in Supabase Storage.
      await verifyUploadedFiles(manifest.files);
    } catch (error) {
      if (error instanceof AdmissionUploadVerificationError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      throw error;
    }

    // 8. Prepare trusted document metadata from the manifest.
    const documents = manifest.files.map((file) => ({
      type: file.category,
      originalName: file.originalName,
      storagePath: file.storagePath,
      mimeType: file.mimeType,
      sizeBytes: file.sizeBytes,
    }));

    // 9. Create admission application.
    const admissionApplication = await submitAdmissionApplicationService(
      userId,
      manifest.batchId,
      applicantEmail,
      application,
      documents,
    );

    // 10. Return success.
    return NextResponse.json(
      {
        message: "Admission application submitted successfully.",
        data: {
          id: admissionApplication.id,
          status: admissionApplication.status,
          submittedAt: admissionApplication.submittedAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof AdmissionServiceError) {
      if (error.code === "ACTIVE_APPLICATION_EXISTS") {
        return NextResponse.json({ error: error.message }, { status: 409 });
      }

      if (error.code === "CLASS_NOT_FOUND") {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }

      if (error.code === "INVALID_ADMISSION_DATA") {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }

    console.error("Admission submission error:", error);

    return NextResponse.json(
      { error: "Could not submit the admission application." },
      { status: 500 },
    );
  }
}
