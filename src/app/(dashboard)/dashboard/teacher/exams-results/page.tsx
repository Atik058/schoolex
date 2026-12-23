import Link from "next/link";

import EmptyState from "@/src/components/shared/feedback/empty-state";
import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import { getTeacherOpenExaminationTargetsService } from "@/src/modules/examination/services/examination.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

function formatDate(date: Date | null) {
  if (!date) return null;

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

export default function TeacherExamsResultsPage() {
  return (
    <PageContentBoundary variant="list">
      <TeacherExamsResultsContent />
    </PageContentBoundary>
  );
}

async function TeacherExamsResultsContent() {
  const user = await requireTeacher();
  const targets = await getTeacherOpenExaminationTargetsService(
    user.teacher.id,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Exams &amp; Results
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter or update outcomes for your assigned subjects and sections
          while mark entry is open.
        </p>
      </div>

      {targets.length === 0 ? (
        <EmptyState
          title="No open examination assignments"
          description="Assigned examination subjects will appear here when an Administrator opens mark entry."
        />
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {targets.map((target) => {
            const startDate = formatDate(target.examination.startDate);
            const endDate = formatDate(target.examination.endDate);
            const dateRange = [startDate, endDate].filter(Boolean).join(" – ");

            return (
              <article
                key={`${target.examinationSubjectId}:${target.section.id}`}
                className="rounded-xl border border-border bg-surface p-5 shadow-sm"
              >
                <p className="text-xs text-muted-foreground">
                  {target.examination.academicYear.name}
                </p>
                <h2 className="mt-1 text-lg font-semibold text-foreground">
                  {target.examination.name}
                </h2>
                <dl className="mt-4 space-y-2 text-sm">
                  <div>
                    <dt className="inline text-muted-foreground">Class: </dt>
                    <dd className="inline font-medium text-foreground">
                      {target.section.class.name}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-muted-foreground">Section: </dt>
                    <dd className="inline font-medium text-foreground">
                      {target.section.name}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-muted-foreground">Subject: </dt>
                    <dd className="inline font-medium text-foreground">
                      {target.subject.name} ({target.subject.code})
                    </dd>
                  </div>
                  {dateRange && (
                    <div>
                      <dt className="inline text-muted-foreground">
                        Exam dates:{" "}
                      </dt>
                      <dd className="inline text-foreground">{dateRange}</dd>
                    </div>
                  )}
                </dl>
                <Link
                  href={`/dashboard/teacher/exams-results/${target.examinationSubjectId}/${target.section.id}`}
                  className="mt-5 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                >
                  Enter marks
                </Link>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
