import { z } from "zod";

// -----------------------------------------------------------------------------
// PAYLOAD SCHEMA & PARSING
// -----------------------------------------------------------------------------

const optionalTrimmedString = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : undefined))
  .optional();

export const sslcommerzCallbackPayloadSchema = z.object({
  tran_id: z.string().trim().min(1, "tran_id is required"),
  val_id: optionalTrimmedString,
  status: optionalTrimmedString,
  amount: optionalTrimmedString,
  currency: optionalTrimmedString,
  bank_tran_id: optionalTrimmedString,
  store_id: optionalTrimmedString,
});

export type SSLCommerzCallbackPayload = z.infer<
  typeof sslcommerzCallbackPayloadSchema
>;

function readFormString(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

export function parseSSLCommerzFormData(formData: FormData) {
  return sslcommerzCallbackPayloadSchema.safeParse({
    tran_id: readFormString(formData, "tran_id"),
    val_id: readFormString(formData, "val_id"),
    status: readFormString(formData, "status"),
    amount: readFormString(formData, "amount"),
    currency: readFormString(formData, "currency"),
    bank_tran_id: readFormString(formData, "bank_tran_id"),
    store_id: readFormString(formData, "store_id"),
  });
}

// -----------------------------------------------------------------------------
// SAFE REDIRECT URL HELPER
// -----------------------------------------------------------------------------

export function buildSSLCommerzStatusRedirectUrl(
  requestUrl: string,
  paymentState: "success" | "failed" | "cancelled",
): URL {
  const configuredBaseUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  let baseUrl = new URL(requestUrl).origin;

  if (configuredBaseUrl) {
    try {
      baseUrl = new URL(configuredBaseUrl).origin;
    } catch {
      // Fall back to the request origin if NEXT_PUBLIC_APP_URL is invalid.
    }
  }

  return new URL(`/admission/status?payment=${paymentState}`, baseUrl);
}
