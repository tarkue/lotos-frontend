"use client";

import { createContext, useContext } from "react";
import type { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import { contentSchema, draftSchema, snapshot } from "./snapshot";

export type SectionVersion = {
  course: number;
  version: string;
  content: z.infer<typeof contentSchema>;
  // A partial historical response is safe to display, never to PUT.
  draft?: z.infer<typeof snapshot>;
};

export function sectionQuery(user: number, course: number, version: string) {
  return queryOptions({
    queryKey: ["course-section", user, course, version],
    queryFn: async ({ signal }): Promise<SectionVersion> => {
      const root = "/courses/" + course;
      if (version === "draft") {
        const data = draftSchema(course).parse(
          await api.request({ url: root + "/draft", signal }),
        );
        return {
          course,
          version,
          draft: snapshot.safeParse(data).data,
          content: data.content,
        };
      }
      const content = contentSchema.parse(
        await api.request({ url: root + "/versions/" + version, signal }),
      );
      return { course, version, content };
    },
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export const SectionContext = createContext<SectionVersion | null>(null);

export function useSectionVersion(course: number | undefined) {
  const active = useContext(SectionContext);
  return active && active.course === course ? active : null;
}
