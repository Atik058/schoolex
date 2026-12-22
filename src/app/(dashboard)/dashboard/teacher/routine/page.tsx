import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import TeacherPlaceholderPage from "@/src/modules/teachers/components/portal/teacher-placeholder-page";

export default async function TeacherRoutinePage() {
  await requireTeacher();

  return (
    <TeacherPlaceholderPage
      title="Class Routine"
      responsibleModule="Class Routine"
    />
  );
}
