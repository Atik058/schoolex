import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getPaymentStatusBanner,
  getSSLCommerzCheckoutViewState,
  isSafeSSLCommerzCheckoutUrl,
} from "./sslcommerz-checkout.utils";

describe("sslcommerz-checkout.utils", () => {
  describe("isSafeSSLCommerzCheckoutUrl", () => {
    it("accepts HTTPS sandbox and live SSLCOMMERZ URLs", () => {
      assert.equal(
        isSafeSSLCommerzCheckoutUrl(
          "https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?Q=pay&sessionkey=abc",
        ),
        true,
      );
      assert.equal(
        isSafeSSLCommerzCheckoutUrl(
          "https://securepay.sslcommerz.com/gwprocess/v4/gw.php?Q=pay&sessionkey=abc",
        ),
        true,
      );
      assert.equal(
        isSafeSSLCommerzCheckoutUrl("https://sslcommerz.com/pay"),
        true,
      );
    });

    it("rejects non-HTTPS, non-SSLCOMMERZ, and malformed URLs", () => {
      assert.equal(
        isSafeSSLCommerzCheckoutUrl(
          "http://sandbox.sslcommerz.com/gwprocess/v4/gw.php",
        ),
        false,
      );
      assert.equal(
        isSafeSSLCommerzCheckoutUrl("https://evil.example.com/sslcommerz.com"),
        false,
      );
      assert.equal(
        isSafeSSLCommerzCheckoutUrl("https://sslcommerz.com.evil.com/pay"),
        false,
      );
      assert.equal(isSafeSSLCommerzCheckoutUrl("javascript:alert(1)"), false);
      assert.equal(isSafeSSLCommerzCheckoutUrl(""), false);
      assert.equal(isSafeSSLCommerzCheckoutUrl(null), false);
    });
  });

  describe("getSSLCommerzCheckoutViewState", () => {
    const now = new Date("2026-12-30T12:00:00.000Z");
    const future = new Date("2026-12-30T12:30:00.000Z");
    const past = new Date("2026-12-30T11:30:00.000Z");
    const safeUrl = "https://sandbox.sslcommerz.com/gwprocess/v4/gw.php?Q=pay";

    it("returns ready for CREATED attempt with safe checkout URL and future expiry", () => {
      assert.equal(
        getSSLCommerzCheckoutViewState(
          {
            status: "INITIATED",
            checkoutCreationState: "CREATED",
            checkoutUrl: safeUrl,
            checkoutExpiresAt: future,
          },
          now,
        ),
        "ready",
      );
    });

    it("returns awaiting_finalization when status is PAID", () => {
      assert.equal(
        getSSLCommerzCheckoutViewState(
          {
            status: "PAID",
            checkoutCreationState: "CREATED",
            checkoutUrl: safeUrl,
            checkoutExpiresAt: past,
          },
          now,
        ),
        "awaiting_finalization",
      );
    });

    it("returns expired when status is EXPIRED or checkoutExpiresAt has passed", () => {
      assert.equal(
        getSSLCommerzCheckoutViewState(
          {
            status: "EXPIRED",
            checkoutCreationState: "CREATED",
            checkoutUrl: safeUrl,
            checkoutExpiresAt: future,
          },
          now,
        ),
        "expired",
      );

      assert.equal(
        getSSLCommerzCheckoutViewState(
          {
            status: "INITIATED",
            checkoutCreationState: "CREATED",
            checkoutUrl: safeUrl,
            checkoutExpiresAt: past,
          },
          now,
        ),
        "expired",
      );
    });

    it("returns unknown, failed, claimed, and unavailable appropriately", () => {
      assert.equal(
        getSSLCommerzCheckoutViewState(
          {
            status: "PENDING",
            checkoutCreationState: "UNKNOWN",
            checkoutUrl: null,
            checkoutExpiresAt: future,
          },
          now,
        ),
        "unknown",
      );

      assert.equal(
        getSSLCommerzCheckoutViewState(
          {
            status: "PENDING",
            checkoutCreationState: "FAILED",
            checkoutUrl: null,
            checkoutExpiresAt: future,
          },
          now,
        ),
        "failed",
      );

      assert.equal(
        getSSLCommerzCheckoutViewState(
          {
            status: "PENDING",
            checkoutCreationState: "CLAIMED",
            checkoutUrl: null,
            checkoutExpiresAt: future,
          },
          now,
        ),
        "claimed",
      );

      assert.equal(
        getSSLCommerzCheckoutViewState(
          {
            status: "INITIATED",
            checkoutCreationState: "CREATED",
            checkoutUrl: "https://untrusted.example.com/pay",
            checkoutExpiresAt: future,
          },
          now,
        ),
        "unavailable",
      );
    });
  });

  describe("getPaymentStatusBanner", () => {
    it("reminds applicant that redirect success requires server verification when not yet completed", () => {
      const banner = getPaymentStatusBanner(
        "success",
        "APPROVED_AWAITING_PAYMENT",
      );
      assert.ok(banner);
      assert.equal(banner.tone, "info");
      assert.match(banner.description, /server-side verification/i);
    });

    it("returns verified success banner when DB status is PAYMENT_COMPLETED", () => {
      const banner = getPaymentStatusBanner("success", "PAYMENT_COMPLETED");
      assert.ok(banner);
      assert.equal(banner.tone, "success");
    });

    it("returns warning banners for failed and cancelled redirects", () => {
      const failed = getPaymentStatusBanner(
        "failed",
        "APPROVED_AWAITING_PAYMENT",
      );
      assert.ok(failed);
      assert.equal(failed.tone, "warning");

      const cancelled = getPaymentStatusBanner(
        "cancelled",
        "APPROVED_AWAITING_PAYMENT",
      );
      assert.ok(cancelled);
      assert.equal(cancelled.tone, "warning");
    });

    it("returns null for missing or unknown payment query parameter", () => {
      assert.equal(
        getPaymentStatusBanner(undefined, "APPROVED_AWAITING_PAYMENT"),
        null,
      );
      assert.equal(
        getPaymentStatusBanner("other", "APPROVED_AWAITING_PAYMENT"),
        null,
      );
    });
  });
});
