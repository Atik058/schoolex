
import CreateTeacherForm from "@/src/modules/teachers/components/create-teacher-form";
import { requireAdmin } from "@/src/modules/auth/services/authorization.service";

export default async function CreateTeacherPage() {
  await requireAdmin();

  return <CreateTeacherForm />;
}
