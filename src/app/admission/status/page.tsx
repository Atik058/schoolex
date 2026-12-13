import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { findApplicantAdmissionApplication } from "@/src/modules/admission/repositories/admission.repository";


function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatAmount(amount: number | string, currency: string) {
  return new Intl.NumberFormat("en-BD", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount));
}

const statusConfig = {
  PENDING_REVIEW: {
    label: "Pending Review",
    description:
      "Your admission application has been submitted successfully and is waiting for administrator review.",
    icon: "⏳",
  },
  APPROVED_AWAITING_PAYMENT: {
    label: "Approved",
    description:
      "Your application has been approved. The admission fee must be paid to complete the admission process.",
    icon: "✓",
  },
  PAYMENT_COMPLETED: {
    label: "Payment Completed",
    description:
      "Your admission fee payment has been completed successfully. Your application is now awaiting the remaining admission procedures.",
    icon: "✓",
  },
  REJECTED: {
    label: "Rejected",
    description:
      "Unfortunately, your admission application has been rejected.",
    icon: "✕",
  },
} as const;

export default async function AdmissionStatusPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const application = await findApplicantAdmissionApplication(userId);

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

  const config = statusConfig[application.status];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Page heading */}
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Application Status
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track the progress of your admission application.
        </p>
      </div>

      {/* Current status */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-muted text-xl">
            {config.icon}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground">
              Current Application Status
            </p>

            <h2 className="mt-1 text-xl font-semibold text-foreground">
              {config.label}
            </h2>

            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {config.description}
            </p>
          </div>
        </div>
      </section>

      {/* Application information */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-foreground">
          Application Information
        </h2>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Student Name</p>
            <p className="mt-1 font-medium text-foreground">
              {[application.studentFirstName, application.studentLastName]
                .filter(Boolean)
                .join(" ")}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">Requested Class</p>
            <p className="mt-1 font-medium text-foreground">
              {application.requestedClass.name}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">Submission Date</p>
            <p className="mt-1 font-medium text-foreground">
              {formatDate(application.submittedAt)}
            </p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground">Application ID</p>
            <p className="mt-1 break-all font-mono text-sm text-foreground">
              {application.id}
            </p>
          </div>

          {application.approvedAt && (
            <div>
              <p className="text-xs text-muted-foreground">Approval Date</p>
              <p className="mt-1 font-medium text-foreground">
                {formatDate(application.approvedAt)}
              </p>
            </div>
          )}

          {application.paidAt && (
            <div>
              <p className="text-xs text-muted-foreground">Payment Date</p>
              <p className="mt-1 font-medium text-foreground">
                {formatDate(application.paidAt)}
              </p>
            </div>
          )}

          {application.rejectedAt && (
            <div>
              <p className="text-xs text-muted-foreground">Rejection Date</p>
              <p className="mt-1 font-medium text-foreground">
                {formatDate(application.rejectedAt)}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Admission fee */}
      {application.status === "APPROVED_AWAITING_PAYMENT" && (
        <section className="rounded-xl border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-foreground">
            Admission Fee
          </h2>

          <div className="mt-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">
                Amount Due
              </p>
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {formatAmount(
                  application.admissionFee.toString(),
                  application.currency,
                )}
              </p>
            </div>

            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground">
              Payment Pending
            </span>
          </div>

          <p className="mt-4 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
            Your application has been approved. Online payment will be
            available here once the payment system is implemented.
          </p>
        </section>
      )}

      {/* Rejection reason */}
      {application.status === "REJECTED" &&
        application.rejectionReason && (
          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-foreground">
              Rejection Reason
            </h2>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {application.rejectionReason}
            </p>

            <Link
              href="/admission/guidelines"
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              Apply Again
            </Link>
          </section>
        )}

      {/* Submitted documents */}
      <section className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold text-foreground">
          Submitted Documents
        </h2>

        <div className="mt-4 divide-y divide-border">
          {application.documents.map((document) => (
            <div
              key={document.id}
              className="flex items-center justify-between gap-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {document.originalName}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  {document.type === "STUDENT_PHOTO"
                    ? "Student Photo"
                    : "Supporting Document"}
                </p>
              </div>

              <span className="shrink-0 text-xs text-muted-foreground">
                {(document.sizeBytes / 1024).toFixed(1)} KB
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}