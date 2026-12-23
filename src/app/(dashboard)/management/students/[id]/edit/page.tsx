import { notFound } from "next/navigation";
import Link from "next/link";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import {
  getStudentDetailsService,
  StudentServiceError,
} from "@/src/modules/students/services/student.service";
import StudentEditForm from "@/src/modules/students/components/admin/student-edit-form";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function StudentEditPage(props: PageProps) {
  return (
    <PageContentBoundary variant="form">
      <StudentEditContent {...props} />
    </PageContentBoundary>
  );
}

async function StudentEditContent({ params }: PageProps) {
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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={`/management/students/${student.id}`}
          className="text-sm text-muted-foreground hover:text-primary"
        >
          ← Back to student
        </Link>
        <h1 className="mt-3 text-page-heading font-semibold text-foreground">
          Edit Student Information
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update personal information for {[student.firstName, student.lastName].filter(Boolean).join(" ")}.
        </p>
      </div>
      <StudentEditForm
        student={{
          id: student.id,
          firstName: student.firstName,
          lastName: student.lastName,
          dateOfBirth: student.dateOfBirth,
          gender: student.gender,
          phone: student.phone,
          presentAddress: student.presentAddress,
          permanentAddress: student.permanentAddress,
          admissionNo: student.admissionNo,
        }}
      />
    </div>
  );
}
