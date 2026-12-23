import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import ExaminationForm from "@/src/modules/examination/components/admin/examination-form";
import {
  getAdminExaminationByIdService,
  getAdminExaminationOptionsService,
} from "@/src/modules/examination/services/examination.service";

type EditExamPageProps = {
  params: Promise<{ id: string }>;
};

function formatDateInput(date: Date | null) {
  return date?.toISOString().slice(0, 10) ?? "";
}

export default function EditExamPage(props: EditExamPageProps) {
  return (
    <PageContentBoundary variant="form">
      <EditExamContent {...props} />
    </PageContentBoundary>
  );
}

async function EditExamContent({ params }: EditExamPageProps) {
  await requireAdmin();
  const { id } = await params;
  const examination = await getAdminExaminationByIdService(id);

  if (!examination) {
    notFound();
  }

  if (examination.status !== "DRAFT") {
    redirect("/management/exam");
  }

  const { academicYears, classSubjects } =
    await getAdminExaminationOptionsService();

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
          Edit Examination
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Draft configuration can be changed until mark entry is opened.
        </p>
      </div>

      <ExaminationForm
        mode="edit"
        academicYears={academicYears.map(({ id, name }) => ({ id, name }))}
        activeAcademicYearId={
          academicYears.find((academicYear) => academicYear.isActive)?.id ??
          null
        }
        classSubjects={classSubjects.map((offering) => ({
          academicYearId: offering.academicYearId,
          classId: offering.classId,
          className: offering.class.name,
          classSortOrder: offering.class.sortOrder,
          subjectId: offering.subjectId,
          subjectName: offering.subject.name,
          subjectCode: offering.subject.code,
        }))}
        initialData={{
          id: examination.id,
          academicYearId: examination.academicYear.id,
          name: examination.name,
          startDate: formatDateInput(examination.startDate),
          endDate: formatDateInput(examination.endDate),
          classes: examination.classes.map((item) => ({
            classId: item.class.id,
            className: item.class.name,
            subjects: item.subjects.map(({ subject }) => ({
              id: subject.id,
              name: subject.name,
              code: subject.code,
            })),
          })),
        }}
      />
    </div>
  );
}
