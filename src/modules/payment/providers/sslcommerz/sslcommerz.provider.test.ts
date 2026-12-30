import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ProviderCheckoutError } from "../payment-provider.types";
import {
  DEFAULT_SSLCOMMERZ_CHECKOUT_TTL_MINUTES,
  getSSLCommerzEndpoints,
  loadSSLCommerzConfig,
} from "./sslcommerz.config";
import {
  buildSSLCommerzTranId,
  SSLCommerzPaymentProvider,
} from "./sslcommerz.provider";

const baseConfig = {
  storeId: "test_store_id",
  storePassword: "test_store_password",
  env: "sandbox" as const,
  checkoutTtlMinutes: 30,
};

const baseCreateInput = {
  paymentId: "550e8400-e29b-41d4-a716-446655440000",
  idempotencyKey: "550e8400-e29b-41d4-a716-446655440001",
  amount: "600.00",
  currency: "BDT",
  customerName: "Test Guardian",
  customerEmail: "guardian@example.test",
  customerPhone: "01711111111",
  successUrl: "https://example.test/api/payment/sslcommerz/success",
  cancelUrl: "https://example.test/api/payment/sslcommerz/cancel",
  failureUrl: "https://example.test/api/payment/sslcommerz/fail",
  ipnUrl: "https://example.test/api/payment/sslcommerz/ipn",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("SSLCOMMERZ config", () => {
  it("loads valid sandbox config with default TTL", () => {
    const config = loadSSLCommerzConfig({
      SSLCOMMERZ_STORE_ID: "store_1",
      SSLCOMMERZ_STORE_PASSWORD: "secret_1",
      SSLCOMMERZ_ENV: "sandbox",
    });

    assert.equal(config.storeId, "store_1");
    assert.equal(config.storePassword, "secret_1");
    assert.equal(config.env, "sandbox");
    assert.equal(config.checkoutTtlMinutes, DEFAULT_SSLCOMMERZ_CHECKOUT_TTL_MINUTES);
  });

  it("supports custom SSLCOMMERZ_CHECKOUT_TTL_MINUTES", () => {
    const config = loadSSLCommerzConfig({
      SSLCOMMERZ_STORE_ID: "store_1",
      SSLCOMMERZ_STORE_PASSWORD: "secret_1",
      SSLCOMMERZ_ENV: "live",
      SSLCOMMERZ_CHECKOUT_TTL_MINUTES: "45",
    });

    assert.equal(config.checkoutTtlMinutes, 45);
  });

  it("rejects missing or invalid env values", () => {
    assert.throws(
      () =>
        loadSSLCommerzConfig({
          SSLCOMMERZ_STORE_ID: "",
          SSLCOMMERZ_ENV: "invalid",
        }),
      /Invalid SSLCOMMERZ configuration/,
    );
  });

  it("returns sandbox and live official endpoints", () => {
    const sandbox = getSSLCommerzEndpoints("sandbox");
    const live = getSSLCommerzEndpoints("live");

    assert.equal(
      sandbox.sessionApiUrl,
      "https://sandbox.sslcommerz.com/gwprocess/v4/api.php",
    );
    assert.equal(
      live.sessionApiUrl,
      "https://securepay.sslcommerz.com/gwprocess/v4/api.php",
    );
    assert.equal(
      sandbox.validationApiUrl,
      "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php",
    );
    assert.equal(
      live.transactionQueryApiUrl,
      "https://securepay.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php",
    );
    assert.equal(
      live.embedScriptUrl,
      "https://seamless-epay.sslcommerz.com/embed.min.js",
    );
  });
});

describe("SSLCommerzPaymentProvider", () => {
  it("declares conservative non-idempotent capabilities with tran_id reconciliation", () => {
    const provider = new SSLCommerzPaymentProvider({ config: baseConfig });

    assert.equal(provider.name, "SSLCOMMERZ");
    assert.deepEqual(provider.checkoutCreationCapabilities, {
      createIsIdempotent: false,
      reconciliation: "provider_transaction_id",
      safeToCreateAfterDefiniteNotFound: false,
    });
  });

  it("builds deterministic tran_id within 30 characters", () => {
    const first = buildSSLCommerzTranId(
      baseCreateInput.paymentId,
      baseCreateInput.idempotencyKey,
    );
    const second = buildSSLCommerzTranId(
      baseCreateInput.paymentId,
      baseCreateInput.idempotencyKey,
    );
    const different = buildSSLCommerzTranId(
      baseCreateInput.paymentId,
      "550e8400-e29b-41d4-a716-446655440099",
    );

    assert.equal(first, second);
    assert.notEqual(first, different);
    assert.ok(first.length <= 30, `Expected <= 30 chars, got ${first.length}`);
    assert.match(first, /^[A-Z0-9-]+$/);
  });

  it("creates a checkout session and sends form-encoded payload", async () => {
    const fixedNow = new Date("2026-12-30T10:00:00.000Z");
    let capturedUrl = "";
    let capturedBody = "";

    const provider = new SSLCommerzPaymentProvider({
      config: baseConfig,
      now: () => fixedNow,
      fetchFn: async (url, init) => {
        capturedUrl = String(url);
        capturedBody = String(init?.body ?? "");

        return jsonResponse({
          status: "SUCCESS",
          failedreason: "",
          sessionkey: "SESSION_KEY_123",
          GatewayPageURL: "https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?Q=pay&sessionkey=SESSION_KEY_123",
        });
      },
    });

    const result = await provider.createPayment(baseCreateInput);
    const expectedTranId = buildSSLCommerzTranId(
      baseCreateInput.paymentId,
      baseCreateInput.idempotencyKey,
    );

    assert.equal(
      capturedUrl,
      "https://sandbox.sslcommerz.com/gwprocess/v4/api.php",
    );

    const params = new URLSearchParams(capturedBody);
    assert.equal(params.get("store_id"), baseConfig.storeId);
    assert.equal(params.get("store_passwd"), baseConfig.storePassword);
    assert.equal(params.get("total_amount"), "600.00");
    assert.equal(params.get("currency"), "BDT");
    assert.equal(params.get("tran_id"), expectedTranId);
    assert.equal(params.get("ipn_url"), baseCreateInput.ipnUrl);

    assert.equal(result.kind, "created");
    if (result.kind === "created") {
      assert.equal(result.providerReference, expectedTranId);
      assert.equal(result.sessionId, "SESSION_KEY_123");
      assert.equal(
        result.checkoutUrl,
        "https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?Q=pay&sessionkey=SESSION_KEY_123",
      );
      assert.equal(
        result.expiresAt?.toISOString(),
        "2026-12-30T10:30:00.000Z",
      );
    }
  });

  it("returns rejected outcome when SSLCOMMERZ explicitly fails session creation", async () => {
    const provider = new SSLCommerzPaymentProvider({
      config: baseConfig,
      fetchFn: async () =>
        jsonResponse({
          status: "FAILED",
          failedreason: "Invalid Store ID",
        }),
    });

    const result = await provider.createPayment(baseCreateInput);

    assert.deepEqual(result, {
      kind: "rejected",
      responseCode: "FAILED",
      message: "Invalid Store ID",
    });
  });

  it("throws AMBIGUOUS ProviderCheckoutError on network timeout or 5xx", async () => {
    const timeoutProvider = new SSLCommerzPaymentProvider({
      config: baseConfig,
      fetchFn: async () => {
        throw new DOMException("Timed out", "TimeoutError");
      },
    });

    await assert.rejects(
      () => timeoutProvider.createPayment(baseCreateInput),
      (error: unknown) =>
        error instanceof ProviderCheckoutError && error.outcome === "AMBIGUOUS",
    );

    const serverErrorProvider = new SSLCommerzPaymentProvider({
      config: baseConfig,
      fetchFn: async () => jsonResponse({ error: "gateway down" }, 502),
    });

    await assert.rejects(
      () => serverErrorProvider.createPayment(baseCreateInput),
      (error: unknown) =>
        error instanceof ProviderCheckoutError && error.outcome === "AMBIGUOUS",
    );
  });

  it("verifies VALID and VALIDATED responses via validationserverAPI.php", async () => {
    const tranId = buildSSLCommerzTranId(
      baseCreateInput.paymentId,
      baseCreateInput.idempotencyKey,
    );

    for (const status of ["VALID", "VALIDATED"]) {
      let capturedUrl = "";
      const provider = new SSLCommerzPaymentProvider({
        config: baseConfig,
        fetchFn: async (url) => {
          capturedUrl = String(url);

          return jsonResponse({
            status,
            tran_id: tranId,
            val_id: "VAL_ID_123",
            bank_tran_id: "BANK_TRAN_456",
            amount: "600.00",
            currency: "BDT",
          });
        },
      });

      const result = await provider.verifyPayment({
        paymentId: baseCreateInput.paymentId,
        providerReference: tranId,
        amount: "600.00",
        currency: "BDT",
        validationId: "VAL_ID_123",
      });

      assert.ok(capturedUrl.includes("/validator/api/validationserverAPI.php"));
      assert.ok(capturedUrl.includes("val_id=VAL_ID_123"));
      assert.equal(result.verified, true);
      assert.equal(result.status, status);
      assert.equal(result.providerReference, tranId);
      assert.equal(result.amount, "600.00");
      assert.equal(result.currency, "BDT");
      assert.equal(result.validationId, "VAL_ID_123");
      assert.equal(result.bankTranId, "BANK_TRAN_456");
      assert.equal(result.providerTransactionId, "BANK_TRAN_456");
    }
  });

  it("returns verified=false for non-valid validation status", async () => {
    const tranId = buildSSLCommerzTranId(
      baseCreateInput.paymentId,
      baseCreateInput.idempotencyKey,
    );
    const provider = new SSLCommerzPaymentProvider({
      config: baseConfig,
      fetchFn: async () =>
        jsonResponse({
          status: "FAILED",
          tran_id: tranId,
          val_id: "VAL_ID_999",
          amount: "600.00",
          currency: "BDT",
        }),
    });

    const result = await provider.verifyPayment({
      paymentId: baseCreateInput.paymentId,
      providerReference: tranId,
      amount: "600.00",
      currency: "BDT",
      validationId: "VAL_ID_999",
    });

    assert.equal(result.verified, false);
    assert.equal(result.status, "FAILED");
  });

  it("falls back to merchantTransIDvalidationAPI.php when val_id is absent", async () => {
    const tranId = buildSSLCommerzTranId(
      baseCreateInput.paymentId,
      baseCreateInput.idempotencyKey,
    );
    const provider = new SSLCommerzPaymentProvider({
      config: baseConfig,
      fetchFn: async (url) => {
        assert.ok(
          String(url).includes("/validator/api/merchantTransIDvalidationAPI.php"),
        );

        return jsonResponse({
          APIConnect: "DONE",
          no_of_trans_found: 1,
          element: [
            {
              status: "VALID",
              tran_id: tranId,
              val_id: "VAL_FROM_QUERY",
              bank_tran_id: "BANK_FROM_QUERY",
              amount: "600.00",
              currency: "BDT",
            },
          ],
        });
      },
    });

    const result = await provider.verifyPayment({
      paymentId: baseCreateInput.paymentId,
      providerReference: tranId,
      amount: "600.00",
      currency: "BDT",
    });

    assert.equal(result.verified, true);
    assert.equal(result.validationId, "VAL_FROM_QUERY");
    assert.equal(result.bankTranId, "BANK_FROM_QUERY");
  });

  it("reconciles checkout via tran_id query (found, not found, unknown)", async () => {
    const tranId = buildSSLCommerzTranId(
      baseCreateInput.paymentId,
      baseCreateInput.idempotencyKey,
    );

    const foundProvider = new SSLCommerzPaymentProvider({
      config: baseConfig,
      fetchFn: async () =>
        jsonResponse({
          APIConnect: "DONE",
          no_of_trans_found: 1,
          element: [{ tran_id: tranId, status: "PENDING" }],
        }),
    });

    assert.deepEqual(
      await foundProvider.reconcileCheckout({
        paymentId: baseCreateInput.paymentId,
        idempotencyKey: baseCreateInput.idempotencyKey,
        providerReference: tranId,
        providerSessionId: "SESSION_1",
      }),
      {
        kind: "found",
        providerReference: tranId,
        sessionId: "SESSION_1",
      },
    );

    const notFoundProvider = new SSLCommerzPaymentProvider({
      config: baseConfig,
      fetchFn: async () =>
        jsonResponse({
          APIConnect: "DONE",
          no_of_trans_found: 0,
          element: [],
        }),
    });

    assert.deepEqual(
      await notFoundProvider.reconcileCheckout({
        paymentId: baseCreateInput.paymentId,
        idempotencyKey: baseCreateInput.idempotencyKey,
        providerReference: tranId,
      }),
      { kind: "definitely_not_found_and_safe_to_create" },
    );

    const errorProvider = new SSLCommerzPaymentProvider({
      config: baseConfig,
      fetchFn: async () =>
        jsonResponse({
          APIConnect: "INVALID_REQUEST",
          error: "bad credentials",
        }),
    });

    const unknownResult = await errorProvider.reconcileCheckout({
      paymentId: baseCreateInput.paymentId,
      idempotencyKey: baseCreateInput.idempotencyKey,
      providerReference: tranId,
    });

    assert.equal(unknownResult.kind, "unknown");
  });
});
