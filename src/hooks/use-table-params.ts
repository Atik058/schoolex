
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

  const updateParam = useCallback(
    (key: string, value: string) => {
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

      const queryString = params.toString();
      const url = queryString
        ? `${pathname}?${queryString}`
        : pathname;

      startTransition(() => {
        router.push(url);
      });
    },
    [pathname, router, searchParams],
  );

  return {
    searchParams,
    updateParam,
    isPending,
  };
}
