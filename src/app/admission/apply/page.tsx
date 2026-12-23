import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { findAdmissionClasses } from "@/src/modules/classes/repositories/class.repository";
import { AdmissionApplicationForm } from "@/src/modules/admission/components/applicant/admission-application-form";
import { PageLoadingFallback } from "@/src/components/layouts/page-loading-fallback";

export const instant = false;

async function AdmissionApplyContent() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const classes = await findAdmissionClasses();

  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">
            Admission Application
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Complete the form below to apply for admission.
          </p>
        </div>

        <AdmissionApplicationForm
          classes={classes.map(({ id, name }) => ({ id, name }))}
        />
      </div>
    </main>
  );
}

export default function AdmissionApplyPage() {
  return (
    <Suspense fallback={<PageLoadingFallback variant="form" />}>
      <AdmissionApplyContent />
    </Suspense>
  );
}