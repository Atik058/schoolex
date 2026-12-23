
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";

import {
  ArrowRight,
  CheckCircle2,
  FileText,
  GraduationCap,
  Image,
  CreditCard,
} from "lucide-react";
import { PageLoadingFallback } from "@/src/components/layouts/page-loading-fallback";

const requirements = [
  "Student's recent passport-size photograph (JPG, PNG, or WebP).",
  "At least one supporting document (PDF, JPG, PNG, or WebP).",
  "Student's personal information, including date of birth and address.",
  "Guardian's contact information and relationship with the student.",
];

const steps = [
  {
    number: "01",
    title: "Complete the application",
    description:
      "Provide accurate student and guardian information and upload the required documents.",
  },
  {
    number: "02",
    title: "Application review",
    description:
      "The school administration will review your submitted application.",
  },
  {
    number: "03",
    title: "Admission approval",
    description:
      "If your application is approved, you will be asked to complete the admission fee payment.",
  },
  {
    number: "04",
    title: "Admission confirmation",
    description:
      "After successful payment verification, your admission will be finalized by the school.",
  },
];

async function AdmissionGuidelinesContent() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  return (
    <main className="min-h-screen bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <GraduationCap size={30} />
          </div>

          <p className="mb-2 text-sm font-semibold text-primary">
            SCHOOLEX ADMISSION
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Admission Guidelines
          </h1>

          <p className="mx-auto mt-4 max-w-2xl leading-7 text-foreground/60">
            Please read the following instructions carefully before
            submitting your admission application.
          </p>
        </div>

        {/* Requirements */}
        <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileText size={21} />
            </div>

            <div>
              <h2 className="font-bold text-foreground">
                Required Information and Documents
              </h2>
              <p className="mt-1 text-sm text-foreground/50">
                Prepare these before starting your application.
              </p>
            </div>
          </div>

          <ul className="space-y-4">
            {requirements.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <CheckCircle2
                  size={19}
                  className="mt-0.5 shrink-0 text-success"
                />
                <span className="text-sm leading-6 text-foreground/70">
                  {item}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-xl bg-background p-4">
              <Image className="mt-0.5 text-primary" size={20} />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Student photograph
                </p>
                <p className="mt-1 text-xs text-foreground/50">
                  Maximum file size: 5 MB
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-background p-4">
              <FileText className="mt-0.5 text-primary" size={20} />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Supporting documents
                </p>
                <p className="mt-1 text-xs text-foreground/50">
                  Maximum file size: 10 MB per document
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Application Process */}
        <section className="mt-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <h2 className="mb-6 text-lg font-bold text-foreground">
            Application Process
          </h2>

          <div className="space-y-6">
            {steps.map((step, index) => (
              <div key={step.number} className="flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
                  {step.number}
                </div>

                <div>
                  <h3 className="font-semibold text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-foreground/60">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Admission Fee */}
        <section className="mt-6 rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <CreditCard size={22} />
            </div>

            <div>
              <h2 className="font-bold text-foreground">
                Admission Fee
              </h2>
              <p className="mt-2 text-sm leading-6 text-foreground/60">
                The admission fee is BDT 600. Payment is required only
                after your application has been approved by the school.
                Do not make any payment before receiving approval.
              </p>
            </div>
          </div>
        </section>

        {/* Important Notice */}
        <div className="mt-6 rounded-xl border border-warning/30 bg-warning/5 p-5">
          <h3 className="font-semibold text-foreground">
            Important Notice
          </h3>
          <p className="mt-2 text-sm leading-6 text-foreground/60">
            Please ensure that all information is accurate and that
            uploaded documents are clear and readable. Submitting an
            application does not guarantee admission. Final admission
            is subject to school approval and successful payment.
          </p>
        </div>

        {/* Action */}
        <div className="mt-8 flex flex-col items-center gap-4">
          <Link
            href="/admission/apply"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-8 py-4 text-sm font-semibold text-white shadow-lg shadow-primary/20 transition hover:bg-secondary sm:w-auto"
          >
            Continue to Application
            <ArrowRight size={18} />
          </Link>

          <p className="text-center text-xs text-foreground/50">
            By continuing, you confirm that you have read and understood
            these admission guidelines.
          </p>
        </div>
      </div>
    </main>
  );
}

export default function AdmissionGuidelinesPage() {
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      <AdmissionGuidelinesContent />
    </Suspense>
  );
}
