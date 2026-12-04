
"use client";

import Link from "next/link";

import { useTableParams } from "@/src/hooks/use-table-params";

import SearchInput from "@/src/components/shared/data-table/search-input";
import Pagination from "@/src/components/shared/data-table/pagination";
import PageSizeSelect from "@/src/components/shared/data-table/page-size-select";
import SortSelect from "@/src/components/shared/data-table/sort-select";
import EmptyState from "@/src/components/shared/feedback/empty-state";

type Section = {
  id: string;
  name: string;
  capacity: number | null;
};

type ClassItem = {
  id: string;
  name: string;
  sortOrder: number;
  sections: Section[];
};

type AdminClassListProps = {
  result: {
    data: ClassItem[];
    pagination: {
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    };
  };
};

export default function AdminClassList({
  result,
}: AdminClassListProps) {
  const { searchParams, updateParam, isPending } = useTableParams();

  const { data: classes, pagination } = result;

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Classes
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage classes and their sections.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/management/classes/create"
            className="rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:bg-surface-secondary"
          >
            Create Class
          </Link>

          <Link
            href="/management/sections/create"
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:opacity-90"
          >
            Create Section
          </Link>
        </div>
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-border bg-surface p-4">
        <p className="text-sm text-muted-foreground">Total classes</p>
        <p className="mt-1 text-2xl font-semibold text-foreground">
          {pagination.total}
        </p>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">

        <SearchInput
          value={searchParams.get("search") ?? ""}
          onSearch={(value) => updateParam("search", value)}
          placeholder="Search classes..."
        />

        <SortSelect
          value={searchParams.get("sort") ?? "asc"}
          onChange={(value) => updateParam("sort", value)}
          disabled={isPending}
          options={[
            { label: "Grade: Low to High", value: "asc" },
            { label: "Grade: High to Low", value: "desc" },
          ]}
        />

        <PageSizeSelect
          value={pagination.limit}
          onChange={(value) => updateParam("limit", value)}
          disabled={isPending}
        />

      </div>

      {/* Class List */}
      <div className="space-y-4">

        {classes.length === 0 ? (
          <EmptyState
            title="No classes found"
            description="Try changing your search or create a new class."
          />
        ) : (
          classes.map((classItem) => (
            <div
              key={classItem.id}
              className="overflow-hidden rounded-xl border border-border bg-surface"
            >

              {/* Class Header */}
              <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-semibold text-foreground">
                    {classItem.name}
                  </h2>

                  <p className="mt-1 text-sm text-muted-foreground">
                    {classItem.sections.length}{" "}
                    {classItem.sections.length === 1
                      ? "section"
                      : "sections"}
                  </p>
                </div>

                <Link
                  href={`/management/classes/${classItem.id}`}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  View details
                </Link>
              </div>

              {/* Sections */}
              <div className="p-4">
                {classItem.sections.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No sections have been created for this class.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {classItem.sections.map((section) => (
                      <div
                        key={section.id}
                        className="min-w-36 rounded-lg border border-border bg-surface-secondary p-3"
                      >
                        <p className="font-medium text-foreground">
                          Section {section.name}
                        </p>

                        <p className="mt-1 text-xs text-muted-foreground">
                          Capacity: {section.capacity ?? "Not specified"}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          ))
        )}

      </div>

      {/* Pagination */}
      <Pagination
        pagination={pagination}
        onPageChange={(page) => updateParam("page", String(page))}
        isPending={isPending}
      />

    </div>
  );
}
