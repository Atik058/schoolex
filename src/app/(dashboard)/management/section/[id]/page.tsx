
import { notFound, redirect } from "next/navigation";

import { getCurrentUser } from "@/src/modules/auth/services/auth.service";
import {
  getAdminSectionById,
  SectionServiceError,
} from "@/src/modules/section/services/section.service";
import { getActiveTeachersForAssignmentService } from "@/src/modules/teachers/services/teacher.service";
import SectionTeacherAssignmentButton from "@/src/modules/section/components/admin/section-teacher-assignment-button";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function SectionDetailsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="detail">
      <SectionDetailsContent {...props} />
    </PageContentBoundary>
  );
}

async function SectionDetailsContent({
  params,
}: PageProps) {
  const user = await getCurrentUser();

  if (!user) redirect("/login");

  if (user.role !== "ADMIN") {
    redirect("/unauthorized");
  }

  const { id } = await params;

  let section;
  let teachers;

  try {
    [section, teachers] = await Promise.all([
      getAdminSectionById(id),
      getActiveTeachersForAssignmentService(),
    ]);
  } catch (error) {
    if (
      error instanceof SectionServiceError &&
      error.code === "SECTION_NOT_FOUND"
    ) {
      notFound();
    }

    throw error;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Section Details
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Basic information about this section.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-6 shadow-sm">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">Section Name</p>
            <p className="mt-1 font-medium text-foreground">
              {section.name}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Class</p>
            <p className="mt-1 font-medium text-foreground">
              {section.class.name}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Capacity</p>
            <p className="mt-1 font-medium text-foreground">
              {section.capacity ?? "Unlimited"}
            </p>
          </div>

          <div>
            <p className="text-sm text-muted-foreground">Created At</p>
            <p className="mt-1 font-medium text-foreground">
              {new Date(section.createdAt).toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>
        </div>
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Subjects for this Section
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Subjects assigned to {section.class.name} for the active academic
            year.
          </p>
        </div>

        {section.class.classSubjects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
            <p className="text-sm text-muted-foreground">
              No subjects are assigned to this class for the active academic
              year.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-secondary">
                  <tr>
                    <th className="px-4 py-3 font-medium text-foreground">
                      Subject Name
                    </th>
                    <th className="px-4 py-3 font-medium text-foreground">
                      Subject Code
                    </th>
                    <th className="px-4 py-3 font-medium text-foreground">
                      Teacher Employee No.
                    </th>
                    <th className="px-4 py-3 font-medium text-foreground">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {section.class.classSubjects.map((classSubject) => (
                    <tr
                      key={classSubject.id}
                      className="border-b border-border last:border-0"
                    >
                      <td className="px-4 py-3 font-medium text-foreground">
                        {classSubject.subject.name}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {classSubject.subject.code}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {classSubject.assignments[0]?.teacher.employeeNo ??
                          "Unassigned"}
                      </td>
                      <td className="px-4 py-3">
                        <SectionTeacherAssignmentButton
                          sectionId={section.id}
                          classSubjectId={classSubject.id}
                          subjectName={classSubject.subject.name}
                          subjectCode={classSubject.subject.code}
                          currentTeacherId={
                            classSubject.assignments[0]?.teacher.id ?? null
                          }
                          currentTeacherEmployeeNo={
                            classSubject.assignments[0]?.teacher.employeeNo ??
                            null
                          }
                          teachers={teachers}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
