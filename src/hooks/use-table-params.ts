
"use client";

import { useCallback, useTransition } from "react";
import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";

export function useTableParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [isPending, startTransition] = useTransition();

  const updateParams = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());

      Object.entries(updates).forEach(([key, value]) => {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      });

      // Reset pagination if any filter or sorting parameter changes.
      if (Object.keys(updates).some((key) => key !== "page")) {
        params.set("page", "1");
      }

      const queryString = params.toString();
      const url = queryString ? `${pathname}?${queryString}` : pathname;

      startTransition(() => {
        router.push(url);
      });
    },
    [pathname, router, searchParams],
  );

  const updateParam = useCallback(
    (key: string, value: string) => {
      updateParams({ [key]: value });
    },
    [updateParams],
  );

  return {
    searchParams,
    updateParam,
    updateParams,
    isPending,
  };
}
