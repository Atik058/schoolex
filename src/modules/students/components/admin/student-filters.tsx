"use client";

import { useCallback, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import SearchInput from "@/src/components/shared/data-table/search-input";
import PageSizeSelect from "@/src/components/shared/data-table/page-size-select";

type DirectoryOptions = {
  academicYears: Array<{ id: string; name: string; isActive: boolean }>;
  classes: Array<{
    id: string;
    name: string;
    sections: Array<{ id: string; name: string }>;
  }>;
};

type StudentFiltersProps = {
  search: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
  sortBy: "name" | "admissionNo" | "admissionDate";
  sortOrder: "asc" | "desc";
  limit: number;
  options: DirectoryOptions;
};

export default function StudentFilters({
  search,
  academicYearId,
  classId,
  sectionId,
  sortBy,
  sortOrder,
  limit,
  options,
}: StudentFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const updateQuery = useCallback(
    (updates: Record<string, string>, remove: string[] = []) => {
      const params = new URLSearchParams(searchParams.toString());

      for (const key of remove) params.delete(key);
      if (
        !Object.prototype.hasOwnProperty.call(updates, "academicYearId") &&
        academicYearId
      ) {
        params.set("academicYearId", academicYearId);
      }
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value);
        else params.delete(key);
      }

      params.set("page", "1");
      startTransition(() => {
        router.replace(`${pathname}?${params.toString()}`);
      });
    },
    [academicYearId, pathname, router, searchParams],
  );

  const selectedClass = options.classes.find((item) => item.id === classId);
  const sections = selectedClass?.sections ?? [];

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput
          value={search}
          onSearch={(value) => updateQuery({ search: value })}
          placeholder="Search students or admission number..."
          disabled={isPending}
        />

        <select
          aria-label="Academic year"
          value={academicYearId}
          disabled={isPending}
          onChange={(event) =>
            updateQuery(
              { academicYearId: event.target.value },
              ["classId", "sectionId"],
            )
          }
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
        >
          <option value="">Select academic year</option>
          {options.academicYears.map((year) => (
            <option key={year.id} value={year.id}>
              {year.name}{year.isActive ? " (Active)" : ""}
            </option>
          ))}
        </select>

        <select
          aria-label="Class"
          value={classId}
          disabled={isPending || !academicYearId}
          onChange={(event) =>
            updateQuery(
              { classId: event.target.value },
              ["sectionId"],
            )
          }
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary disabled:opacity-50"
        >
          <option value="">All classes</option>
          {options.classes.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>

        <select
          aria-label="Section"
          value={sectionId}
          disabled={isPending || !academicYearId || !classId}
          onChange={(event) => updateQuery({ sectionId: event.target.value })}
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary disabled:opacity-50"
        >
          <option value="">All sections</option>
          {sections.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <select
          aria-label="Sort students"
          value={`${sortBy}:${sortOrder}`}
          disabled={isPending}
          onChange={(event) => {
            const [nextSortBy, nextSortOrder] = event.target.value.split(":");
            if (
              (nextSortBy === "name" ||
                nextSortBy === "admissionNo" ||
                nextSortBy === "admissionDate") &&
              (nextSortOrder === "asc" || nextSortOrder === "desc")
            ) {
              updateQuery({ sortBy: nextSortBy, sortOrder: nextSortOrder });
            }
          }}
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary"
        >
          <option value="name:asc">Name: A to Z</option>
          <option value="name:desc">Name: Z to A</option>
          <option value="admissionNo:asc">Admission No.: A to Z</option>
          <option value="admissionNo:desc">Admission No.: Z to A</option>
          <option value="admissionDate:asc">Admission Date: Oldest</option>
          <option value="admissionDate:desc">Admission Date: Newest</option>
        </select>
        <PageSizeSelect
          value={limit}
          onChange={(value) => updateQuery({ limit: String(value) })}
          disabled={isPending}
        />
      </div>
    </div>
  );
}
