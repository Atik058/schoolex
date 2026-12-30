"use client";

import { ExternalLink, ShieldCheck } from "lucide-react";

import { isSafeSSLCommerzCheckoutUrl } from "@/src/modules/payment/services/sslcommerz-checkout.utils";

type Props = {
  checkoutUrl: string;
};

export default function SSLCommerzCheckoutButton({ checkoutUrl }: Props) {
  const safeCheckoutUrl = isSafeSSLCommerzCheckoutUrl(checkoutUrl)
    ? checkoutUrl
    : null;

  if (!safeCheckoutUrl) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
      >
        The payment gateway URL could not be verified. Please return to your
        application status page and try again.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-muted-foreground">
        You will be redirected to SSLCOMMERZ&apos;s secure hosted checkout page
        to complete your payment. After finishing or cancelling, you will be
        returned to Schoolex automatically.
      </p>

      <a
        href={safeCheckoutUrl}
        rel="noopener noreferrer"
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
      >
        <span>Pay with SSLCOMMERZ</span>
        <ExternalLink className="size-4" aria-hidden="true" />
      </a>

      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/50 px-4 py-3 text-xs leading-5 text-muted-foreground">
        <ShieldCheck
          className="mt-0.5 size-4 shrink-0 text-foreground"
          aria-hidden="true"
        />
        <p>
          Clicking this button again or returning from checkout reuses your
          existing payment attempt and does not create a duplicate charge. Final
          confirmation always depends on server-side verification.
        </p>
      </div>
    </div>
  );
}
