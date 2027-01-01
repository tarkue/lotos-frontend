"use client";

import { useSearchParamSetter } from "@/src/shared/hooks/search-param-setter";
import Pagination from "@/src/shared/ui/pagination";
import { useSearchParams } from "next/navigation";

export const PAGINATION_SEARCH_PARAM = "p";

export const QueryPagination = ({
  total,
  alias = PAGINATION_SEARCH_PARAM,
}: {
  total: number;
  alias?: string;
}) => {
  const searchParams = useSearchParams();
  const setSearchParam = useSearchParamSetter();
  const searchParam = searchParams?.get(alias);
  const selected = searchParam ? Number.parseInt(searchParam) : undefined;

  const handle = (currentPage: number) => {
    setSearchParam(alias, currentPage.toString());
  };
  return <Pagination selected={selected} total={total} onSelect={handle} />;
};
