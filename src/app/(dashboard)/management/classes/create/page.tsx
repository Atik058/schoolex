import { prisma } from "@/src/lib/prisma";
import CreateSectionForm from "@/src/modules/classes/components/admin/create-section";
import { DashboardUserGuard } from "@/src/components/layouts/dashboard-user-guard";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";


export default function CreateSectionPage() {
  return (
    <PageContentBoundary variant="form">
      <DashboardUserGuard>
        <CreateSectionContent />
      </DashboardUserGuard>
    </PageContentBoundary>
  );
}

async function CreateSectionContent() {
  const classes = await prisma.class.findMany({
    select: {
      id: true,
      name: true,
    },
    orderBy: {
      sortOrder: "asc",
    },
  });

  return <CreateSectionForm classes={classes} />;
}