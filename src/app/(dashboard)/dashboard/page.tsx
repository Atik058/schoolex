import { getCurrentUser } from "@/src/modules/auth/services/auth.service";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function DashboardPage() {
  return (
    <PageContentBoundary variant="dashboard">
      <DashboardContent />
    </PageContentBoundary>
  );
}

async function DashboardContent() {
  await connection();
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

  return null;
}
