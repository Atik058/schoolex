type Enrollment = {
  enrolledAt: Date;
  academicYear: {
    name: string;
  };
  section: {
    name: string;
    class: {
      name: string;
    };
  };
};

type Props = {
  enrollments: Enrollment[];
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default function ApplicantEnrollmentInformation({
  enrollments,
}: Props) {
  return (
    <section className="rounded-xl border border-success/30 bg-success/5 p-6">
      <div className="flex items-start gap-4">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-success/10 text-xl text-success">
          ✓
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-foreground">
            Enrollment Information
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your confirmed class placement is shown below.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {enrollments.map((enrollment) => (
          <article
            key={enrollment.academicYear.name}
            className="rounded-lg border border-border bg-surface p-4"
          >
            <p className="text-xs text-muted-foreground">Academic Year</p>
            <p className="mt-1 font-medium text-foreground">
              {enrollment.academicYear.name}
            </p>

            <p className="mt-4 text-xs text-muted-foreground">
              Class and Section
            </p>
            <p className="mt-1 font-medium text-foreground">
              {enrollment.section.class.name} · {enrollment.section.name}
            </p>

            <p className="mt-4 text-xs text-muted-foreground">Enrolled On</p>
            <p className="mt-1 font-medium text-foreground">
              {formatDate(enrollment.enrolledAt)}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
