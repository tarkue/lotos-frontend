"use client";

import { api, getApiErrorMessage } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Typography } from "@/src/shared/ui/typography";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { ReactNode, useEffect, useRef } from "react";

export function OrganizationStatus({
  name,
  error,
  retry,
}: {
  name?: string;
  error?: string;
  retry: () => void;
}) {
  if (error)
    return (
      <>
        <p role="alert" className="rounded-lg bg-status-error p-3 text-red">
          {error}
        </p>
        <Button type="button" onClick={retry}>
          Повторить
        </Button>
      </>
    );
  return (
    <Typography.Body role="status" className="text-center text-dark-gray">
      {name || "Определяем организацию…"}
    </Typography.Body>
  );
}

export function OrganizationGate({ children }: { children: ReactNode }) {
  const container = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["organization"],
    queryFn: () => api.getOrganization(),
    retry: false,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!restoreFocus.current || isFetching) return;
    restoreFocus.current = false;
    container.current?.querySelector<HTMLElement>("#email, button")?.focus();
  }, [isFetching, data, error]);

  const unknown =
    axios.isAxiosError(error) &&
    [400, 404].includes(error.response?.status ?? 0);
  const message = unknown
    ? "Организация не найдена. Проверьте адрес сайта."
    : error
      ? getApiErrorMessage(error)
      : undefined;

  return (
    <div
      ref={container}
      className="flex min-w-0 flex-col gap-5 [overflow-wrap:anywhere]"
    >
      <OrganizationStatus
        name={data?.name}
        error={isFetching ? undefined : message}
        retry={() => {
          restoreFocus.current = true;
          void refetch();
        }}
      />
      {data && !error && children}
    </div>
  );
}
