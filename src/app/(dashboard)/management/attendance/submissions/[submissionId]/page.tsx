import Link from "next/link";
import { notFound } from "next/navigation";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import { getAdminAttendanceSubmissionService } from "@/src/modules/attendance/services/attendance.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  params: Promise<{ submissionId: string }>;
};

export default function AdminAttendanceSubmissionPage(props: PageProps) {
  return (
    <PageContentBoundary variant="detail">
      <AdminAttendanceSubmissionContent {...props} />
    </PageContentBoundary>
  );
}

async function AdminAttendanceSubmissionContent({
  params,
}: PageProps) {
  await requireAdmin();
  const { submissionId } = await params;
  const submission =
    await getAdminAttendanceSubmissionService(submissionId);

  if (!submission) notFound();

  const submitterName = [
    submission.submittedBy.firstName,
    submission.submittedBy.lastName,
  ]
    .filter(Boolean)
    .join(" ");
  const present = submission.attendance.filter(
    (entry) => entry.status === "PRESENT",
  ).length;
  const absent = submission.attendance.length - present;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-page-heading font-semibold text-foreground">
            Submitted attendance
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {submission.academicYear.name} · {submission.section.class.name}{" "}
            · Section {submission.section.name} ·{" "}
            {submission.attendanceDate.toISOString().slice(0, 10)}
          </p>
        </div>
        <Link
          href="/management/attendance?view=monitor"
          className="text-sm font-medium text-muted-foreground hover:text-primary"
        >
          Back to monitoring
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Present</p>
          <p className="mt-1 text-2xl font-semibold text-success">{present}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Absent</p>
          <p className="mt-1 text-2xl font-semibold text-danger">{absent}</p>
        </div>
        <div className="rounded-xl border border-border bg-surface p-4">
          <p className="text-xs text-muted-foreground">Submitted by</p>
          <p className="mt-1 text-sm font-medium">
            {submitterName} ({submission.submittedBy.employeeNo})
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {submission.submittedAt.toLocaleString()}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th className="px-5 py-3 font-medium">Student</th>
              <th className="px-5 py-3 font-medium">Admission number</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {submission.attendance.map((entry) => {
              const student = entry.enrollment.student;
              const name = [student.firstName, student.lastName]
                .filter(Boolean)
                .join(" ");

              return (
                <tr
                  key={entry.id}
                  className="border-b border-border last:border-0"
                >
                  <td className="px-5 py-4 font-medium">{name}</td>
                  <td className="px-5 py-4">{student.admissionNo}</td>
                  <td
                    className={
                      entry.status === "PRESENT"
                        ? "px-5 py-4 font-medium text-success"
                        : "px-5 py-4 font-medium text-danger"
                    }
                  >
                    {entry.status}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
