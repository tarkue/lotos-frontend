import { api } from "@/src/shared/api";
import { type QueryClient, queryOptions } from "@tanstack/react-query";

export { contentSchema, draftSchema } from "./snapshot";
export { requiresCourseDraft, useSettingsDraft } from "./settings";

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

export async function invalidateVersionHistory(
  cache: QueryClient,
  user: number,
  course: number,
) {
  const match = {
    queryKey: versionHistory(user, course).queryKey,
    exact: true,
  };
  // A first request with no data is otherwise reused, even after a publication.
  await cache.cancelQueries(match);
  await cache.invalidateQueries(match);
}

export function isVersionLesson(pathname: string | null, root: string) {
  return (
    !!pathname &&
    pathname.startsWith(root + "/") &&
    /^(?:p?[1-9]\d*)(?:\/p?[1-9]\d*)?$/.test(pathname.slice(root.length + 1))
  );
}

export { courseHref, courseVersion } from "./navigation";
export {
  sectionQuery,
  SectionContext,
  useSectionVersion,
  type SectionVersion,
} from "./section";
