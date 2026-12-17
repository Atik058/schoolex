import Link from "next/link";

import {
  getAdminSections,
  getAdminSectionSummary,
} from "@/src/modules/section/services/section.service";

import { getAdminClasses } from "@/src/modules/classes/services/admin-class.service";

import SectionSummary from "@/src/modules/section/components/admin/section-summary";
import SectionFilters from "@/src/modules/section/components/admin/section-filters";
import SectionTable from "@/src/modules/section/components/admin/section-table";

import Pagination from "@/src/components/shared/data-table/pagination";
import EmptyState from "@/src/components/shared/feedback/empty-state";

import type { SectionQueryInput } from "@/src/modules/section/schemas/section.schema";

type AdminSectionListProps = {
  result: Awaited<ReturnType<typeof getAdminSections>>;
  summary: Awaited<ReturnType<typeof getAdminSectionSummary>>;
  query: SectionQueryInput;
};

export default async function AdminSectionList({
  result,
  summary,
  query,
}: AdminSectionListProps) {
  // Fetch classes for the admin section filters.
  const classResult = await getAdminClasses({
    page: 1,
    limit: 100,
  });

  const classes = classResult.data.map((item) => ({
    id: item.id,
    name: item.name,
  }));

  const { data: sections, pagination } = result;

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-page-heading font-semibold text-foreground">
            Sections
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Manage class sections and student capacity.
          </p>
        </div>

        <Link
          href="/management/section/create"
          className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          + Create Section
        </Link>
      </div>

      {/* Summary */}
      <SectionSummary
        totalSections={summary.totalSections}
        totalStudents={summary.totalEnrolledStudents}
      />

      {/* Filters */}
      <SectionFilters
        search={query.search ?? ""}
        classId={query.classId ?? ""}
        sortOrder={query.sortOrder}
        limit={query.limit}
        classes={classes}
      />

      {/* Table */}
      {sections.length > 0 ? (
        <>
          <SectionTable sections={sections} />

          <Pagination pagination={pagination} />
        </>
      ) : (
        <EmptyState
          title="No sections found"
          description="Create your first section to start organizing students."
        />
      )}
    </div>
  );
}
