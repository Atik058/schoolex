import { DashboardUserGuard } from "@/src/components/layouts/dashboard-user-guard";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function CreateGurdiansPage() {
  return (
    <PageContentBoundary variant="form">
      <DashboardUserGuard>
        <div className="p-6">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Create Gurdians
          </h1>
          <p className="mt-2 text-sm text-foreground/60">
            Fill in the details below to add a new gurdians.
          </p>
        </div>
      </DashboardUserGuard>
    </PageContentBoundary>
  );
}
