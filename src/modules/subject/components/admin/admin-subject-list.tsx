
import Link from "next/link";



import Pagination from "@/src/components/shared/data-table/pagination";
import EmptyState from "@/src/components/shared/feedback/empty-state";
import { getAdminSubjects, getAdminSubjectSummary } from "../../services/subject.service";
import type { SubjectQueryInput } from "../../schemas/subject.schema";
import SubjectSummary from "./subject-summary";
import SubjectFilters from "./subject-filters";
import SubjectTable from "./subject-table";



type AdminSubjectListProps = {
  result: Awaited<ReturnType<typeof getAdminSubjects>>;
  summary: Awaited<ReturnType<typeof getAdminSubjectSummary>>;
  query: SubjectQueryInput;
};

export default function AdminSubjectList({
  result,
  summary,
  query,
}: AdminSubjectListProps) {
  const { data: subjects, pagination } = result;

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-page-heading font-semibold text-foreground">
            Subjects
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Manage the school&apos;s subject records and subject codes.
          </p>
        </div>

        <Link
          href="/management/subjects/create"
          className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          + Create Subject
        </Link>
      </div>

      {/* Summary */}
      <SubjectSummary totalSubjects={summary.totalSubjects} />

      {/* Filters */}
      <SubjectFilters
        search={query.search ?? ""}
        sortBy={query.sortBy}
        sortOrder={query.sortOrder}
        limit={query.limit}
      />

      {/* Table */}
      {subjects.length > 0 ? (
        <>
          <SubjectTable subjects={subjects} />

          <Pagination pagination={pagination} />
        </>
      ) : (
        <EmptyState
          title="No subjects found"
          description="Create your first subject to start building the school&apos;s subject catalogue."
        />
      )}
    </div>
  );
}
