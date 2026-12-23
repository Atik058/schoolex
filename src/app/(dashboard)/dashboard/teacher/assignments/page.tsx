import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import TeacherAssignmentTable from "@/src/modules/teachers/components/portal/teacher-assignment-table";
import { teacherAssignmentsQuerySchema } from "@/src/modules/teachers/schemas/teacher-portal.schema";
import { getTeacherTeachingAssignmentsService } from "@/src/modules/teachers/services/teacher.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function TeacherAssignmentsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="list">
      <TeacherAssignmentsContent {...props} />
    </PageContentBoundary>
  );
}

async function TeacherAssignmentsContent({
  searchParams,
}: PageProps) {
  const user = await requireTeacher();
  const params = await searchParams;
  const parsedQuery = teacherAssignmentsQuerySchema.safeParse(params);
  const requestedAcademicYearId = parsedQuery.success
    ? parsedQuery.data.academicYearId
    : undefined;
  const teachingData = await getTeacherTeachingAssignmentsService(
    user.teacher.id,
    requestedAcademicYearId,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          My Teaching Assignments
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          View your current and historical teaching assignments.
        </p>
      </div>

      {teachingData.message && (
        <p
          role="status"
          className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground"
        >
          {teachingData.message}
        </p>
      )}

      <form
        method="get"
        className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-end"
      >
        <label className="flex-1 space-y-2 text-sm font-medium text-foreground">
          <span>Academic year</span>
          <select
            name="academicYearId"
            defaultValue={teachingData.selectedAcademicYear?.id ?? ""}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          >
            <option value="">Select academic year</option>
            {teachingData.academicYears.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
                {year.isActive ? " (Active)" : ""}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
        >
          View assignments
        </button>
      </form>

      <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <div className="mb-4">
          <h2 className="font-semibold text-foreground">
            {teachingData.selectedAcademicYear
              ? teachingData.selectedAcademicYear.name
              : "Teaching assignments"}
          </h2>
        </div>
        <TeacherAssignmentTable assignments={teachingData.assignments} />
      </section>
    </div>
  );
}
