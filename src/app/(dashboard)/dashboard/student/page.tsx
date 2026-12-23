import { DashboardUserGuard } from "@/src/components/layouts/dashboard-user-guard";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function Page() {
    return (
      <PageContentBoundary>
        <DashboardUserGuard>
          <div>Student page</div>
        </DashboardUserGuard>
      </PageContentBoundary>
    );
}