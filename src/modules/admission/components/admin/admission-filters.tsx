
"use client";

import { useCallback, useTransition } from "react";
import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";

import SearchInput from "@/src/components/shared/data-table/search-input";
import PageSizeSelect from "@/src/components/shared/data-table/page-size-select";
import SortSelect from "@/src/components/shared/data-table/sort-select";

type ClassOption = {
  id: string;
  name: string;
};

type AdmissionFiltersProps = {
  search: string;
  status: string;
  classId: string;
  sortBy: "submittedAt" | "studentFirstName";
  sortOrder: "asc" | "desc";
  limit: number;
  classes: ClassOption[];
};

export default function AdmissionFilters({
  search,
  status,
  classId,
  sortBy,
  sortOrder,
  limit,
  classes,
}: AdmissionFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [isPending, startTransition] = useTransition();

  const updateQuery = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());

      Object.entries(updates).forEach(([key, value]) => {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      });

      params.set("page", "1");

      startTransition(() => {
        router.replace(`${pathname}?${params.toString()}`);
      });
    },
    [pathname, router, searchParams],
  );

  const handleSearch = useCallback(
    (value: string) => {
      updateQuery({ search: value });
    },
    [updateQuery],
  );

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
      <SearchInput
        value={search}
        onSearch={handleSearch}
        placeholder="Search applications..."
        disabled={isPending}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        {/* Status filter */}
        <select
          value={status}
          disabled={isPending}
          onChange={(event) =>
            updateQuery({ status: event.target.value })
          }
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
        >
          <option value="">All statuses</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="APPROVED_AWAITING_PAYMENT">
            Awaiting Payment
          </option>
          <option value="PAYMENT_COMPLETED">
            Payment Completed
          </option>
          <option value="REJECTED">Rejected</option>
        </select>

        {/* Class filter */}
        <select
          value={classId}
          disabled={isPending}
          onChange={(event) =>
            updateQuery({ classId: event.target.value })
          }
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
        >
          <option value="">All classes</option>

          {classes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>

        {/* Sort field */}
        <SortSelect
          value={sortBy}
          onChange={(value) => updateQuery({ sortBy: value })}
          disabled={isPending}
          options={[
            {
              label: "Submission Date",
              value: "submittedAt",
            },
            {
              label: "Student Name",
              value: "studentFirstName",
            },
          ]}
        />

        {/* Sort order */}
        <SortSelect
          value={sortOrder}
          onChange={(value) => updateQuery({ sortOrder: value })}
          disabled={isPending}
          options={[
            { label: "Descending", value: "desc" },
            { label: "Ascending", value: "asc" },
          ]}
        />

        {/* Page size */}
        <PageSizeSelect
          value={limit}
          onChange={(value) => updateQuery({ limit: value })}
          disabled={isPending}
        />
      </div>
    </div>
  );
}
