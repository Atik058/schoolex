
type Props = {
  studentFirstName: string;
  studentLastName: string | null;
  className: string;
  applicationId: string;
  submittedAt: Date;
  approvedAt: Date | null;
  paidAt: Date | null;
  rejectedAt: Date | null;
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default function ApplicationInformation({
  studentFirstName,
  studentLastName,
  className,
  applicationId,
  submittedAt,
  approvedAt,
  paidAt,
  rejectedAt,
}: Props) {
  const information = [
    {
      label: "Student Name",
      value: [studentFirstName, studentLastName]
        .filter(Boolean)
        .join(" "),
    },
    { label: "Requested Class", value: className },
    { label: "Submission Date", value: formatDate(submittedAt) },
    { label: "Application ID", value: applicationId },
    ...(approvedAt
      ? [{ label: "Approval Date", value: formatDate(approvedAt) }]
      : []),
    ...(paidAt
      ? [{ label: "Payment Date", value: formatDate(paidAt) }]
      : []),
    ...(rejectedAt
      ? [{ label: "Rejection Date", value: formatDate(rejectedAt) }]
      : []),
  ];

  return (
    <section className="rounded-xl border border-border bg-surface p-6">
      <h2 className="text-lg font-semibold text-foreground">
        Application Information
      </h2>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {information.map((item) => (
          <div key={item.label}>
            <p className="text-xs text-muted-foreground">
              {item.label}
            </p>

            <p className="mt-1 break-all font-medium text-foreground">
              {item.value}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
