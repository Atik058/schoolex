
import type { AdmissionApplicationStatus } from "@/generated/prisma/browser";

type Props = {
  status: AdmissionApplicationStatus;
  hasEnrollment?: boolean;
};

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

export default function ApplicationStatusCard({
  status,
  hasEnrollment = false,
}: Props) {
  const config =
    status === "PAYMENT_COMPLETED" && hasEnrollment
      ? {
          label: "Enrolled",
          description:
            "Your admission payment is complete and you have been enrolled in a class.",
          icon: "✓",
        }
      : statusConfig[status];

  return (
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
  );
}
