
import CreateTeacherForm from "@/src/modules/teachers/components/create-teacher-form";
import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function CreateTeacherPage() {
  return (
    <PageContentBoundary variant="form">
      <CreateTeacherContent />
    </PageContentBoundary>
  );
}

async function CreateTeacherContent() {
  await requireAdmin();

  return <CreateTeacherForm />;
}
