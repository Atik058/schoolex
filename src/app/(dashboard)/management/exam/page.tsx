import Link from "next/link";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

import ExaminationStatusControl from "@/src/modules/examination/components/admin/examination-status-control";
import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import { getAdminExaminationsService } from "@/src/modules/examination/services/examination.service";

function formatDate(date: Date | null) {
  if (!date) return null;

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

const statusStyles = {
  DRAFT: "bg-muted text-muted-foreground",
  OPEN: "bg-primary/10 text-primary",
  COMPLETED: "bg-success/10 text-success",
} as const;

const statusLabels = {
  DRAFT: "Draft",
  OPEN: "Open",
  COMPLETED: "Completed",
} as const;

export default function ExamPage() {
  return (
    <PageContentBoundary variant="list">
      <ExamContent />
    </PageContentBoundary>
  );
}

async function ExamContent() {
  await requireAdmin();
  const examinations = await getAdminExaminationsService();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-page-heading font-semibold text-foreground">
            Examination Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Configure examinations and manage mark-entry access.
          </p>
        </div>
        <Link
          href="/management/exam/create"
          className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          + Create Examination
        </Link>
      </div>

      {examinations.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface p-10 text-center">
          <h2 className="font-medium text-foreground">No examinations yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create an examination to configure participating classes and
            subjects.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {examinations.map((examination) => {
            const startDate = formatDate(examination.startDate);
            const endDate = formatDate(examination.endDate);
            const dateRange =
              startDate && endDate
                ? `${startDate} – ${endDate}`
                : startDate ?? endDate ?? "Dates not set";

            return (
              <article
                key={examination.id}
                className="rounded-xl border border-border bg-surface p-5 shadow-sm"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-lg font-semibold text-foreground">
                        {examination.name}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[examination.status]}`}
                      >
                        {statusLabels[examination.status]}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                      <span>{examination.academicYear.name}</span>
                      <span>{dateRange}</span>
                      <span>
                        {examination.classes.length}{" "}
                        {examination.classes.length === 1 ? "class" : "classes"}
                      </span>
                    </div>
                    <div className="space-y-1 text-sm">
                      {examination.classes.map((item) => (
                        <p key={item.class.id} className="text-foreground">
                          <span className="font-medium">{item.class.name}</span>
                          <span className="text-muted-foreground">
                            {" "}
                            ·{" "}
                            {item.subjects
                              .map((subject) => subject.subject.name)
                              .join(", ")}
                          </span>
                        </p>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    {examination.status === "DRAFT" && (
                      <Link
                        href={`/management/exam/${examination.id}/edit`}
                        className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-foreground transition hover:bg-muted"
                      >
                        Edit setup
                      </Link>
                    )}
                    <ExaminationStatusControl
                      examinationId={examination.id}
                      status={examination.status}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
