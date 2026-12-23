import { DashboardUserGuard } from "@/src/components/layouts/dashboard-user-guard";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function EditSectionPage() {
  return (
    <PageContentBoundary variant="form">
      <DashboardUserGuard>
        <div>Edit Section</div>
      </DashboardUserGuard>
    </PageContentBoundary>
  );
}