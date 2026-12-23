import Link from "next/link";

import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import TeacherStudentList from "@/src/modules/teachers/components/portal/teacher-student-list";
import { teacherStudentsQuerySchema } from "@/src/modules/teachers/schemas/teacher-portal.schema";
import { getTeacherStudentsPageService } from "@/src/modules/teachers/services/teacher-student.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function TeacherStudentsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="list">
      <TeacherStudentsContent {...props} />
    </PageContentBoundary>
  );
}

async function TeacherStudentsContent({
  searchParams,
}: PageProps) {
  const user = await requireTeacher();
  const params = await searchParams;
  const parsedQuery = teacherStudentsQuerySchema.safeParse(params);
  const query = parsedQuery.success ? parsedQuery.data : {};
  const directory = await getTeacherStudentsPageService(
    user.teacher.id,
    query,
  );
  const message = [
    !parsedQuery.success
      ? "One or more filters are invalid and were ignored."
      : null,
    directory.message || null,
  ]
    .filter(Boolean)
    .join(" ");
  const sections = directory.sections.filter(
    (section) =>
      !directory.selectedClassId ||
      section.classId === directory.selectedClassId,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          My Students
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Students enrolled in your assigned sections.
        </p>
      </div>

      {message && (
        <p
          role="status"
          className="rounded-lg border border-border bg-surface p-4 text-sm text-muted-foreground"
        >
          {message}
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
            defaultValue={directory.selectedAcademicYear?.id ?? ""}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          >
            <option value="">Select academic year</option>
            {directory.academicYears.map((year) => (
              <option key={year.id} value={year.id}>
                {year.name}
                {year.isActive ? " (Active)" : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="flex-1 space-y-2 text-sm font-medium text-foreground">
          <span>Class</span>
          <select
            name="classId"
            defaultValue={directory.selectedClassId}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          >
            <option value="">All assigned classes</option>
            {directory.classes.map((classOption) => (
              <option key={classOption.id} value={classOption.id}>
                {classOption.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex-1 space-y-2 text-sm font-medium text-foreground">
          <span>Section</span>
          <select
            name="sectionId"
            defaultValue={directory.selectedSectionId}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          >
            <option value="">All assigned sections</option>
            {sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.name}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
          >
            Apply filters
          </button>
          <Link
            href="/dashboard/teacher/students"
            className="text-sm text-muted-foreground hover:text-primary"
          >
            Clear
          </Link>
        </div>
      </form>

      <TeacherStudentList
        students={directory.students}
        academicYearId={directory.selectedAcademicYear?.id ?? null}
      />
    </div>
  );
}
