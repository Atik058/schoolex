import Link from "next/link";
import { notFound } from "next/navigation";

import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import TeacherExaminationMarkForm from "@/src/modules/examination/components/teacher/teacher-examination-mark-form";
import {
  ExaminationServiceError,
  getTeacherExaminationMarkRosterService,
} from "@/src/modules/examination/services/examination.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type TeacherExaminationMarkPageProps = {
  params: Promise<{
    examinationSubjectId: string;
    sectionId: string;
  }>;
};

function MarkEntryUnavailable({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4 rounded-xl border border-border bg-surface p-6">
      <h1 className="text-lg font-semibold text-foreground">
        Mark entry unavailable
      </h1>
      <p role="status" className="text-sm text-muted-foreground">
        {message}
      </p>
      <Link
        href="/dashboard/teacher/exams-results"
        className="inline-flex rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
      >
        Back to Exams &amp; Results
      </Link>
    </div>
  );
}

export default function TeacherExaminationMarkPage(
  props: TeacherExaminationMarkPageProps,
) {
  return (
    <PageContentBoundary variant="form">
      <TeacherExaminationMarkContent {...props} />
    </PageContentBoundary>
  );
}

async function TeacherExaminationMarkContent({
  params,
}: TeacherExaminationMarkPageProps) {
  const user = await requireTeacher();
  const { examinationSubjectId, sectionId } = await params;

  let data;

  try {
    data = await getTeacherExaminationMarkRosterService(
      user.teacher.id,
      examinationSubjectId,
      sectionId,
    );
  } catch (error) {
    if (error instanceof ExaminationServiceError) {
      if (
        error.code === "INVALID_INPUT" ||
        error.code === "EXAMINATION_SUBJECT_NOT_FOUND"
      ) {
        notFound();
      }

      if (error.code === "TEACHER_NOT_AUTHORIZED") {
        return (
          <MarkEntryUnavailable message="This mark-entry page is not available for your account." />
        );
      }

      if (error.code === "EXAMINATION_NOT_OPEN") {
        return (
          <MarkEntryUnavailable message="Mark entry is no longer open for this examination. Return to the list to view currently open assignments." />
        );
      }
    }

    throw error;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/dashboard/teacher/exams-results"
            className="text-sm text-muted-foreground transition hover:text-primary"
          >
            ← Back to Exams &amp; Results
          </Link>
          <h1 className="mt-3 text-page-heading font-semibold text-foreground">
            {data.examination.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.examination.academicYear.name} · {data.section.class.name} ·
            {" "}Section {data.section.name} · {data.subject.name}
          </p>
        </div>
        <p className="rounded-full bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">
          Mark entry open
        </p>
      </div>

      <TeacherExaminationMarkForm
        examinationSubjectId={data.examinationSubjectId}
        sectionId={data.section.id}
        roster={data.roster}
      />
    </div>
  );
}
