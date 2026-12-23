import { notFound } from "next/navigation";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import { createAdmissionSignedUrl } from "@/src/lib/supabase/storage";
import {
  getStudentDetailsService,
  StudentServiceError,
} from "@/src/modules/students/services/student.service";
import StudentDetailsView from "@/src/modules/students/components/admin/student-details-view";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function StudentDetailsPage(props: PageProps) {
  return (
    <PageContentBoundary variant="detail">
      <StudentDetailsContent {...props} />
    </PageContentBoundary>
  );
}

async function StudentDetailsContent({ params }: PageProps) {
  await requireAdmin();
  const { id } = await params;

  let student;
  try {
    student = await getStudentDetailsService(id);
  } catch (error) {
    if (
      error instanceof StudentServiceError &&
      error.code === "STUDENT_NOT_FOUND"
    ) {
      notFound();
    }
    throw error;
  }

  let photoUrl: string | null = null;
  const photoPath =
    student.admissionApplication?.documents[0]?.storagePath;
  if (photoPath) {
    try {
      photoUrl = await createAdmissionSignedUrl(photoPath);
    } catch (error) {
      console.error("[studentDetailsPhoto]", error);
    }
  }

  return <StudentDetailsView student={student} photoUrl={photoUrl} />;
}
