import { getCurrentUser } from "@/src/modules/auth/services/auth.service";
import { redirect } from "next/navigation";


export default async function DashboardPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/sign-in");
  }

  switch (user.role) {
    case "ADMIN":
      redirect("dashboard/admin");

    case "TEACHER":
      redirect("dashboard/teacher");

    case "STUDENT":
      redirect("dashboard/student");

    case "GUARDIAN":
      redirect("dashboard/guardian");

    default:
      redirect("/sign-in");
  }
}