import { api } from "@/src/shared/api";
import { queryOptions } from "@tanstack/react-query";

export type Version = {
  id: number;
  number: number;
  message: string;
  created_at: string;
  restored_from: number | null;
};

export function versionHistory(user: number, course: number) {
  return queryOptions({
    queryKey: ["course-versions", user, course],
    queryFn: () =>
      api.request<Version[]>({ url: "/courses/" + course + "/versions" }),
    staleTime: 30000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
}
