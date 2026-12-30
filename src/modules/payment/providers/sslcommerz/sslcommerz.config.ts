import "server-only";

import { z } from "zod";

export const DEFAULT_SSLCOMMERZ_CHECKOUT_TTL_MINUTES = 30;

const sslcommerzEnvSchema = z.object({
  SSLCOMMERZ_STORE_ID: z.string().trim().min(1, "SSLCOMMERZ_STORE_ID is required."),
  SSLCOMMERZ_STORE_PASSWORD: z
    .string()
    .trim()
    .min(1, "SSLCOMMERZ_STORE_PASSWORD is required."),
  SSLCOMMERZ_ENV: z.enum(["sandbox", "live"], {
    message: 'SSLCOMMERZ_ENV must be "sandbox" or "live".',
  }),
  SSLCOMMERZ_CHECKOUT_TTL_MINUTES: z.preprocess(
    (value) => {
      if (value === undefined || value === null || value === "") {
        return undefined;
      }

      return Number(value);
    },
    z
      .number()
      .int("SSLCOMMERZ_CHECKOUT_TTL_MINUTES must be an integer.")
      .positive("SSLCOMMERZ_CHECKOUT_TTL_MINUTES must be greater than 0.")
      .max(1440, "SSLCOMMERZ_CHECKOUT_TTL_MINUTES must be at most 1440.")
      .optional(),
  ),
});

export type SSLCommerzEnvironment = "sandbox" | "live";

export type SSLCommerzConfig = {
  storeId: string;
  storePassword: string;
  env: SSLCommerzEnvironment;
  checkoutTtlMinutes: number;
};

export type SSLCommerzEndpoints = {
  sessionApiUrl: string;
  validationApiUrl: string;
  transactionQueryApiUrl: string;
  embedScriptUrl: string;
};

export function getSSLCommerzEndpoints(
  env: SSLCommerzEnvironment,
): SSLCommerzEndpoints {
  if (env === "live") {
    return {
      sessionApiUrl: "https://securepay.sslcommerz.com/gwprocess/v4/api.php",
      validationApiUrl:
        "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php",
      transactionQueryApiUrl:
        "https://securepay.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php",
      embedScriptUrl: "https://seamless-epay.sslcommerz.com/embed.min.js",
    };
  }

  return {
    sessionApiUrl: "https://sandbox.sslcommerz.com/gwprocess/v4/api.php",
    validationApiUrl:
      "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php",
    transactionQueryApiUrl:
      "https://sandbox.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php",
    embedScriptUrl: "https://sandbox.sslcommerz.com/embed.min.js",
  };
}

export function loadSSLCommerzConfig(
  env: Record<string, string | undefined> = process.env,
): SSLCommerzConfig {
  const parsed = sslcommerzEnvSchema.safeParse({
    SSLCOMMERZ_STORE_ID: env.SSLCOMMERZ_STORE_ID,
    SSLCOMMERZ_STORE_PASSWORD: env.SSLCOMMERZ_STORE_PASSWORD,
    SSLCOMMERZ_ENV: env.SSLCOMMERZ_ENV,
    SSLCOMMERZ_CHECKOUT_TTL_MINUTES: env.SSLCOMMERZ_CHECKOUT_TTL_MINUTES,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => issue.message)
      .join(" ");

    throw new Error(`Invalid SSLCOMMERZ configuration: ${issues}`);
  }

  return {
    storeId: parsed.data.SSLCOMMERZ_STORE_ID,
    storePassword: parsed.data.SSLCOMMERZ_STORE_PASSWORD,
    env: parsed.data.SSLCOMMERZ_ENV,
    checkoutTtlMinutes:
      parsed.data.SSLCOMMERZ_CHECKOUT_TTL_MINUTES ??
      DEFAULT_SSLCOMMERZ_CHECKOUT_TTL_MINUTES,
  };
}
