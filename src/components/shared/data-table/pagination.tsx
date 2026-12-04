
"use client";

import type { PaginationInfo } from "@/src/types/pagination";

type PaginationProps = {
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
  isPending?: boolean;
};

export default function Pagination({
  pagination,
  onPageChange,
  isPending = false,
}: PaginationProps) {
  const { page, totalPages, total } = pagination;

  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
        {" · "}
        {total} records
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1 || isPending}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>

        <button
          type="button"
          disabled={page >= totalPages || isPending}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
