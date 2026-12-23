import { UserRole } from "@/generated/prisma/client";
import { requireRole } from "@/src/modules/auth/services/authorization.service";
import { createAdmissionSignedUrl } from "@/src/lib/supabase/storage";
import GuardianChildrenList from "@/src/modules/students/components/guardian/guardian-children-list";
import {
  getGuardianChildrenService,
  StudentServiceError,
} from "@/src/modules/students/services/student.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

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

export default function GuardianChildrenPage() {
  return (
    <PageContentBoundary variant="list">
      <GuardianChildrenContent />
    </PageContentBoundary>
  );
}

async function GuardianChildrenContent() {
  const user = await requireRole([UserRole.GUARDIAN]);

  let result;
  try {
    result = await getGuardianChildrenService(user.id);
  } catch (error) {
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

  const students = await Promise.all(
    result.students.map(async (student) => {
      const photoPath =
        student.admissionApplication?.documents[0]?.storagePath ?? null;
      let photoUrl: string | null = null;

      if (photoPath) {
        try {
          photoUrl = await createAdmissionSignedUrl(photoPath);
        } catch (error) {
          console.error("[guardianChildrenPhoto]", error);
        }
      }

      return { ...student, photoUrl };
    }),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          My Children
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Students associated with your guardian account.
        </p>
      </div>
      <GuardianChildrenList
        students={students}
        activeAcademicYearName={result.activeAcademicYear.name}
      />
    </div>
  );
}
