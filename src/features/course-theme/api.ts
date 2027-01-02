import { api } from "@/src/shared/api";
import { z } from "zod";
import { paletteSchema, type Palette } from "./palette";

const themeResponse = z.object({
  course_id: z.number().int().positive(),
  schema_version: z.literal(1),
  palette: paletteSchema,
  logo_file_id: z.number().int().positive().nullable(),
  logo_url: z.string().nullable(),
  is_default: z.boolean(),
  updated_at: z.string().nullable(),
});
export type Theme = z.infer<typeof themeResponse>;

export function themeApi(id: number) {
  const root = `/courses/${id}`;
  const url = root + "/theme";
  const theme = themeResponse.extend({ course_id: z.literal(id) });
  const draft = z.object({
    course_id: z.literal(id),
    revision: z.number().int().positive(),
  });
  return {
    read: async () => theme.parse(await api.request({ url })),
    save: async (palette: Palette, logo_file_id: number | null) =>
      theme.parse(
        await api.request({
          url,
          method: "PUT",
          data: { schema_version: 1, palette, logo_file_id },
        }),
      ),
    reset: async () =>
      theme.parse(await api.request({ url, method: "DELETE" })),
    canRestore: async () =>
      (await api.getOrganization()).features.theme_versions,
    draft: async (create: boolean) =>
      draft.parse(
        await api.request({
          url: root + "/draft",
          method: create ? "POST" : "GET",
        }),
      ),
    restore: async (version: number, expected_revision: number) =>
      draft.extend({ revision: z.literal(expected_revision + 1) }).parse(
        await api.request({
          url: root + `/versions/${version}/restore-theme`,
          method: "POST",
          data: { expected_revision },
        }),
      ),
  };
}

export function logoUrl(theme: Theme) {
  if (!theme.logo_url) return null;
  try {
    const src = api.getFile(theme.logo_url);
    const version = encodeURIComponent(
      theme.updated_at ?? theme.logo_file_id ?? "",
    );
    return src + (src.includes("?") ? "&v=" : "?v=") + version;
  } catch {
    // A malformed logo URL should not prevent the course from rendering.
    return null;
  }
}
