
"use client";

import { useCallback, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import SearchInput from "@/src/components/shared/data-table/search-input";
import PageSizeSelect from "@/src/components/shared/data-table/page-size-select";
import SortSelect from "@/src/components/shared/data-table/sort-select";

type SubjectFiltersProps = {
  search: string;
  sortBy: "name" | "code" | "createdAt";
  sortOrder: "asc" | "desc";
  limit: number;
};

export default function SubjectFilters({
  search,
  sortBy,
  sortOrder,
  limit,
}: SubjectFiltersProps) {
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

      const queryString = params.toString();

      startTransition(() => {
        router.replace(
          queryString ? `${pathname}?${queryString}` : pathname,
        );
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
        placeholder="Search subjects or codes..."
        disabled={isPending}
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <SortSelect
          value={sortBy}
          onChange={(value) => updateQuery({ sortBy: value })}
          disabled={isPending}
          options={[
            { label: "Name", value: "name" },
            { label: "Code", value: "code" },
            { label: "Created date", value: "createdAt" },
          ]}
        />

        <SortSelect
          value={sortOrder}
          onChange={(value) => updateQuery({ sortOrder: value })}
          disabled={isPending}
          options={[
            { label: "Ascending", value: "asc" },
            { label: "Descending", value: "desc" },
          ]}
        />

        <PageSizeSelect
          value={limit}
          onChange={(value) => updateQuery({ limit: value })}
          disabled={isPending}
        />
      </div>
    </div>
  );
}
