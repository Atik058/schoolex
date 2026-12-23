import Link from "next/link";
import { notFound } from "next/navigation";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import TeacherEditForm from "@/src/modules/teachers/components/admin/teacher-edit-form";
import {
  getAdminTeacherDetailsService,
  TeacherServiceError,
} from "@/src/modules/teachers/services/teacher.service";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function TeacherEditPage(props: PageProps) {
  return (
    <PageContentBoundary variant="form">
      <TeacherEditContent {...props} />
    </PageContentBoundary>
  );
}

async function TeacherEditContent({ params }: PageProps) {
  await requireAdmin();
  const { id } = await params;

  let teacher;
  try {
    teacher = await getAdminTeacherDetailsService(id);
  } catch (error) {
    if (error instanceof TeacherServiceError) {
      notFound();
    }

    throw error;
  }

  if (!teacher) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={`/management/teachers/${teacher.id}`}
          className="text-sm text-muted-foreground hover:text-primary"
        >
          ← Back to teacher
        </Link>
        <h1 className="mt-3 text-page-heading font-semibold text-foreground">
          Edit teacher profile
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update profile information for{" "}
          {[teacher.firstName, teacher.lastName].filter(Boolean).join(" ")}.
        </p>
      </div>

      <TeacherEditForm
        teacher={{
          id: teacher.id,
          employeeNo: teacher.employeeNo,
          firstName: teacher.firstName,
          lastName: teacher.lastName,
          email: teacher.user?.email ?? teacher.email,
          phone: teacher.phone,
          address: teacher.address,
          joiningDate: teacher.joiningDate?.toISOString().slice(0, 10) ?? "",
        }}
      />
    </div>
  );
}
