import Link from "next/link";

import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import { teacherAttendanceQuerySchema } from "@/src/modules/attendance/schemas/attendance.schema";
import { getTeacherAttendancePageService } from "@/src/modules/attendance/services/attendance.service";
import EmptyState from "@/src/components/shared/feedback/empty-state";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function calculateDisplayPercentage(present: number, recorded: number) {
  if (recorded === 0) return "0.00";
  return ((present / recorded) * 100).toFixed(2);
}

export default function TeacherAttendancePage(props: PageProps) {
  return (
    <PageContentBoundary variant="dashboard">
      <TeacherAttendanceContent {...props} />
    </PageContentBoundary>
  );
}

async function TeacherAttendanceContent({
  searchParams,
}: PageProps) {
  const user = await requireTeacher();
  const params = await searchParams;
  const parsed = teacherAttendanceQuerySchema.safeParse(params);
  const data = await getTeacherAttendancePageService(
    user.teacher.id,
    parsed.success ? parsed.data.academicYearId : undefined,
    parsed.success ? parsed.data.date : undefined,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Attendance
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Mark and review attendance for your assigned sections.
        </p>
      </div>

      {data.message && (
        <p
          role="status"
          className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground"
        >
          {data.message}
        </p>
      )}

      <form
        method="get"
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <label className="flex-1 space-y-2 text-sm font-medium">
          <span>Academic year</span>
          <select
            name="academicYearId"
            defaultValue={data.selectedAcademicYear?.id ?? ""}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          >
            {data.academicYears.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
                {year.isActive ? " (Active)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="flex-1 space-y-2 text-sm font-medium">
          <span>Attendance date</span>
          <input
            type="date"
            name="date"
            defaultValue={data.date}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          />
        </label>
        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
        >
          Apply
        </button>
      </form>

      {data.sections.length === 0 ? (
        <EmptyState
          title="No attendance sections"
          description="No class and section assignments are available for the selected academic year."
        />
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.sections.map(({ section, submission }) => (
            <article
              key={section.id}
              className="rounded-xl border border-border bg-surface p-5 shadow-sm"
            >
              <div>
                <p className="text-xs text-muted-foreground">
                  {section.class.name}
                </p>
                <h2 className="mt-1 font-semibold">
                  Section {section.name}
                </h2>
              </div>
              <p
                className={
                  submission
                    ? "mt-4 text-sm font-medium text-success"
                    : "mt-4 text-sm font-medium text-muted-foreground"
                }
              >
                {submission
                  ? `Submitted at ${submission.submittedAt.toLocaleString()}`
                  : "Pending"}
              </p>
              {data.selectedAcademicYear && (
                <Link
                  href={`/dashboard/teacher/attendance/${data.selectedAcademicYear.id}/${section.id}?date=${encodeURIComponent(data.date)}`}
                  className="mt-4 inline-flex rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
                >
                  {submission ? "View submitted attendance" : "Mark attendance"}
                </Link>
              )}
            </article>
          ))}
        </section>
      )}

      {data.history.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Recent submissions</h2>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Class</th>
                  <th className="px-5 py-3 font-medium">Section</th>
                  <th className="px-5 py-3 font-medium">Present</th>
                  <th className="px-5 py-3 font-medium">Absent</th>
                  <th className="px-5 py-3 font-medium">Submitted</th>
                </tr>
              </thead>
              <tbody>
                {data.history.map((submission) => {
                  const present = submission.attendance.filter(
                    (entry) => entry.status === "PRESENT",
                  ).length;
                  const absent = submission.attendance.length - present;

                  return (
                    <tr
                      key={submission.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-5 py-4">
                        {submission.attendanceDate.toISOString().slice(0, 10)}
                      </td>
                      <td className="px-5 py-4">
                        {submission.section.class.name}
                      </td>
                      <td className="px-5 py-4">
                        {submission.section.name}
                      </td>
                      <td className="px-5 py-4 text-success">{present}</td>
                      <td className="px-5 py-4 text-danger">{absent}</td>
                      <td className="px-5 py-4">
                        {submission.submittedAt.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data.studentOverview.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Student attendance overview</h2>
          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Recorded days</th>
                  <th className="px-5 py-3 font-medium">Present</th>
                  <th className="px-5 py-3 font-medium">Absent</th>
                  <th className="px-5 py-3 font-medium">Attendance</th>
                </tr>
              </thead>
              <tbody>
                {data.studentOverview.map((student) => (
                  <tr
                    key={student.studentId}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-5 py-4">
                      <span className="font-medium">{student.name}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        {student.admissionNo}
                      </span>
                    </td>
                    <td className="px-5 py-4">{student.recordedDays}</td>
                    <td className="px-5 py-4 text-success">{student.present}</td>
                    <td className="px-5 py-4 text-danger">{student.absent}</td>
                    <td className="px-5 py-4">
                      {student.percentage === null
                        ? "0.00%"
                        : `${student.percentage.toFixed(2)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {data.monthlyOverview.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Monthly attendance summary</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.monthlyOverview.map((month) => {
              const recorded = month.present + month.absent;
              const percentage =
                calculateDisplayPercentage(
                  month.present,
                  recorded,
                );

              return (
                <div
                  key={month.month}
                  className="rounded-xl border border-border bg-surface p-4"
                >
                  <p className="font-medium">{month.month}</p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Present: <span className="text-success">{month.present}</span>
                    {" · "}Absent: <span className="text-danger">{month.absent}</span>
                  </p>
                  <p className="mt-1 text-sm font-medium">{percentage}%</p>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
