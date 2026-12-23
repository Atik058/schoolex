import { DashboardUserGuard } from "@/src/components/layouts/dashboard-user-guard";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function ResultPage() {
  return (
    <PageContentBoundary>
      <DashboardUserGuard>
        <div>
          <h1>Result Management</h1>
        </div>
      </DashboardUserGuard>
    </PageContentBoundary>
  );
}