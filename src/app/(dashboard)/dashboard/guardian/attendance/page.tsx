import Link from "next/link";

import { UserRole } from "@/generated/prisma/client";
import { requireRole } from "@/src/modules/auth/services/authorization.service";
import { getGuardianAttendanceOverviewService } from "@/src/modules/attendance/services/attendance.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function GuardianAttendancePage() {
  return (
    <PageContentBoundary variant="dashboard">
      <GuardianAttendanceContent />
    </PageContentBoundary>
  );
}

async function GuardianAttendanceContent() {
  const user = await requireRole([UserRole.GUARDIAN]);
  const data = await getGuardianAttendanceOverviewService(user.id);

  if (!data) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6">
        <h1 className="text-page-heading font-semibold text-foreground">
          Attendance
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A guardian profile was not found for this account.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Child Attendance
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Attendance summaries for your associated children.
        </p>
      </div>

      {data.children.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center">
          <h2 className="font-medium">No associated children</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            No students are linked to this guardian account.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.children.map((child) => (
            <article
              key={child.id}
              className="rounded-xl border border-border bg-surface p-5 shadow-sm"
            >
              <h2 className="font-semibold text-foreground">{child.name}</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Admission No. {child.admissionNo}
              </p>

              {child.academicYear ? (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Academic year</p>
                      <p className="mt-1 text-sm font-medium">
                        {child.academicYear.name}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Class and section</p>
                      <p className="mt-1 text-sm font-medium">
                        {child.className} - {child.sectionName}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-4 gap-2">
                    <div className="rounded-lg bg-muted/40 p-3">
                      <p className="text-xs text-muted-foreground">Recorded</p>
                      <p className="mt-1 font-semibold">{child.recorded}</p>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <p className="text-xs text-muted-foreground">Present</p>
                      <p className="mt-1 font-semibold text-success">{child.present}</p>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <p className="text-xs text-muted-foreground">Absent</p>
                      <p className="mt-1 font-semibold text-danger">{child.absent}</p>
                    </div>
                    <div className="rounded-lg bg-muted/40 p-3">
                      <p className="text-xs text-muted-foreground">Percent</p>
                      <p className="mt-1 font-semibold">
                        {child.percentage === null
                          ? "0.00%"
                          : `${child.percentage.toFixed(2)}%`}
                      </p>
                    </div>
                  </div>

                  <Link
                    href={`/dashboard/guardian/attendance/${child.id}?academicYearId=${encodeURIComponent(child.academicYear.id)}`}
                    className="mt-4 inline-flex rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    View attendance history
                  </Link>
                </>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  No enrollment record is available.
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
