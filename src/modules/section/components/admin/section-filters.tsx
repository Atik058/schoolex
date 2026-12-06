
"use client";

import { useCallback, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import SearchInput from "@/src/components/shared/data-table/search-input";
import PageSizeSelect from "@/src/components/shared/data-table/page-size-select";
import SortSelect from "@/src/components/shared/data-table/sort-select";

type ClassOption = {
  id: string;
  name: string;
};

type SectionFiltersProps = {
  search: string;
  classId: string;
  sortOrder: "asc" | "desc";
  limit: number;
  classes: ClassOption[];
};

export default function SectionFilters({
  search,
  classId,
  sortOrder,
  limit,
  classes,
}: SectionFiltersProps) {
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
        placeholder="Search sections or classes..."
        disabled={isPending}
      />

      <div className="flex flex-col gap-3 sm:flex-row">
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

        <SortSelect
          value={sortOrder}
          onChange={(value) => updateQuery({ sortOrder: value })}
          disabled={isPending}
          options={[
            { label: "Name: A to Z", value: "asc" },
            { label: "Name: Z to A", value: "desc" },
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