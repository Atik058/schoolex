
"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import type { PaginationInfo } from "@/src/types/pagination";

type PaginationProps = {
  pagination: PaginationInfo;
};

export default function Pagination({ pagination }: PaginationProps) {
  const { page, totalPages, total } = pagination;

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [isPending, startTransition] = useTransition();

  if (totalPages <= 1) return null;

  const changePage = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || isPending) return;

    const params = new URLSearchParams(searchParams.toString());

    params.set("page", String(newPage));

    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  };

  // Show a maximum of 5 page numbers.
  const getVisiblePages = () => {
    const maxVisible = 5;

    let start = Math.max(1, page - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);

    start = Math.max(1, end - maxVisible + 1);

    return Array.from(
      { length: end - start + 1 },
      (_, index) => start + index,
    );
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
        {" · "}
        {total} records
      </p>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1 || isPending}
          onClick={() => changePage(page - 1)}
          className="rounded-lg border border-border px-3 py-2 text-sm text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
        >
          Previous
        </button>

        {getVisiblePages().map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            disabled={isPending}
            onClick={() => changePage(pageNumber)}
            aria-current={pageNumber === page ? "page" : undefined}
            className={`h-9 min-w-9 rounded-lg px-2 text-sm transition ${
              pageNumber === page
                ? "bg-primary text-white"
                : "text-foreground hover:bg-muted"
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {pageNumber}
          </button>
        ))}

        <button
          type="button"
          disabled={page >= totalPages || isPending}
          onClick={() => changePage(page + 1)}
          className="rounded-lg border border-border px-3 py-2 text-sm text-foreground transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
