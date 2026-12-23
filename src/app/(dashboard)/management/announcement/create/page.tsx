import { DashboardUserGuard } from "@/src/components/layouts/dashboard-user-guard";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function CreateAnnouncementPage() {
  return (
    <PageContentBoundary variant="form">
      <DashboardUserGuard>
        <div className="p-6">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Create Announcement
          </h1>
          <p className="mt-2 text-sm text-foreground/60">
            Fill in the details below to add a new announcement.
          </p>
        </div>
      </DashboardUserGuard>
    </PageContentBoundary>
  );
}
