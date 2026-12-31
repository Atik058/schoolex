import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  buildSSLCommerzStatusRedirectUrl,
  parseSSLCommerzFormData,
} from "./sslcommerz-callback.utils";

const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

afterEach(() => {
  if (originalAppUrl === undefined) {
    delete process.env.NEXT_PUBLIC_APP_URL;
  } else {
    process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
  }
});

describe("parseSSLCommerzFormData", () => {
  it("parses valid form fields and normalizes blank optional values to undefined", () => {
    const formData = new FormData();
    formData.set("tran_id", "  SC-1234567890ABCDEF12345678  ");
    formData.set("val_id", "  VAL-001  ");
    formData.set("status", "VALID");
    formData.set("amount", "600.00");
    formData.set("currency", "BDT");
    formData.set("bank_tran_id", "   ");

    const result = parseSSLCommerzFormData(formData);
    assert.equal(result.success, true);

    if (result.success) {
      assert.equal(result.data.tran_id, "SC-1234567890ABCDEF12345678");
      assert.equal(result.data.val_id, "VAL-001");
      assert.equal(result.data.status, "VALID");
      assert.equal(result.data.amount, "600.00");
      assert.equal(result.data.currency, "BDT");
      assert.equal(result.data.bank_tran_id, undefined);
    }
  });

  it("rejects missing or whitespace-only tran_id", () => {
    const missing = new FormData();
    assert.equal(parseSSLCommerzFormData(missing).success, false);

    const blank = new FormData();
    blank.set("tran_id", "   ");
    assert.equal(parseSSLCommerzFormData(blank).success, false);
  });
});

describe("buildSSLCommerzStatusRedirectUrl", () => {
  it("uses NEXT_PUBLIC_APP_URL origin when configured", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://schoolex.example.edu/some/path";

    const url = buildSSLCommerzStatusRedirectUrl(
      "http://internal-host:3000/api/payment/sslcommerz/success",
      "success",
    );

    assert.equal(
      url.toString(),
      "https://schoolex.example.edu/admission/status?payment=success",
    );
  });

  it("falls back to request origin when NEXT_PUBLIC_APP_URL is unset or invalid", () => {
    delete process.env.NEXT_PUBLIC_APP_URL;

    assert.equal(
      buildSSLCommerzStatusRedirectUrl(
        "http://localhost:3000/api/payment/sslcommerz/fail",
        "failed",
      ).toString(),
      "http://localhost:3000/admission/status?payment=failed",
    );

    process.env.NEXT_PUBLIC_APP_URL = "not-a-valid-url";

    assert.equal(
      buildSSLCommerzStatusRedirectUrl(
        "http://localhost:3000/api/payment/sslcommerz/cancel",
        "cancelled",
      ).toString(),
      "http://localhost:3000/admission/status?payment=cancelled",
    );
  });
});
