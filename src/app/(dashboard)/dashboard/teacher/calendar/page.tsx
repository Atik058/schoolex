import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import TeacherPlaceholderPage from "@/src/modules/teachers/components/portal/teacher-placeholder-page";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function TeacherCalendarPage() {
  return (
    <PageContentBoundary variant="detail">
      <TeacherCalendarContent />
    </PageContentBoundary>
  );
}

async function TeacherCalendarContent() {
  await requireTeacher();

  return (
    <TeacherPlaceholderPage
      title="Academic Calendar"
      responsibleModule="Academic Calendar"
    />
  );
}
