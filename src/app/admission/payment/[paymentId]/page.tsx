
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import {
  getApplicantAdmissionPaymentService,
} from "@/src/modules/admission/services/admission.service";
import MockPaymentConfirmationButton from "@/src/modules/admission/components/applicant/mock-payment-confirmation-button";
import SSLCommerzCheckoutButton from "@/src/modules/admission/components/applicant/sslcommerz-checkout-button";
import { PageLoadingFallback } from "@/src/components/layouts/page-loading-fallback";
import { getSSLCommerzEndpoints } from "@/src/modules/payment/providers/sslcommerz/sslcommerz.config";
import {
  getSSLCommerzCheckoutViewState,
  isSafeSSLCommerzCheckoutUrl,
} from "@/src/modules/payment/services/sslcommerz-checkout.utils";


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

  if (payment.gateway !== "MOCK" && payment.gateway !== "SSLCOMMERZ") {
    notFound();
  }

  const sslcommerzEnv =
    process.env.SSLCOMMERZ_ENV === "live" ? "live" : "sandbox";
  const sslcommerzEndpoints = getSSLCommerzEndpoints(sslcommerzEnv);
  const sslcommerzViewState =
    payment.gateway === "SSLCOMMERZ"
      ? getSSLCommerzCheckoutViewState({
          status: payment.status,
          checkoutCreationState: payment.checkoutCreationState,
          checkoutUrl: payment.checkoutUrl,
          checkoutExpiresAt: payment.checkoutExpiresAt,
        })
      : null;
  const safeCheckoutUrl = isSafeSSLCommerzCheckoutUrl(payment.checkoutUrl)
    ? payment.checkoutUrl
    : null;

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

      {/* Gateway checkout section */}

      {payment.gateway === "MOCK" ? (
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
      ) : (
        <section className="rounded-xl border border-border bg-surface p-6">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-lg">
              💳
            </div>

            <div>
              <h2 className="font-semibold text-foreground">
                SSLCOMMERZ Checkout
              </h2>

              <p className="text-xs text-muted-foreground">
                {sslcommerzEnv === "live"
                  ? "Secure online payment gateway"
                  : "Sandbox test environment"}
              </p>
            </div>
          </div>

          {payment.providerReference && (
            <p className="mt-4 text-xs text-muted-foreground">
              Transaction Reference:{" "}
              <span className="font-mono text-foreground">
                {payment.providerReference}
              </span>
            </p>
          )}

          {sslcommerzViewState === "awaiting_finalization" && (
            <div className="mt-5 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
              Your payment has been confirmed by the gateway and is awaiting
              final admission processing. Please check your application status
              shortly or contact the school office if it does not update.
            </div>
          )}

          {sslcommerzViewState === "expired" && (
            <div className="mt-5 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
              This payment attempt has expired. Return to your application
              status page to start a new payment attempt. If you already
              completed a transfer on this attempt, do not pay again until
              verification finishes.
            </div>
          )}

          {sslcommerzViewState === "unknown" && (
            <div className="mt-5 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
              We are confirming the status of this payment session with
              SSLCOMMERZ. Please wait a few minutes and check your application
              status before trying again.
            </div>
          )}

          {sslcommerzViewState === "claimed" && (
            <div className="mt-5 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
              Your payment session is currently being prepared. Please refresh
              this page in a moment.
            </div>
          )}

          {sslcommerzViewState === "failed" && (
            <div className="mt-5 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
              The payment session could not be created.
              {payment.checkoutLastError ? ` (${payment.checkoutLastError})` : ""}{" "}
              Please return to your application status page and try again.
            </div>
          )}

          {sslcommerzViewState === "unavailable" && (
            <div className="mt-5 rounded-lg border border-border bg-muted px-4 py-3 text-sm text-foreground">
              This payment session is currently unavailable. Please return to
              your application status page to check the latest status.
            </div>
          )}

          {sslcommerzViewState === "ready" && safeCheckoutUrl && (
            <div className="mt-6">
              <SSLCommerzCheckoutButton
                paymentId={payment.id}
                embedScriptUrl={sslcommerzEndpoints.embedScriptUrl}
                checkoutUrl={safeCheckoutUrl}
              />
            </div>
          )}
        </section>
      )}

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
