import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import TeacherAssignmentTable from "@/src/modules/teachers/components/portal/teacher-assignment-table";
import { getTeacherDashboardService } from "@/src/modules/teachers/services/teacher.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function TeacherDashboardPage() {
  return (
    <PageContentBoundary variant="dashboard">
      <TeacherDashboardContent />
    </PageContentBoundary>
  );
}

async function TeacherDashboardContent() {
  const user = await requireTeacher();
  const dashboard = await getTeacherDashboardService(user.teacher.id);
  const teacherName = [dashboard.profile.firstName, dashboard.profile.lastName]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Welcome, {teacherName}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Here is your teaching overview.
        </p>
      </div>

      {dashboard.message && (
        <p
          role="status"
          className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground"
        >
          {dashboard.message}
        </p>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Assigned classes", value: dashboard.summary.classes },
          { label: "Assigned sections", value: dashboard.summary.sections },
          { label: "Assigned subjects", value: dashboard.summary.subjects },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-border bg-surface p-5 shadow-sm"
          >
            <p className="text-sm text-muted-foreground">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold text-foreground">
              {item.value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <div className="mb-4">
          <h2 className="font-semibold text-foreground">
            Teaching assignments
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {dashboard.selectedAcademicYear
              ? `Assignments for ${dashboard.selectedAcademicYear.name}`
              : "Assignments for the active academic year"}
          </p>
        </div>
        <TeacherAssignmentTable assignments={dashboard.assignments} />
      </section>
    </div>
  );
}