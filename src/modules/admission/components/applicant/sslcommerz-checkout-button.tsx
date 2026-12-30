"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  paymentId: string;
  embedScriptUrl: string;
  checkoutUrl: string;
};

type ScriptStatus = "loading" | "ready" | "error";

declare module "react" {
  interface ButtonHTMLAttributes<T> extends React.HTMLAttributes<T> {
    endpoint?: string;
    order?: string;
    token?: string;
    postdata?: string;
  }
}

export default function SSLCommerzCheckoutButton({
  paymentId,
  embedScriptUrl,
  checkoutUrl,
}: Props) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [scriptStatus, setScriptStatus] = useState<ScriptStatus>("loading");
  const [popupOpened, setPopupOpened] = useState(false);

  const sessionEndpoint = `/api/payment/sslcommerz/checkout-session?paymentId=${encodeURIComponent(
    paymentId,
  )}`;

  useEffect(() => {
    const button = buttonRef.current;
    if (button) {
      button.setAttribute("postdata", JSON.stringify({ paymentId }));
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-sslcommerz-embed="true"]',
    );

    if (existingScript) {
      // Remove any stale script loaded before this button mounted so
      // embed.min.js cleanly binds to the current #sslczPayBtn element.
      existingScript.remove();
    }

    const script = document.createElement("script");
    script.src = `${embedScriptUrl}?${Date.now()}`;
    script.async = true;
    script.dataset.sslcommerzEmbed = "true";

    const handleLoad = () => {
      setScriptStatus("ready");
    };

    const handleError = () => {
      setScriptStatus("error");
    };

    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);
    document.body.appendChild(script);

    return () => {
      script.removeEventListener("load", handleLoad);
      script.removeEventListener("error", handleError);
      script.remove();
    };
  }, [embedScriptUrl, paymentId]);

  return (
    <div className="space-y-4">
      {scriptStatus === "error" && (
        <p
          role="alert"
          className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-foreground"
        >
          Unable to load the embedded payment popup. Please use the direct
          payment page button below to complete your payment safely.
        </p>
      )}

      <button
        ref={buttonRef}
        id="sslczPayBtn"
        type="button"
        endpoint={sessionEndpoint}
        order={paymentId}
        token={paymentId}
        postdata={JSON.stringify({ paymentId })}
        disabled={scriptStatus === "loading"}
        onClick={() => setPopupOpened(true)}
        className="inline-flex w-full items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {scriptStatus === "loading"
          ? "Loading SSLCOMMERZ Checkout..."
          : popupOpened
            ? "Reopen Payment Popup"
            : "Pay with SSLCOMMERZ"}
      </button>

      <div className="rounded-lg border border-border bg-muted/50 p-4">
        <p className="text-xs leading-5 text-muted-foreground">
          {scriptStatus === "error"
            ? "Popup checkout is unavailable right now. Continue directly on SSLCOMMERZ:"
            : "If the popup is blocked by your browser or closes unexpectedly, you can resume this same payment attempt directly:"}
        </p>

        <a
          href={checkoutUrl}
          rel="noopener noreferrer"
          className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          Open payment page directly
        </a>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Closing or reopening the popup reuses your current payment attempt and
        does not create a duplicate charge.
      </p>
    </div>
  );
}
