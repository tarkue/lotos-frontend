import { api } from "@/src/shared/api";
import type { Palette } from "./palette";

export type Theme = {
  palette: Palette;
  logo_file_id: number | null;
  logo_url: string | null;
  is_default: boolean;
  updated_at: string | null;
};

type Version = { id: number; number: number; message: string };

export function themeApi(id: number) {
  const root = `/courses/${id}`;
  const url = root + "/theme";
  return {
    read: () => api.request<Theme>({ url }),
    save: (palette: Palette, logo_file_id: number | null) =>
      api.request<Theme>({
        url,
        method: "PUT",
        data: { schema_version: 1, palette, logo_file_id },
      }),
    reset: () => api.request<Theme>({ url, method: "DELETE" }),
    history: async () => {
      if (!(await api.getOrganization()).features.theme_versions) return null;
      return api.request<Version[]>({ url: root + "/versions" });
    },
    draft: (create: boolean) =>
      api.request<{ revision: number }>({
        url: root + "/draft",
        method: create ? "POST" : "GET",
      }),
    restore: (version: number, expected_revision: number) =>
      api.request<{ revision: number }>({
        url: root + `/versions/${version}/restore-theme`,
        method: "POST",
        data: { expected_revision },
      }),
  };
}

export function logoUrl(theme: Theme) {
  return theme.logo_url
    ? api.getFile(theme.logo_url) +
        "?v=" +
        encodeURIComponent(theme.updated_at ?? theme.logo_file_id ?? "")
    : null;
}
