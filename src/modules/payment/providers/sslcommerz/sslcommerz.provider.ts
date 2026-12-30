import "server-only";

import { createHash } from "node:crypto";

import {
  ProviderCheckoutError,
  type CreateProviderPaymentInput,
  type CreateProviderPaymentOutcome,
  type PaymentProvider,
  type ReconcileProviderPaymentInput,
  type ReconcileProviderPaymentResult,
  type VerifyProviderPaymentInput,
  type VerifyProviderPaymentResult,
} from "../payment-provider.types";
import {
  getSSLCommerzEndpoints,
  loadSSLCommerzConfig,
  type SSLCommerzConfig,
} from "./sslcommerz.config";

const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;
const VERIFIED_STATUSES = new Set(["VALID", "VALIDATED"]);

type SSLCommerzSessionResponse = {
  status?: string;
  failedreason?: string;
  sessionkey?: string;
  GatewayPageURL?: string;
};

type SSLCommerzValidationResponse = {
  status?: string;
  tran_id?: string;
  val_id?: string;
  bank_tran_id?: string;
  amount?: string | number;
  currency?: string;
  currency_type?: string;
  currency_amount?: string | number;
  error?: string;
};

type SSLCommerzTransactionElement = {
  status?: string;
  tran_id?: string;
  val_id?: string;
  bank_tran_id?: string;
  amount?: string | number;
  currency?: string;
  currency_type?: string;
  currency_amount?: string | number;
};

type SSLCommerzTransactionQueryResponse = {
  APIConnect?: string;
  no_of_trans_found?: number | string;
  element?: SSLCommerzTransactionElement[];
  error?: string;
};

export type SSLCommerzProviderOptions = {
  config?: SSLCommerzConfig;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  now?: () => Date;
};

/**
 * Generates a deterministic SSLCOMMERZ `tran_id` that stays under the
 * 30-character v4 limit and uses only uppercase alphanumeric chars + `-`.
 */
export function buildSSLCommerzTranId(
  paymentId: string,
  idempotencyKey: string,
): string {
  const digest = createHash("sha256")
    .update(`${paymentId}:${idempotencyKey}`)
    .digest("hex")
    .slice(0, 24)
    .toUpperCase();

  return `SC-${digest}`;
}

function toStringValue(value: string | number | undefined): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }

  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function isAbortOrNetworkError(error: unknown): error is Error {
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return true;
  }

  return error instanceof Error;
}

function isVerifiedStatus(status: string | undefined): boolean {
  return typeof status === "string" && VERIFIED_STATUSES.has(status.trim().toUpperCase());
}

function buildVerifiedResultFromFields(fields: {
  status?: string;
  tran_id?: string;
  val_id?: string;
  bank_tran_id?: string;
  amount?: string | number;
  currency?: string;
  currency_type?: string;
  currency_amount?: string | number;
}): VerifyProviderPaymentResult {
  const normalizedStatus = toStringValue(fields.status)?.toUpperCase();
  const verified = isVerifiedStatus(normalizedStatus);

  return {
    verified,
    providerReference: toStringValue(fields.tran_id),
    amount: toStringValue(fields.amount) ?? toStringValue(fields.currency_amount),
    currency:
      toStringValue(fields.currency) ?? toStringValue(fields.currency_type),
    status: normalizedStatus,
    providerTransactionId:
      toStringValue(fields.bank_tran_id) ?? toStringValue(fields.val_id),
    validationId: toStringValue(fields.val_id),
    bankTranId: toStringValue(fields.bank_tran_id),
    responseCode: normalizedStatus ?? "SSLCOMMERZ_UNKNOWN_STATUS",
  };
}

export class SSLCommerzPaymentProvider implements PaymentProvider {
  readonly name = "SSLCOMMERZ" as const;
  readonly checkoutCreationCapabilities = {
    createIsIdempotent: false,
    reconciliation: "provider_transaction_id",
    safeToCreateAfterDefiniteNotFound: false,
  } as const;

