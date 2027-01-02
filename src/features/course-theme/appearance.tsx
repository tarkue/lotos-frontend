"use client";

import { useLayoutEffect, useMemo } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import { useFileUrl } from "@/src/shared/ui/private-file";
import { themeApi, logoUrl } from "./api";
import { paletteSchema, type Palette } from "./palette";
import { CourseThemeScope } from "./scope";

export const themeKey = (id: number, userId: number | null) =>
  ["course-theme", id, userId] as const;

export function useTheme(
  id: number,
  userId: number | null,
  retryOnMount = true,
) {
  return useQuery({
    queryKey: themeKey(id, userId),
    queryFn: ({ signal }) => themeApi(id).read(signal),
    retry: false,
    retryOnMount,
    networkMode: "always",
    // Keep the confirmed theme across route remounts, including browser history.
    gcTime: 60_000,
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export const savedTheme = z.object({
  schema_version: z.literal(1).optional(),
  is_default: z.literal(false).optional(),
  palette: paletteSchema,
  logo_file_id: z.number().int().positive().nullish(),
});

type SnapshotProps = {
  course: number;
  version: string;
  theme?: unknown;
  pending?: boolean;
  editor?: boolean;
};

// Only bridge the saved colors across the handoff between a section and a
// lesson. Never reuse private files, editor previews or a snapshot's content.
export function SnapshotColors({
  course,
  version,
  theme,
  pending,
  editor,
}: SnapshotProps) {
  const { user, role } = useAuth();
  const cache = useQueryClient();
  const key = useMemo(
    () => ["snapshot-palette", user?.id, role, course, version] as const,
    [user?.id, role, course, version],
  );
  const { data: previous } = useQuery<Palette | null>({
    queryKey: key,
    queryFn: skipToken,
    gcTime: 1000,
  });
  const saved = useMemo(() => savedTheme.safeParse(theme).data, [theme]);
  const palette = pending ? previous : saved?.palette;
  const logo = useFileUrl(
    editor ? undefined : (saved?.logo_file_id ?? undefined),
  );
  useLayoutEffect(() => {
    if (!pending && user) cache.setQueryData(key, saved?.palette ?? null);
  }, [cache, pending, user, key, saved]);
  return !editor && palette ? (
    <CourseThemeScope palette={palette} logo={logo} />
  ) : null;
}

type PublishedProps = {
  id: number;
  children: React.ReactNode;
  editor?: boolean;
};
export function PublishedCourse(props: PublishedProps) {
  const { user, isLoading, role } = useAuth();
  if (isLoading) return <CourseLoading />;
  if (
    props.editor &&
    (!user || (role !== RoleType.TEACHER && role !== RoleType.ADMIN))
  )
    return props.children;
  return (
    <PublishedContent
      key={[props.id, user?.id, role].join(":")}
      {...props}
      userId={user?.id ?? null}
    />
  );
}

function CourseLoading() {
  return (
    <p role="status" className="w-full py-9 text-center text-dark-gray">
      Загружаем курс…
    </p>
  );
}

function PublishedContent({
  id,
  userId,
  children,
  editor,
}: PublishedProps & { userId: number | null }) {
  const { data, isPending, isError } = useTheme(id, userId);
  if (isPending) return <CourseLoading />;
  return (
    <>
      {!editor && data && !isError && !data.is_default && (
        <CourseThemeScope palette={data.palette} logo={logoUrl(data)} />
      )}
      {children}
    </>
  );
}
