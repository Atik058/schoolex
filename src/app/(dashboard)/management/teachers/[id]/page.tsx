import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import TeacherStatusControl from "@/src/modules/teachers/components/admin/teacher-status-control";
import {
  getAdminTeacherDetailsService,
  TeacherServiceError,
} from "@/src/modules/teachers/services/teacher.service";

type PageProps = {
  params: Promise<{ id: string }>;
};

function formatDate(value: Date | null) {
  return value
    ? value.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap font-medium text-foreground">
        {value || "—"}
      </dd>
    </div>
  );
}

export default function TeacherDetailsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="detail">
      <TeacherDetailsContent {...props} />
    </PageContentBoundary>
  );
}

async function TeacherDetailsContent({ params }: PageProps) {
  await requireAdmin();
  const { id } = await params;

  let teacher;
  try {
    teacher = await getAdminTeacherDetailsService(id);
  } catch (error) {
    if (error instanceof TeacherServiceError) {
      notFound();
    }

    throw error;
  }

  if (!teacher) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/management/teachers"
            className="text-sm text-muted-foreground hover:text-primary"
          >
            ← Back to teachers
          </Link>
          <h1 className="mt-3 text-page-heading font-semibold text-foreground">
            {[teacher.firstName, teacher.lastName].filter(Boolean).join(" ")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Teacher details and read-only teaching assignments.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href={`/management/teachers/${teacher.id}/edit`}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
          >
            Edit profile
          </Link>
          <TeacherStatusControl
            teacherId={teacher.id}
            isActive={teacher.isActive}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="font-semibold text-foreground">Personal information</h2>
          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            <DetailField label="Employee number" value={teacher.employeeNo} />
            <DetailField
              label="Full name"
              value={[teacher.firstName, teacher.lastName]
                .filter(Boolean)
                .join(" ")}
            />
            <DetailField label="Email" value={teacher.email ?? "—"} />
            <DetailField label="Phone number" value={teacher.phone ?? "—"} />
            <div className="sm:col-span-2">
              <DetailField label="Address" value={teacher.address ?? "—"} />
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="font-semibold text-foreground">Account information</h2>
          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            <DetailField
              label="Login email"
              value={teacher.user?.email ?? "No linked account"}
            />
            <DetailField
              label="Account status"
              value={
                teacher.user
                  ? teacher.user.isActive
                    ? "Active"
                    : "Inactive"
                  : "No linked account"
              }
            />
            <DetailField
              label="Account role"
              value={teacher.user?.role ?? "No linked account"}
            />
            <DetailField
              label="Teacher status"
              value={teacher.isActive ? "Active" : "Inactive"}
            />
          </dl>
        </section>

        <section className="rounded-xl border border-border bg-surface p-6 shadow-sm lg:col-span-2">
          <h2 className="font-semibold text-foreground">Professional information</h2>
          <dl className="mt-5 grid gap-5 sm:grid-cols-2">
            <DetailField
              label="Joining date"
              value={formatDate(teacher.joiningDate)}
            />
          </dl>
        </section>
      </div>

      <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <div>
          <h2 className="font-semibold text-foreground">
            Teaching assignment overview
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Current and historical assignments are read-only here.
          </p>
        </div>

        {teacher.assignments.length > 0 ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 font-medium">Academic year</th>
                  <th className="px-3 py-3 font-medium">Class</th>
                  <th className="px-3 py-3 font-medium">Section</th>
                  <th className="px-3 py-3 font-medium">Subject</th>
                </tr>
              </thead>
              <tbody>
                {teacher.assignments.map((assignment) => (
                  <tr
                    key={assignment.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-3 py-3">
                      <span>{assignment.classSubject.academicYear.name}</span>
                      {assignment.classSubject.academicYear.isActive && (
                        <span className="ml-2 text-xs text-primary">Active</span>
                      )}
                    </td>
                    <td className="px-3 py-3">{assignment.section.class.name}</td>
                    <td className="px-3 py-3">{assignment.section.name}</td>
                    <td className="px-3 py-3">
                      {assignment.classSubject.subject.name}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-5 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
            No teaching assignments are recorded for this teacher.
          </p>
        )}
      </section>
    </div>
  );
}
