
"use client";

import { useCallback, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import Pagination from "@/src/components/shared/data-table/pagination";
import type { PaginationInfo } from "@/src/types/pagination";

type SectionPaginationProps = {
  pagination: PaginationInfo;
};

export default function SectionPagination({
  pagination,
}: SectionPaginationProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [isPending, startTransition] = useTransition();

  const handlePageChange = useCallback(
    (page: number) => {
      const params = new URLSearchParams(searchParams.toString());

      params.set("page", String(page));

      startTransition(() => {
        router.push(`${pathname}?${params.toString()}`);
      });
    },
    [pathname, router, searchParams],
  );

  return (
    <Pagination
      pagination={pagination}
      onPageChange={handlePageChange}
      isPending={isPending}
    />
  );
}