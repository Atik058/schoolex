import { requireTeacher } from "@/src/modules/auth/services/authorization.service";
import TeacherPlaceholderPage from "@/src/modules/teachers/components/portal/teacher-placeholder-page";

export default async function TeacherAttendancePage() {
  await requireTeacher();

  return (
    <TeacherPlaceholderPage
      title="Attendance"
      responsibleModule="Attendance"
    />
  );
}
