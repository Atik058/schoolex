import Link from "next/link";
import { Users } from "lucide-react";

import { UserRole } from "@/generated/prisma/client";
import { requireRole } from "@/src/modules/auth/services/authorization.service";
import { PageContentBoundary } from "@/src/components/layouts/page-loading-fallback";

export default function GuardianDashboardPage() {
  return (
    <PageContentBoundary variant="dashboard">
      <GuardianDashboardContent />
    </PageContentBoundary>
  );
}

async function GuardianDashboardContent() {
  await requireRole([UserRole.GUARDIAN]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Guardian Dashboard
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          View information for your associated students.
        </p>
      </div>

      <Link
        href="/dashboard/guardian/children"
        className="flex items-center gap-4 rounded-card border border-border bg-surface p-5 shadow-sm transition hover:border-primary/40"
      >
        <div className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Users size={22} />
        </div>
        <div>
          <p className="font-semibold text-foreground">My Children</p>
          <p className="mt-1 text-sm text-muted-foreground">
            View student profiles and enrollment information
          </p>
        </div>
      </Link>
    </div>
  );
}