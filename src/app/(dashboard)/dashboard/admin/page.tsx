import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function Page() {
  return (
    <PageContentBoundary variant="dashboard">
      <AdminDashboardContent />
    </PageContentBoundary>
  );
}

async function AdminDashboardContent() {
    const user = await requireAdmin();
  return (
    <main>
      <h1>Admin Dashboard</h1>
      <p>Welcome, {user.username}</p>
    </main>
  );
}
