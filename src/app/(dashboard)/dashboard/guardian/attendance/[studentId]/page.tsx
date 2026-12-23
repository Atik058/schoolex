import Link from "next/link";
import { notFound } from "next/navigation";

import { UserRole } from "@/generated/prisma/client";
import { requireRole } from "@/src/modules/auth/services/authorization.service";
import {
  AttendanceServiceError,
  getGuardianAttendanceHistoryService,
} from "@/src/modules/attendance/services/attendance.service";
import { guardianAttendanceQuerySchema } from "@/src/modules/attendance/schemas/attendance.schema";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function GuardianAttendanceHistoryPage(props: PageProps) {
  return (
    <PageContentBoundary variant="detail">
      <GuardianAttendanceHistoryContent {...props} />
    </PageContentBoundary>
  );
}

async function GuardianAttendanceHistoryContent({
  params,
  searchParams,
}: PageProps) {
  const user = await requireRole([UserRole.GUARDIAN]);
  const { studentId } = await params;
  const paramsData = await searchParams;
  const parsed = guardianAttendanceQuerySchema.safeParse(paramsData);
  const query = parsed.success
    ? parsed.data
    : { academicYearId: undefined, startDate: undefined, endDate: undefined };

  let data;

  try {
    data = await getGuardianAttendanceHistoryService(
      user.id,
      studentId,
      query.academicYearId,
      query.startDate,
      query.endDate,
    );
  } catch (error) {
    if (error instanceof AttendanceServiceError) {
      notFound();
    }
    throw error;
  }

  if (!data) notFound();

  const name = [data.student.firstName, data.student.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-page-heading font-semibold text-foreground">
            {name} Attendance
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Admission No. {data.student.admissionNo}
          </p>
        </div>
        <Link
          href="/dashboard/guardian/attendance"
          className="text-sm font-medium text-muted-foreground hover:text-primary"
        >
          Back to attendance
        </Link>
      </div>

      <form
        method="get"
        className="grid gap-3 rounded-xl border border-border bg-surface p-4 md:grid-cols-4"
      >
        <label className="space-y-2 text-sm font-medium">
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
        <label className="space-y-2 text-sm font-medium">
          <span>Start date</span>
          <input
            type="date"
            name="startDate"
            defaultValue={query.startDate ?? ""}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          <span>End date</span>
          <input
            type="date"
            name="endDate"
            defaultValue={query.endDate ?? ""}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          />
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

      {data.selectedAcademicYear ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Recorded", data.summary.recorded],
              ["Present", data.summary.present],
              ["Absent", data.summary.absent],
              [
                "Attendance",
                data.summary.percentage === null
                  ? "0.00%"
                  : `${data.summary.percentage.toFixed(2)}%`,
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-border bg-surface p-4"
              >
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-border bg-surface shadow-sm">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Class</th>
                  <th className="px-5 py-3 font-medium">Section</th>
                </tr>
              </thead>
              <tbody>
                {data.records.map((record) => (
                  <tr
                    key={record.id}
                    className="border-b border-border last:border-0"
                  >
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
                    <td className="px-5 py-4">
                      {record.enrollment.section.class.name}
                    </td>
                    <td className="px-5 py-4">
                      {record.enrollment.section.name}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.monthly.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-semibold">Monthly attendance history</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {data.monthly.map((month) => (
                  <div
                    key={month.month}
                    className="rounded-xl border border-border bg-surface p-4"
                  >
                    <p className="font-medium">{month.month}</p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Present: <span className="text-success">{month.present}</span>
                      {" · "}Absent: <span className="text-danger">{month.absent}</span>
                    </p>
                    <p className="mt-1 text-sm font-medium">
                      {month.percentage === null
                        ? "0.00%"
                        : `${month.percentage.toFixed(2)}%`}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
          No enrollment record is available for this child.
        </div>
      )}
    </div>
  );
}
