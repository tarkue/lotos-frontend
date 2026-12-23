"use client";
import { useSearchParamSetter } from "@/src/shared/hooks/search-param-setter";
import { Icon } from "@/src/shared/ui/icon";
import { Input } from "@/src/shared/ui/input";
import { useSearchParams } from "next/navigation";
import { startTransition, useOptimistic } from "react";

export const QuerySearch = ({ alias = "q" }: { alias?: string }) => {
  const searchParams = useSearchParams();
  const setSearchParam = useSearchParamSetter();
  const [searchValue, setSearchValue] = useOptimistic(
    searchParams?.get(alias) ?? "",
  );
  const handle = (value: string) => {
    startTransition(() => {
      setSearchValue(value);
      setSearchParam(alias, value);
    });
  };

  return (
    <div className="flex w-full max-w-[280px]">
      <Input
        leftIcon={<Icon glyph="search" color="light-gray" size="20" />}
        type="search"
        placeholder="Найти"
        value={searchValue}
        onChange={(e) => handle(e.currentTarget.value)}
      />
    </div>
  );
};
