
import "server-only";

import {
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

import {
  type AdmissionUploadFileInput,
  type AdmissionUploadRequestInput,
} from "../schemas/admission-file.schema";

import { createAdmissionUploadUrl } from "@/src/lib/supabase/storage";

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const UPLOAD_MANIFEST_TTL_SECONDS = 2 * 60 * 60; // 2 hours

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export type AdmissionUploadManifestFile = AdmissionUploadFileInput & {
  storagePath: string;
};

type AdmissionUploadManifestPayload = {
  version: 1;
  applicantClerkId: string;
  batchId: string;
  issuedAt: number;
  expiresAt: number;
  files: AdmissionUploadManifestFile[];
};

export type AuthorizedAdmissionUpload = {
  category: AdmissionUploadFileInput["category"];
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  token: string;
};

export type AdmissionUploadAuthorizationResult = {
  batchId: string;
  expiresAt: number;
  manifestToken: string;
  files: AuthorizedAdmissionUpload[];
};

// -----------------------------------------------------------------------------
// Secret
// -----------------------------------------------------------------------------

function getManifestSecret(): string {
  const secret = process.env.ADMISSION_UPLOAD_TOKEN_SECRET;

  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error(
      "ADMISSION_UPLOAD_TOKEN_SECRET must contain at least 32 bytes.",
    );
  }

  return secret;
}

// -----------------------------------------------------------------------------
// File Extensions
// -----------------------------------------------------------------------------

function getFileExtension(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";

    case "image/png":
      return "png";

    case "image/webp":
      return "webp";

    case "application/pdf":
      return "pdf";

    default:
      throw new Error("Unsupported admission file type.");
  }
}

// -----------------------------------------------------------------------------
// Manifest Signing
// -----------------------------------------------------------------------------

function signPayload(payload: string): string {
  return createHmac("sha256", getManifestSecret())
    .update(payload)
    .digest("base64url");
}

function createManifestToken(
  payload: AdmissionUploadManifestPayload,
): string {
  const encodedPayload = Buffer
    .from(JSON.stringify(payload))
    .toString("base64url");

  const signature = signPayload(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

// -----------------------------------------------------------------------------
// Create Upload Authorization
// -----------------------------------------------------------------------------

export async function authorizeAdmissionUploads(
  applicantClerkId: string,
  input: AdmissionUploadRequestInput,
): Promise<AdmissionUploadAuthorizationResult> {
  const batchId = randomUUID();

  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + UPLOAD_MANIFEST_TTL_SECONDS;

  const manifestFiles: AdmissionUploadManifestFile[] = [];

  // Generate server-controlled storage paths.
  for (const file of input.files) {
    const extension = getFileExtension(file.mimeType);

    const storagePath =
      `admissions/${batchId}/${randomUUID()}.${extension}`;

    manifestFiles.push({
      ...file,
      storagePath,
    });
  }

  // Generate signed upload credentials.
  const authorizedFiles: AuthorizedAdmissionUpload[] =
    await Promise.all(
      manifestFiles.map(async (file) => {
        const upload = await createAdmissionUploadUrl(
          file.storagePath,
        );

        return {
          category: file.category,
          originalName: file.originalName,
          mimeType: file.mimeType,
          sizeBytes: file.sizeBytes,
          storagePath: upload.path,
          token: upload.token,
        };
      }),
    );

  const manifestPayload: AdmissionUploadManifestPayload = {
    version: 1,
    applicantClerkId,
    batchId,
    issuedAt,
    expiresAt,
    files: manifestFiles,
  };

  const manifestToken = createManifestToken(manifestPayload);

  return {
    batchId,
    expiresAt,
    manifestToken,
    files: authorizedFiles,
  };
}

// -----------------------------------------------------------------------------
// Manifest Verification
// -----------------------------------------------------------------------------

export function verifyAdmissionUploadManifest(
  manifestToken: string,
  applicantClerkId: string,
): AdmissionUploadManifestPayload {
  if (
    typeof manifestToken !== "string" ||
    manifestToken.length === 0 ||
    manifestToken.length > 100_000
  ) {
    throw new Error("Invalid admission upload manifest.");
  }

  const parts = manifestToken.split(".");

  if (parts.length !== 2) {
    throw new Error("Invalid admission upload manifest.");
  }

  const [encodedPayload, receivedSignature] = parts;

  const expectedSignature = signPayload(encodedPayload);

  const receivedBuffer = Buffer.from(receivedSignature, "base64url");
  const expectedBuffer = Buffer.from(expectedSignature, "base64url");

  if (
    receivedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(receivedBuffer, expectedBuffer)
  ) {
    throw new Error("Invalid admission upload manifest signature.");
  }

  let payload: AdmissionUploadManifestPayload;

  try {
    payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as AdmissionUploadManifestPayload;
  } catch {
    throw new Error("Invalid admission upload manifest payload.");
  }

  if (
    payload.version !== 1 ||
    payload.applicantClerkId !== applicantClerkId ||
    !payload.batchId ||
    !Array.isArray(payload.files) ||
    payload.files.length < 2
  ) {
    throw new Error("Admission upload manifest does not match the applicant.");
  }

  const now = Math.floor(Date.now() / 1000);

  if (
    !Number.isInteger(payload.issuedAt) ||
    !Number.isInteger(payload.expiresAt) ||
    payload.issuedAt > now ||
    payload.expiresAt <= now ||
    payload.expiresAt - payload.issuedAt !== UPLOAD_MANIFEST_TTL_SECONDS
  ) {
    throw new Error("Admission upload manifest has expired or is invalid.");
  }

  return payload;
}
