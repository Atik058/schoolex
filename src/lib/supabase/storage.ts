
import "server-only";

import { supabaseAdmin } from "./admin";

const ADMISSION_BUCKET = "admission-files";

const DEFAULT_SIGNED_URL_EXPIRY = 5 * 60; // 5 minutes

/**
 * Prevent unsafe or malformed storage paths.
 */
function validateStoragePath(path: string): void {
  if (
    !path ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.split("/").some((segment) => !segment || segment === "." || segment === "..")
  ) {
    throw new Error("Invalid storage path.");
  }
}

/**
 * Upload a file to the private admission bucket.
 *
 * The caller must validate file type and size before uploading.
 * Use a generated filename rather than the original filename.
 */
export async function uploadAdmissionFile(
  path: string,
  file: File,
  contentType: string,
) {
  validateStoragePath(path);

  const { data, error } = await supabaseAdmin.storage
    .from(ADMISSION_BUCKET)
    .upload(path, file, {
      contentType,
      upsert: false,
      cacheControl: "3600",
    });

  if (error) {
    throw new Error(`Admission file upload failed: ${error.message}`);
  }

  return {
    path: data.path,
    fullPath: data.fullPath,
    id: data.id,
  };
}

/**
 * Generate a temporary URL for viewing a private file.
 */
export async function createAdmissionSignedUrl(
  path: string,
  expiresIn = DEFAULT_SIGNED_URL_EXPIRY,
): Promise<string> {
  validateStoragePath(path);

  if (!Number.isInteger(expiresIn) || expiresIn <= 0) {
    throw new Error("Signed URL expiry must be a positive integer.");
  }

  const { data, error } = await supabaseAdmin.storage
    .from(ADMISSION_BUCKET)
    .createSignedUrl(path, expiresIn);

  if (error) {
    throw new Error(`Could not create signed URL: ${error.message}`);
  }

  return data.signedUrl;
}

/**
 * Delete a file from the private admission bucket.
 */
export async function deleteAdmissionFile(path: string): Promise<void> {
  validateStoragePath(path);

  const { error } = await supabaseAdmin.storage
    .from(ADMISSION_BUCKET)
    .remove([path]);

  if (error) {
    throw new Error(`Admission file deletion failed: ${error.message}`);
  }
}


export async function createAdmissionUploadUrl(path: string) {
  validateStoragePath(path);

  const { data, error } = await supabaseAdmin.storage
    .from(ADMISSION_BUCKET)
    .createSignedUploadUrl(path, { upsert: false });

  if (error) {
    throw new Error(`Could not authorize file upload: ${error.message}`);
  }

  return {
    path: data.path,
    token: data.token,
  };
}