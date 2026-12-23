
import Link from "next/link";

import { requireAdmin } from "@/src/modules/auth/services/authorization.service";
import SubjectForm from "@/src/modules/subject/components/admin/subject-form";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";


export default function CreateSubjectPage() {
  return (
    <PageContentBoundary variant="form">
      <CreateSubjectContent />
    </PageContentBoundary>
  );
}

async function CreateSubjectContent() {
  await requireAdmin();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/management/subjects"
          className="text-sm text-muted-foreground transition hover:text-primary"
        >
          ← Back to Subjects
        </Link>

        <h1 className="mt-3 text-page-heading font-semibold text-foreground">
          Create Subject
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Add a new subject to the school subject catalog.
        </p>
      </div>

      <SubjectForm mode="create" />
    </div>
  );
}
