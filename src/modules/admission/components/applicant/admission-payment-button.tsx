
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  initiateAdmissionPaymentAction,
} from "@/src/modules/admission/actions/admission-payment.actions";

export default function AdmissionPaymentButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function handlePayment() {
    setError("");

    startTransition(async () => {
      const result = await initiateAdmissionPaymentAction();

      if (!result.success || !result.payment) {
        setError(result.message);
        return;
      }

      router.push(
        `/admission/payment/${result.payment.id}`,
      );
    });
  }

  return (
    <div>
      <button
        type="button"
        onClick={handlePayment}
        disabled={isPending}
        className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Preparing Payment..." : "Pay Admission Fee"}
      </button>

      {error && (
        <p className="mt-3 text-sm text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}
