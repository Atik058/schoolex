import Link from "next/link";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import { adminAttendanceQuerySchema } from "@/src/modules/attendance/schemas/attendance.schema";
import {
  AttendanceServiceError,
  getAdminAttendancePageService,
} from "@/src/modules/attendance/services/attendance.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function AdminAttendancePage(props: PageProps) {
  return (
    <PageContentBoundary variant="dashboard">
      <AdminAttendanceContent {...props} />
    </PageContentBoundary>
  );
}

async function AdminAttendanceContent({
  searchParams,
}: PageProps) {
  await requireAdmin();
  const params = await searchParams;
  const parsed = adminAttendanceQuerySchema.safeParse(params);
  const query = parsed.success
    ? parsed.data
    : adminAttendanceQuerySchema.parse({ view: "dashboard" });

  let data;
  let rangeError: string | null = null;

  try {
    data = await getAdminAttendancePageService(query);
  } catch (error) {
    if (
      error instanceof AttendanceServiceError &&
      error.code === "INVALID_DATE_RANGE"
    ) {
      rangeError = error.message;
      data = await getAdminAttendancePageService({
        ...query,
        startDate: query.date,
        endDate: query.date,
      });
    } else {
      throw error;
    }
  }

  const buildHref = (
    view: "dashboard" | "records" | "monitor" | "reports",
  ) => {
    const search = new URLSearchParams();
    search.set("view", view);
    if (view === "reports") {
      search.set("reportType", query.reportType);
    }
    if (data.selectedAcademicYear) {
      search.set("academicYearId", data.selectedAcademicYear.id);
    }
    if (query.date) search.set("date", query.date);
    if (query.startDate) search.set("startDate", query.startDate);
    if (query.endDate) search.set("endDate", query.endDate);
    if (query.classId) search.set("classId", query.classId);
    if (query.sectionId) search.set("sectionId", query.sectionId);
    if (query.studentId) search.set("studentId", query.studentId);
    if (query.status) search.set("status", query.status);
    return `/management/attendance?${search.toString()}`;
  };

  const availableSections =
    data.options.classes.find(
      (classOption) => classOption.id === query.classId,
    )?.sections ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Attendance
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Monitor submitted attendance and historical records.
        </p>
      </div>

      {rangeError && (
        <p
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/5 p-4 text-sm text-danger"
        >
          {rangeError}
        </p>
      )}

      {data.message && (
        <p
          role="status"
          className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground"
        >
          {data.message}
        </p>
      )}

      <nav className="flex flex-wrap gap-2">
        {(["dashboard", "records", "monitor", "reports"] as const).map((view) => (
          <Link
            key={view}
            href={buildHref(view)}
            className={
              query.view === view
                ? "rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white"
                : "rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
            }
          >
            {view === "dashboard"
              ? "Dashboard"
              : view === "records"
                ? "Attendance Records"
                : view === "monitor"
                  ? "Submission Monitoring"
                  : "Reports"}
          </Link>
        ))}
      </nav>

      {query.view !== "records" && query.view !== "reports" ? (
        <form
          method="get"
          className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-end"
        >
          <input type="hidden" name="view" value={query.view} />
          <label className="flex-1 space-y-2 text-sm font-medium">
            <span>Academic year</span>
            <select
              name="academicYearId"
              defaultValue={data.selectedAcademicYear?.id ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              {data.options.academicYears.map((year) => (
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
      ) : (
        <form
          method="get"
          className="grid gap-3 rounded-xl border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-4"
        >
          <input type="hidden" name="view" value="records" />
          <label className="space-y-2 text-sm font-medium">
            <span>Academic year</span>
            <select
              name="academicYearId"
              defaultValue={data.selectedAcademicYear?.id ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              {data.options.academicYears.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                  {year.isActive ? " (Active)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Start date</span>
            <input
              type="date"
              name="startDate"
              defaultValue={query.startDate ?? query.date ?? data.date}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>End date</span>
            <input
              type="date"
              name="endDate"
              defaultValue={query.endDate ?? query.date ?? data.date}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Status</span>
            <select
              name="status"
              defaultValue={query.status ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              <option value="">All statuses</option>
              <option value="PRESENT">Present</option>
              <option value="ABSENT">Absent</option>
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Class</span>
            <select
              name="classId"
              defaultValue={query.classId ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              <option value="">All classes</option>
              {data.options.classes.map((classOption) => (
                <option key={classOption.id} value={classOption.id}>
                  {classOption.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Section</span>
            <select
              name="sectionId"
              defaultValue={query.sectionId ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              <option value="">All sections</option>
              {availableSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Student</span>
            <select
              name="studentId"
              defaultValue={query.studentId ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              <option value="">All students</option>
              {data.options.students.map((student) => {
                const name = [student.firstName, student.lastName]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <option key={student.id} value={student.id}>
                    {name} ({student.admissionNo})
                  </option>
                );
              })}
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
            >
              Apply filters
            </button>
          </div>
        </form>
      )}

      {query.view === "reports" && (
        <form
          method="get"
          className="grid gap-3 rounded-xl border border-border bg-surface p-4 md:grid-cols-2 xl:grid-cols-4"
        >
          <input type="hidden" name="view" value="reports" />
          <label className="space-y-2 text-sm font-medium">
            <span>Report type</span>
            <select
              name="reportType"
              defaultValue={query.reportType}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              <option value="student">Student-wise</option>
              <option value="section">Class/section-wise</option>
              <option value="daily">Daily summary</option>
              <option value="monthly">Monthly summary</option>
              <option value="absence">Absence report</option>
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Academic year</span>
            <select
              name="academicYearId"
              defaultValue={data.selectedAcademicYear?.id ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              {data.options.academicYears.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                  {year.isActive ? " (Active)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Start date</span>
            <input
              type="date"
              name="startDate"
              defaultValue={query.startDate ?? query.date ?? data.date}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>End date</span>
            <input
              type="date"
              name="endDate"
              defaultValue={query.endDate ?? query.date ?? data.date}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            />
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Class</span>
            <select
              name="classId"
              defaultValue={query.classId ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              <option value="">All classes</option>
              {data.options.classes.map((classOption) => (
                <option key={classOption.id} value={classOption.id}>
                  {classOption.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Section</span>
            <select
              name="sectionId"
              defaultValue={query.sectionId ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              <option value="">All sections</option>
              {availableSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2 text-sm font-medium">
            <span>Student</span>
            <select
              name="studentId"
              defaultValue={query.studentId ?? ""}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
            >
              <option value="">All students</option>
              {data.options.students.map((student) => {
                const name = [student.firstName, student.lastName]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <option key={student.id} value={student.id}>
                    {name} ({student.admissionNo})
                  </option>
                );
              })}
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
            >
              Generate report
            </button>
          </div>
        </form>
      )}

      {query.view === "dashboard" && data.dashboard && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Expected", data.dashboard.totalEligibleStudents],
              ["Present", data.dashboard.present],
              ["Absent", data.dashboard.absent],
              ["Submitted sections", data.dashboard.submittedSections],
              ["Pending sections", data.dashboard.pendingSections],
            ].map(([label, value]) => (
              <div
                key={String(label)}
                className="rounded-xl border border-border bg-surface p-4"
              >
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <p className="text-sm text-muted-foreground">
              Overall submitted attendance
            </p>
            <p className="mt-1 text-xl font-semibold">
              {data.dashboard.percentage === null
                ? "No submitted records"
                : `${data.dashboard.percentage.toFixed(2)}%`}
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Class</th>
                  <th className="px-5 py-3 font-medium">Section</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Eligible</th>
                  <th className="px-5 py-3 font-medium">Present</th>
                  <th className="px-5 py-3 font-medium">Absent</th>
                  <th className="px-5 py-3 font-medium">Percentage</th>
                </tr>
              </thead>
              <tbody>
                {data.dashboard.sections.map((section) => (
                  <tr
                    key={section.sectionId}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-5 py-4">{section.className}</td>
                    <td className="px-5 py-4">{section.sectionName}</td>
                    <td
                      className={
                        section.status === "SUBMITTED"
                          ? "px-5 py-4 font-medium text-success"
                          : "px-5 py-4 font-medium text-muted-foreground"
                      }
                    >
                      {section.status}
                    </td>
                    <td className="px-5 py-4">{section.eligibleStudents}</td>
                    <td className="px-5 py-4 text-success">{section.present}</td>
                    <td className="px-5 py-4 text-danger">{section.absent}</td>
                    <td className="px-5 py-4">
                      {section.percentage === null
                        ? "-"
                        : `${section.percentage.toFixed(2)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {query.view === "records" && data.records && (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Student</th>
                  <th className="px-5 py-3 font-medium">Admission</th>
                  <th className="px-5 py-3 font-medium">Class</th>
                  <th className="px-5 py-3 font-medium">Section</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Submitted by</th>
                </tr>
              </thead>
              <tbody>
                {data.records.data.map((record) => {
                  const student = record.enrollment.student;
                  const name = [student.firstName, student.lastName]
                    .filter(Boolean)
                    .join(" ");
                  const submitter = record.submission?.submittedBy;
                  const submitterName = submitter
                    ? [submitter.firstName, submitter.lastName]
                        .filter(Boolean)
                        .join(" ")
                    : "-";

                  return (
                    <tr
                      key={record.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-5 py-4 font-medium">{name}</td>
                      <td className="px-5 py-4">{student.admissionNo}</td>
                      <td className="px-5 py-4">
                        {record.enrollment.section.class.name}
                      </td>
                      <td className="px-5 py-4">
                        {record.enrollment.section.name}
                      </td>
                      <td className="px-5 py-4">
                        {record.attendanceDate.toISOString().slice(0, 10)}
                      </td>
                      <td
                        className={
                          record.status === "PRESENT"
                            ? "px-5 py-4 font-medium text-success"
                            : "px-5 py-4 font-medium text-danger"
                        }
                      >
                        {record.status}
                      </td>
                      <td className="px-5 py-4">{submitterName}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {data.records.pagination.totalPages > 1 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                Page {data.records.pagination.page} of{" "}
                {data.records.pagination.totalPages}
              </span>
              <div className="flex gap-2">
                {query.page > 1 && (
                  <Link
                    href={`${buildHref("records")}&page=${query.page - 1}`}
                    className="rounded-lg border border-border px-3 py-2"
                  >
                    Previous
                  </Link>
                )}
                {query.page < data.records.pagination.totalPages && (
                  <Link
                    href={`${buildHref("records")}&page=${query.page + 1}`}
                    className="rounded-lg border border-border px-3 py-2"
                  >
                    Next
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {query.view === "reports" && data.reports && (
        <div className="space-y-4">
          {query.reportType === "student" && (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
                <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Student</th>
                    <th className="px-5 py-3 font-medium">Admission number</th>
                    <th className="px-5 py-3 font-medium">Recorded days</th>
                    <th className="px-5 py-3 font-medium">Present</th>
                    <th className="px-5 py-3 font-medium">Absent</th>
                    <th className="px-5 py-3 font-medium">Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.reports.student.map((student) => (
                    <tr
                      key={student.studentId}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-5 py-4 font-medium">{student.name}</td>
                      <td className="px-5 py-4">{student.admissionNo}</td>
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

              {data.reports.student
                .filter((student) => student.dates.length > 0)
                .map((student) => (
                  <div
                    key={`${student.studentId}-history`}
                    className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm"
                  >
                    <div className="border-b border-border px-5 py-3">
                      <h3 className="font-medium">{student.name} - Attendance history</h3>
                    </div>
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead className="border-b border-border text-muted-foreground">
                        <tr>
                          <th className="px-5 py-3 font-medium">Date</th>
                          <th className="px-5 py-3 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {student.dates.map((entry) => (
                          <tr
                            key={`${student.studentId}-${entry.date}`}
                            className="border-b border-border last:border-0"
                          >
                            <td className="px-5 py-4">{entry.date}</td>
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
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
            </div>
          )}

          {query.reportType === "section" && (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Class</th>
                    <th className="px-5 py-3 font-medium">Section</th>
                    <th className="px-5 py-3 font-medium">Present</th>
                    <th className="px-5 py-3 font-medium">Absent</th>
                    <th className="px-5 py-3 font-medium">Recorded</th>
                    <th className="px-5 py-3 font-medium">Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.reports.section.map((section) => (
                    <tr
                      key={section.sectionId}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-5 py-4">{section.className}</td>
                      <td className="px-5 py-4">{section.sectionName}</td>
                      <td className="px-5 py-4 text-success">{section.present}</td>
                      <td className="px-5 py-4 text-danger">{section.absent}</td>
                      <td className="px-5 py-4">{section.recorded}</td>
                      <td className="px-5 py-4">
                        {section.percentage === null
                          ? "0.00%"
                          : `${section.percentage.toFixed(2)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>

              {data.reports.section.map((section) => (
                <div
                  key={`${section.sectionId}-dates`}
                  className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm"
                >
                  <div className="border-b border-border px-5 py-3">
                    <h3 className="font-medium">
                      {section.className} - Section {section.sectionName} by date
                    </h3>
                  </div>
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="border-b border-border text-muted-foreground">
                      <tr>
                        <th className="px-5 py-3 font-medium">Date</th>
                        <th className="px-5 py-3 font-medium">Present</th>
                        <th className="px-5 py-3 font-medium">Absent</th>
                      </tr>
                    </thead>
                    <tbody>
                      {section.byDate.map((day) => (
                        <tr
                          key={`${section.sectionId}-${day.date}`}
                          className="border-b border-border last:border-0"
                        >
                          <td className="px-5 py-4">{day.date}</td>
                          <td className="px-5 py-4 text-success">{day.present}</td>
                          <td className="px-5 py-4 text-danger">{day.absent}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {query.reportType === "daily" && (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Present</th>
                    <th className="px-5 py-3 font-medium">Absent</th>
                    <th className="px-5 py-3 font-medium">Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.reports.daily.map((day) => (
                    <tr
                      key={day.date}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-5 py-4">{day.date}</td>
                      <td className="px-5 py-4 text-success">{day.present}</td>
                      <td className="px-5 py-4 text-danger">{day.absent}</td>
                      <td className="px-5 py-4">
                        {day.percentage === null
                          ? "0.00%"
                          : `${day.percentage.toFixed(2)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {query.reportType === "monthly" && (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Month</th>
                    <th className="px-5 py-3 font-medium">Present</th>
                    <th className="px-5 py-3 font-medium">Absent</th>
                    <th className="px-5 py-3 font-medium">Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {data.reports.monthly.map((month) => (
                    <tr
                      key={month.month}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-5 py-4">{month.month}</td>
                      <td className="px-5 py-4 text-success">{month.present}</td>
                      <td className="px-5 py-4 text-danger">{month.absent}</td>
                      <td className="px-5 py-4">
                        {month.percentage === null
                          ? "0.00%"
                          : `${month.percentage.toFixed(2)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {query.reportType === "absence" && (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-medium">Student</th>
                    <th className="px-5 py-3 font-medium">Admission number</th>
                    <th className="px-5 py-3 font-medium">Absent count</th>
                    <th className="px-5 py-3 font-medium">Absence dates</th>
                  </tr>
                </thead>
                <tbody>
                  {data.reports.absence.map((student) => (
                    <tr
                      key={student.studentId}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-5 py-4 font-medium">{student.name}</td>
                      <td className="px-5 py-4">{student.admissionNo}</td>
                      <td className="px-5 py-4 text-danger">{student.absent}</td>
                      <td className="px-5 py-4">
                        {student.absenceDates.join(", ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {query.view === "monitor" && data.monitoring && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Class</th>
                <th className="px-5 py-3 font-medium">Section</th>
                <th className="px-5 py-3 font-medium">Assigned teacher</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Submitted at</th>
                <th className="px-5 py-3 font-medium">Inspect</th>
              </tr>
            </thead>
            <tbody>
              {data.monitoring.map((section) => {
                const assignedTeachers = section.assignedTeachers
                  .map((teacher) =>
                    [teacher.firstName, teacher.lastName]
                      .filter(Boolean)
                      .join(" "),
                  )
                  .join(", ");

                return (
                  <tr
                    key={section.sectionId}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-5 py-4">{section.className}</td>
                    <td className="px-5 py-4">{section.sectionName}</td>
                    <td className="px-5 py-4">
                      {assignedTeachers || "Not assigned"}
                    </td>
                    <td
                      className={
                        section.status === "SUBMITTED"
                          ? "px-5 py-4 font-medium text-success"
                          : "px-5 py-4 font-medium text-muted-foreground"
                      }
                    >
                      {section.status}
                    </td>
                    <td className="px-5 py-4">
                      {section.submittedAt
                        ? section.submittedAt.toLocaleString()
                        : "-"}
                    </td>
                    <td className="px-5 py-4">
                      {section.submissionId ? (
                        <Link
                          href={`/management/attendance/submissions/${section.submissionId}`}
                          className="rounded-lg border border-border px-3 py-2"
                        >
                          View
                        </Link>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}