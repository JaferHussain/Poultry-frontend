import { useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "@/lib/navigation";

type FilterValues = Record<string, string | number | null | undefined>;

/** List filters and pagination kept in the URL query string. */
export function useUrlFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const updateUrl = useCallback(
    (values: FilterValues) => {
      const params = new URLSearchParams(window.location.search);
      Object.entries(values).forEach(([key, value]) => {
        if (value != null && value !== "") {
          params.set(key, value as string);
        } else {
          params.delete(key);
        }
      });
      const query = params.toString();
      const search = query ? `?${query}` : "";
      router.replace(`${pathname}${search}`, { scroll: false });
    },
    [pathname, router]
  );

  const setFilter = useCallback(
    (key: string, value: string) => {
      updateUrl({ [key]: value === "all" ? "" : value, page: "1" });
    },
    [updateUrl]
  );

  const setPage = useCallback(
    (page: number) => {
      updateUrl({ page: page.toString() });
    },
    [updateUrl]
  );

  const setPageSize = useCallback(
    (pageSize: number) => {
      updateUrl({ pageSize: pageSize.toString(), page: "1" });
    },
    [updateUrl]
  );

  const clearFilters = useCallback(() => {
    router.push(pathname);
  }, [pathname, router]);

  const getFilter = useCallback((key: string, fallback = "") => searchParams.get(key) || fallback, [searchParams]);

  return {
    setFilter,
    setPage,
    setPageSize,
    clearFilters,
    getFilter,
    getPage: useCallback(() => Number(searchParams.get("page")) || 1, [searchParams]),
    getPageSize: useCallback(() => Number(searchParams.get("pageSize")) || 50, [searchParams]),
    updateUrl
  };
}
