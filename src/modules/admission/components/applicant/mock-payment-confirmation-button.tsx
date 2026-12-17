
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { confirmMockAdmissionPaymentAction } from "@/src/modules/payment/actions/mock-payment.actions";

type Props = {
  paymentId: string;
};

export default function MockPaymentConfirmationButton({
  paymentId,
}: Props) {
  const router = useRouter();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirmation() {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const result = await confirmMockAdmissionPaymentAction(paymentId);

      if (!result.success) {
        setError(result.message);
        return;
      }

      router.replace("/admission/status");
      router.refresh();
    } catch {
      setError("Unable to complete admission. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-3">
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleConfirmation}
        disabled={isSubmitting}
        className="inline-flex w-full items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSubmitting
          ? "Confirming payment..."
          : "Confirm Mock Payment"}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        This is a simulated payment. No actual money will be charged.
      </p>
    </div>
  );
}
