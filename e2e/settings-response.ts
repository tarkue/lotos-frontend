import type { Route } from "@playwright/test";

// Browser-side readback after a PUT. The SSR fixture keeps its own course.
export function settingsResponse(title: string) {
  return (route: Route) =>
    route.fulfill({
      json: {
        id: 919,
        title,
        description: "Работа с формой и цветом",
        img_url: null,
        created_at: "2026-01-01T00:00:00Z",
        modules: [],
      },
    });
}
