
import {
  getAdminAdmissionsService,
  getAdminAdmissionSummaryService,
} from "@/src/modules/admission/services/admin-admission.service";

import { getAdminClasses } from "@/src/modules/classes/services/admin-class.service";


import Pagination from "@/src/components/shared/data-table/pagination";
import EmptyState from "@/src/components/shared/feedback/empty-state";

import type { AdmissionQueryInput } from "@/src/modules/admission/schemas/admission-query.schema";
import AdmissionFilters from "./admission-filters";
import AdmissionTable from "./admission-table";

type AdminAdmissionListProps = {
  result: Awaited<ReturnType<typeof getAdminAdmissionsService>>;
  summary: Awaited<ReturnType<typeof getAdminAdmissionSummaryService>>;
  query: AdmissionQueryInput;
};

export default async function AdminAdmissionList({
  result,
  summary,
  query,
}: AdminAdmissionListProps) {
  // Fetch classes for the admission filters.
  const classResult = await getAdminClasses({
    page: 1,
    limit: 100,
  });

  const classes = classResult.data.map((item) => ({
    id: item.id,
    name: item.name,
  }));

  const { data: applications, pagination } = result;

  const summaryCards = [
    {
      label: "Total Applications",
      value: summary.totalApplications,
    },
    {
      label: "Pending Review",
      value: summary.pendingReview,
    },
    {
      label: "Awaiting Payment",
      value: summary.approvedAwaitingPayment,
    },
    {
      label: "Payment Completed",
      value: summary.paymentCompleted,
    },
    {
      label: "Rejected",
      value: summary.rejected,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div>
        <h1 className="text-page-heading font-semibold text-foreground">
          Admission Applications
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          Review and manage student admission applications.
        </p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-border bg-surface p-5 shadow-sm"
          >
            <p className="text-sm text-muted-foreground">
              {card.label}
            </p>

            <p className="mt-2 text-2xl font-semibold text-foreground">
              {card.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <AdmissionFilters
        search={query.search ?? ""}
        status={query.status ?? ""}
        classId={query.classId ?? ""}
        sortBy={query.sortBy}
        sortOrder={query.sortOrder}
        limit={query.limit}
        classes={classes}
      />

      {/* Table */}
      {applications.length > 0 ? (
        <>
          <AdmissionTable applications={applications} />

          <Pagination pagination={pagination} />
        </>
      ) : (
        <EmptyState
          title="No admission applications found"
          description="Applications will appear here when applicants submit their admission forms."
        />
      )}
    </div>
  );
}
