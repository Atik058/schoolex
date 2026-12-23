
import Link from "next/link";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import { getAdminClasses } from "@/src/modules/classes/services/admin-class.service";

import SectionForm from "@/src/modules/section/components/admin/section-form";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function CreateSectionPage() {
  return (
    <PageContentBoundary variant="form">
      <CreateSectionContent />
    </PageContentBoundary>
  );
}

async function CreateSectionContent() {
  await requireAdmin();

  const classResult = await getAdminClasses({
    page: 1,
    limit: 100,
  });

  const classes = classResult.data.map((item) => ({
    id: item.id,
    name: item.name,
  }));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/management/section"
          className="text-sm text-muted-foreground transition hover:text-primary"
        >
          ← Back to Sections
        </Link>

        <h1 className="mt-3 text-page-heading font-semibold text-foreground">
          Create Section
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Add a new section to an existing class.
        </p>
      </div>

      {classes.length > 0 ? (
        <SectionForm mode="create" classes={classes} />
      ) : (
        <div className="rounded-xl border border-border bg-surface p-6">
          <h2 className="font-medium text-foreground">
            No classes available
          </h2>

          <p className="mt-1 text-sm text-muted-foreground">
            You need to create a class before creating a section.
          </p>

          <Link
            href="/management/classes/create"
            className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white"
          >
            Create Class
          </Link>
        </div>
      )}
    </div>
  );
}