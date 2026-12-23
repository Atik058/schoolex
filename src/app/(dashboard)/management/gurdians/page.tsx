import { DashboardUserGuard } from "@/src/components/layouts/dashboard-user-guard";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function GurdianPage() {
  return (
    <PageContentBoundary>
      <DashboardUserGuard>
        <div>
          <h1>Gurdian Management</h1>
        </div>
      </DashboardUserGuard>
    </PageContentBoundary>
  );
}