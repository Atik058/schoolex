import Link from "next/link";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import ExaminationForm from "@/src/modules/examination/components/admin/examination-form";
import { getAdminExaminationOptionsService } from "@/src/modules/examination/services/examination.service";

export default function CreateExamPage() {
  return (
    <PageContentBoundary variant="form">
      <CreateExamContent />
    </PageContentBoundary>
  );
}

async function CreateExamContent() {
  await requireAdmin();
  const { academicYears, classSubjects } =
    await getAdminExaminationOptionsService();
  const activeAcademicYearId =
    academicYears.find((academicYear) => academicYear.isActive)?.id ?? null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/management/exam"
          className="text-sm text-muted-foreground transition hover:text-primary"
        >
          ← Back to Examinations
        </Link>
        <h1 className="mt-3 text-page-heading font-semibold text-foreground">
          Create Examination
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure the academic year, dates, classes, and subjects. The
          examination will be saved as Draft.
        </p>
      </div>

      {academicYears.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-6">
          <h2 className="font-medium text-foreground">
            No academic years available
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create an academic year before setting up an examination.
          </p>
        </div>
      ) : (
        <ExaminationForm
          mode="create"
          academicYears={academicYears.map(({ id, name }) => ({ id, name }))}
          activeAcademicYearId={activeAcademicYearId}
          classSubjects={classSubjects.map((offering) => ({
            academicYearId: offering.academicYearId,
            classId: offering.classId,
            className: offering.class.name,
            classSortOrder: offering.class.sortOrder,
            subjectId: offering.subjectId,
            subjectName: offering.subject.name,
            subjectCode: offering.subject.code,
          }))}
        />
      )}
    </div>
  );
}