  private readonly config: SSLCommerzConfig;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;
  private readonly now: () => Date;

  constructor(options: SSLCommerzProviderOptions = {}) {
    this.config = options.config ?? loadSSLCommerzConfig();
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.now = options.now ?? (() => new Date());
  }

  async createPayment(
    input: CreateProviderPaymentInput,
  ): Promise<CreateProviderPaymentOutcome> {
    const endpoints = getSSLCommerzEndpoints(this.config.env);
    const tranId = buildSSLCommerzTranId(input.paymentId, input.idempotencyKey);

    const body = new URLSearchParams({
      store_id: this.config.storeId,
      store_passwd: this.config.storePassword,
      total_amount: input.amount,
      currency: input.currency,
      tran_id: tranId,
      success_url: input.successUrl,
      fail_url: input.failureUrl,
      cancel_url: input.cancelUrl,
      shipping_method: "NO",
      product_name: "Admission Fee",
      product_category: "Education",
      product_profile: "non-physical-goods",
      cus_name: input.customerName.trim() || "Applicant",
      cus_email: input.customerEmail?.trim() || "no-email@schoolex.local",
      cus_add1: "N/A",
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
      cus_phone: input.customerPhone?.trim() || "01700000000",
    });

    if (input.ipnUrl) {
      body.set("ipn_url", input.ipnUrl);
    }

    let response: Response;

    try {
      response = await this.fetchFn(endpoints.sessionApiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: body.toString(),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new ProviderCheckoutError(
        "AMBIGUOUS",
        isAbortOrNetworkError(error)
          ? `SSLCOMMERZ session request failed: ${error.message}`
          : "SSLCOMMERZ session request failed.",
      );
    }

    if (response.status >= 500) {
      throw new ProviderCheckoutError(
        "AMBIGUOUS",
        `SSLCOMMERZ session API returned HTTP ${response.status}.`,
      );
    }

    let payload: SSLCommerzSessionResponse;

    try {
      payload = (await response.json()) as SSLCommerzSessionResponse;
    } catch {
      throw new ProviderCheckoutError(
        "AMBIGUOUS",
        "SSLCOMMERZ session API returned an invalid JSON response.",
      );
    }

    if (!response.ok) {
      return {
        kind: "rejected",
        responseCode: `HTTP_${response.status}`,
        message:
          toStringValue(payload.failedreason) ??
          `SSLCOMMERZ session API rejected request with HTTP ${response.status}.`,
      };
    }

    const status = toStringValue(payload.status)?.toUpperCase();

    if (status !== "SUCCESS") {
      return {
        kind: "rejected",
        responseCode: status ?? "SSLCOMMERZ_FAILED",
        message:
          toStringValue(payload.failedreason) ??
          "SSLCOMMERZ rejected session creation.",
      };
    }

    const checkoutUrl = toStringValue(payload.GatewayPageURL);

    if (!checkoutUrl) {
      throw new ProviderCheckoutError(
        "AMBIGUOUS",
        "SSLCOMMERZ returned SUCCESS without a GatewayPageURL.",
      );
    }

    const expiresAt = new Date(
      this.now().getTime() + this.config.checkoutTtlMinutes * 60_000,
    );

    return {
      kind: "created",
      providerReference: tranId,
      sessionId: toStringValue(payload.sessionkey),
      checkoutUrl,
      expiresAt,
    };
  }

  async verifyPayment(
    input: VerifyProviderPaymentInput,
  ): Promise<VerifyProviderPaymentResult> {
    if (input.validationId?.trim()) {
      return this.verifyByValidationId(input.validationId.trim());
    }

    return this.verifyByTranId(input.providerReference);
  }

  async reconcileCheckout(
    input: ReconcileProviderPaymentInput,
  ): Promise<ReconcileProviderPaymentResult> {
    const tranId =
      input.providerReference ??
      buildSSLCommerzTranId(input.paymentId, input.idempotencyKey);

    let payload: SSLCommerzTransactionQueryResponse;

    try {
      payload = await this.queryByTranId(tranId);
    } catch (error) {
      return {
        kind: "unknown",
        message:
          error instanceof Error
            ? error.message
            : "SSLCOMMERZ transaction query failed.",
      };
    }

    const apiConnect = toStringValue(payload.APIConnect)?.toUpperCase();

    if (apiConnect !== "DONE") {
      return {
        kind: "unknown",
        message:
          toStringValue(payload.error) ??
          `SSLCOMMERZ transaction query returned APIConnect=${apiConnect ?? "UNKNOWN"}.`,
      };
    }

    const count = Number(payload.no_of_trans_found ?? 0);

    if (!Number.isFinite(count) || count === 0) {
      return {
        kind: "definitely_not_found_and_safe_to_create",
      };
    }

    const elements = Array.isArray(payload.element) ? payload.element : [];
    const matching = elements.find(
      (element) => toStringValue(element.tran_id) === tranId,
    );

    if (!matching) {
      return {
        kind: "unknown",
        message:
          "SSLCOMMERZ reported transactions found but none matched tran_id.",
      };
    }

    return {
      kind: "found",
      providerReference: tranId,
      sessionId: input.providerSessionId,
    };
  }

  private async verifyByValidationId(
    validationId: string,
  ): Promise<VerifyProviderPaymentResult> {
    const endpoints = getSSLCommerzEndpoints(this.config.env);
    const url = new URL(endpoints.validationApiUrl);

    url.searchParams.set("val_id", validationId);
    url.searchParams.set("store_id", this.config.storeId);
    url.searchParams.set("store_passwd", this.config.storePassword);
    url.searchParams.set("v", "1");
    url.searchParams.set("format", "json");

    const response = await this.fetchFn(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      throw new Error(
        `SSLCOMMERZ order validation API returned HTTP ${response.status}.`,
      );
    }

    const payload = (await response.json()) as SSLCommerzValidationResponse;

    return buildVerifiedResultFromFields(payload);
  }

  private async verifyByTranId(
    tranId: string,
  ): Promise<VerifyProviderPaymentResult> {
    const payload = await this.queryByTranId(tranId);
    const apiConnect = toStringValue(payload.APIConnect)?.toUpperCase();

    if (apiConnect !== "DONE") {
      throw new Error(
        `SSLCOMMERZ transaction query returned APIConnect=${apiConnect ?? "UNKNOWN"}.`,
      );
    }

    const count = Number(payload.no_of_trans_found ?? 0);

    if (!Number.isFinite(count) || count <= 0) {
      return {
        verified: false,
        responseCode: "SSLCOMMERZ_NOT_FOUND",
      };
    }

    const elements = Array.isArray(payload.element) ? payload.element : [];
    const matchingElements = elements.filter(
      (element) => toStringValue(element.tran_id) === tranId,
    );

    const verifiedElement = matchingElements.find((element) =>
      isVerifiedStatus(element.status),
    );

    if (verifiedElement) {
      return buildVerifiedResultFromFields(verifiedElement);
    }

    const firstElement = matchingElements[0];

    if (firstElement) {
      return buildVerifiedResultFromFields(firstElement);
    }

    return {
      verified: false,
      responseCode: "SSLCOMMERZ_TRAN_ID_MISMATCH",
    };
  }

  private async queryByTranId(
    tranId: string,
  ): Promise<SSLCommerzTransactionQueryResponse> {
    const endpoints = getSSLCommerzEndpoints(this.config.env);
    const url = new URL(endpoints.transactionQueryApiUrl);

    url.searchParams.set("tran_id", tranId);
    url.searchParams.set("store_id", this.config.storeId);
    url.searchParams.set("store_passwd", this.config.storePassword);
    url.searchParams.set("format", "json");

    const response = await this.fetchFn(url.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      throw new Error(
        `SSLCOMMERZ transaction query API returned HTTP ${response.status}.`,
      );
    }

    return (await response.json()) as SSLCommerzTransactionQueryResponse;
  }
}
