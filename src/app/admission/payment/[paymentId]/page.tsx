
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import {
  getApplicantAdmissionPaymentService,
} from "@/src/modules/admission/services/admission.service";
import MockPaymentConfirmationButton from "@/src/modules/admission/components/applicant/mock-payment-confirmation-button";
import { PageLoadingFallback } from "@/src/components/layouts/page-loading-fallback";


type Props = {
  params: Promise<{
    paymentId: string;
  }>;
};

function formatAmount(amount: number | string, currency: string) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount));
}

async function AdmissionPaymentContent({
  params,
}: Props) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const { paymentId } = await params;

  const result = await getApplicantAdmissionPaymentService(
    paymentId,
    userId,
  );

  if (!result) {
    notFound();
  }

  // Do not redirect when payment is already PAID.
  // It may still need admission finalization.
  const { payment } = result;

  if (payment.gateway !== "MOCK") {
    notFound();
  }

  const studentName = [
    payment.application.studentFirstName,
    payment.application.studentLastName,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Page heading */}

      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Admission Fee Payment
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Review your payment information before proceeding.
        </p>
      </div>

      {/* Payment summary */}

      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-foreground">
            Payment Summary
          </h2>

          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground">
            {payment.status}
          </span>
        </div>

        <div className="mt-6 space-y-4">
          <div className="flex justify-between gap-4">
            <span className="text-sm text-muted-foreground">
              Student Name
            </span>

            <span className="text-right text-sm font-medium text-foreground">
              {studentName}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-sm text-muted-foreground">
              Requested Class
            </span>

            <span className="text-sm font-medium text-foreground">
              {payment.application.requestedClass.name}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-sm text-muted-foreground">
              Application ID
            </span>

            <span className="max-w-[60%] break-all text-right font-mono text-xs text-foreground">
              {payment.application.id}
            </span>
          </div>

          <div className="flex justify-between gap-4">
            <span className="text-sm text-muted-foreground">
              Payment ID
            </span>

            <span className="max-w-[60%] break-all text-right font-mono text-xs text-foreground">
              {payment.id}
            </span>
          </div>
        </div>

        <div className="mt-6 border-t border-border pt-5">
          <p className="text-sm text-muted-foreground">
            Total Amount
          </p>

          <p className="mt-1 text-3xl font-semibold text-foreground">
            {formatAmount(
              payment.amount.toString(),
              payment.currency,
            )}
          </p>
        </div>
      </section>

      {/* Mock gateway information */}

      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-lg">
            🧪
          </div>

          <div>
            <h2 className="font-semibold text-foreground">
              Mock Payment Gateway
            </h2>

            <p className="text-xs text-muted-foreground">
              Development and testing mode
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          This is a simulated payment environment. No actual money
          will be charged. Confirm below to simulate successful
          payment verification and complete your admission.
        </p>

        {result.alreadyPaid && (
          <p className="mt-4 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
            Your payment has already been confirmed. You can retry
            admission completion if the previous attempt was interrupted.
          </p>
        )}

        <div className="mt-6">
          <MockPaymentConfirmationButton
            paymentId={payment.id}
          />
        </div>
      </section>

      {/* Back navigation */}

      <div className="flex justify-end">
        <Link
          href="/admission/status"
          className="inline-flex items-center justify-center rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
        >
          Back to Application Status
        </Link>
      </div>
    </div>
  );
}

export default function AdmissionPaymentPage(props: Props) {
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      <AdmissionPaymentContent {...props} />
    </Suspense>
  );
}
