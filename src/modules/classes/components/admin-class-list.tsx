
"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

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
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const { data: classes, pagination } = result;

  function updateQuery(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());

    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }

    // Reset pagination when filters change.
    if (key !== "page") {
      params.set("page", "1");
    }

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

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

        </div>
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-border bg-surface p-4">
        <p className="text-sm text-muted-foreground">Total classes</p>
        <p className="mt-1 text-2xl font-semibold text-foreground">
          {pagination.total}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          placeholder="Search classes..."
          defaultValue={searchParams.get("search") ?? ""}
          onChange={(event) => {
            updateQuery("search", event.target.value);
          }}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary sm:max-w-sm"
        />

        <select
          value={searchParams.get("sort") ?? "asc"}
          onChange={(event) => updateQuery("sort", event.target.value)}
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
        >
          <option value="asc">Grade: Low to High</option>
          <option value="desc">Grade: High to Low</option>
        </select>

        <select
          value={String(pagination.limit)}
          onChange={(event) => updateQuery("limit", event.target.value)}
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm outline-none focus:border-primary"
        >
          <option value="10">10 per page</option>
          <option value="20">20 per page</option>
          <option value="50">50 per page</option>
        </select>
      </div>

      {/* Class List */}
      <div className="space-y-4">
        {classes.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-10 text-center">
            <h2 className="font-medium text-foreground">
              No classes found
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Try changing your search or create a new class.
            </p>
          </div>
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
      {pagination.totalPages > 1 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
            {" · "}
            {pagination.total} classes
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || isPending}
              onClick={() =>
                updateQuery("page", String(pagination.page - 1))
              }
              className="rounded-lg border border-border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <button
              type="button"
              disabled={
                pagination.page >= pagination.totalPages || isPending
              }
              onClick={() =>
                updateQuery("page", String(pagination.page + 1))
              }
              className="rounded-lg border border-border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
