import { notFound } from "next/navigation";

import { UserRole } from "@/generated/prisma/client";
import { requireRole } from "@/src/modules/auth/services/authorization.service";
import GuardianExaminationResults from "@/src/modules/examination/components/guardian/guardian-examination-results";
import {
  ExaminationServiceError,
  getGuardianExaminationResultsService,
} from "@/src/modules/examination/services/examination.service";
import { createAdmissionSignedUrl } from "@/src/lib/supabase/storage";
import GuardianChildDetails from "@/src/modules/students/components/guardian/guardian-child-details";
import {
  getGuardianChildDetailsService,
  StudentServiceError,
} from "@/src/modules/students/services/student.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

type PageProps = {
  params: Promise<{ studentId: string }>;
};

function ConfigurationError({ message }: { message: string }) {
  return (
    <div className="rounded-card border border-danger/30 bg-danger/5 p-5">
      <h2 className="font-semibold text-foreground">
        Academic year configuration error
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

export default function GuardianChildDetailsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="detail">
      <GuardianChildDetailsContent {...props} />
    </PageContentBoundary>
  );
}

async function GuardianChildDetailsContent({
  params,
}: PageProps) {
  const user = await requireRole([UserRole.GUARDIAN]);
  const { studentId } = await params;

  let result;
  try {
    result = await getGuardianChildDetailsService(user.id, studentId);
  } catch (error) {
    if (
      error instanceof StudentServiceError &&
      error.code === "STUDENT_NOT_FOUND"
    ) {
      notFound();
    }

    if (
      error instanceof StudentServiceError &&
      (
        error.code === "ACTIVE_ACADEMIC_YEAR_NOT_CONFIGURED" ||
        error.code === "MULTIPLE_ACTIVE_ACADEMIC_YEARS"
      )
    ) {
      return <ConfigurationError message={error.message} />;
    }

    throw error;
  }

  let examinationResults;

  try {
    const result = await getGuardianExaminationResultsService(
      user.id,
      studentId,
    );
    examinationResults = result.results;
  } catch (error) {
    if (
      error instanceof ExaminationServiceError &&
      (
        error.code === "STUDENT_NOT_FOUND" ||
        error.code === "INVALID_INPUT"
      )
    ) {
      notFound();
    }

    throw error;
  }

  const { student, activeAcademicYear } = result;
  const photoPath =
    student.admissionApplication?.documents[0]?.storagePath ?? null;
  let photoUrl: string | null = null;

  if (photoPath) {
    try {
      photoUrl = await createAdmissionSignedUrl(photoPath);
    } catch (error) {
      console.error("[guardianChildPhoto]", error);
    }
  }

  return (
    <div className="space-y-6">
      <GuardianChildDetails
        student={student}
        activeAcademicYear={activeAcademicYear}
        photoUrl={photoUrl}
      />
      <GuardianExaminationResults results={examinationResults} />
    </div>
  );
}
