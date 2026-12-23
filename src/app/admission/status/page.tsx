
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  getApplicantAdmissionStatusService,
} from "@/src/modules/admission/services/admission.service";

import ApplicationStatusCard from "@/src/modules/admission/components/applicant/application-status-card";
import ApplicationInformation from "@/src/modules/admission/components/applicant/application-information";
import AdmissionPaymentCard from "@/src/modules/admission/components/applicant/admission-payment-card";
import RejectionDetails from "@/src/modules/admission/components/applicant/rejection-details";
import SubmittedDocuments from "@/src/modules/admission/components/applicant/submitted-documents";
import ApplicantEnrollmentInformation from "@/src/modules/admission/components/applicant/applicant-enrollment-information";
import { PageLoadingFallback } from "@/src/components/layouts/page-loading-fallback";



async function AdmissionStatusContent() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const application = await getApplicantAdmissionStatusService(userId);

  if (!application) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Application Status
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Track the progress of your admission application.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-8 text-center">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-muted text-2xl">
            !
          </div>

          <h2 className="text-lg font-semibold text-foreground">
            No Application Found
          </h2>

          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            You have not submitted an admission application yet. Start your
            application to begin the admission process.
          </p>

          <Link
            href="/admission/guidelines"
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Apply for Admission
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Application Status
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Track the progress of your admission application.
        </p>
      </div>

      <ApplicationStatusCard
        status={application.status}
        hasEnrollment={Boolean(application.student?.enrollments.length)}
      />

      {application.status === "PAYMENT_COMPLETED" &&
        application.student?.enrollments.length ? (
          <ApplicantEnrollmentInformation
            enrollments={application.student.enrollments}
          />
        ) : null}

      <ApplicationInformation
        studentFirstName={application.studentFirstName}
        studentLastName={application.studentLastName}
        className={application.requestedClass.name}
        applicationId={application.id}
        submittedAt={application.submittedAt}
        approvedAt={application.approvedAt}
        paidAt={application.paidAt}
        rejectedAt={application.rejectedAt}
      />

      {application.status === "APPROVED_AWAITING_PAYMENT" && (
        <AdmissionPaymentCard
          amount={application.admissionFee.toString()}
          currency={application.currency}
        />
      )}

      {application.status === "REJECTED" && (
        <RejectionDetails reason={application.rejectionReason} />
      )}

      <SubmittedDocuments documents={application.documents} />
    </div>
  );
}

export default function AdmissionStatusPage() {
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      <AdmissionStatusContent />
    </Suspense>
  );
}
