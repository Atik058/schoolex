import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import TeacherPlaceholderPage from "@/src/modules/teachers/components/portal/teacher-placeholder-page";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function TeacherRoutinePage() {
  return (
    <PageContentBoundary variant="detail">
      <TeacherRoutineContent />
    </PageContentBoundary>
  );
}

async function TeacherRoutineContent() {
  await requireTeacher();

  return (
    <TeacherPlaceholderPage
      title="Class Routine"
      responsibleModule="Class Routine"
    />
  );
}
