import type { Page } from "@playwright/test";
export { test, expect } from "@playwright/test";

export const organization = {
  id: 1,
  name: "Школа Лотос",
  plan: "Default",
  features: { lecture_summaries: false, theme_versions: false },
};

export async function mockSession(
  page: Page,
  roleId: number,
  accessToken = "access_token-test",
) {
  const url = new URL(`http://127.0.0.1:${process.env.PORT || 3411}`);
  await page.context().addCookies(
    ["access_token", "refresh_token", "role"].map((name) => ({
      name,
      value:
        name === "access_token"
          ? accessToken
          : name === "role"
            ? String(roleId)
            : name + "-test",
      url: url.href,
    })),
  );
  await page.route("**/api/organization", (route) =>
    route.fulfill({ json: organization }),
  );
  await page.route("**/api/users/profile", (route) =>
    route.fulfill({
      json: {
        id: 1,
        role_id: roleId,
        first_name: "Анна",
        last_name: "Лотова",
        email: "anna@example.test",
        created_at: "2026-01-01T00:00:00Z",
      },
    }),
  );
}

export async function openCourseSections(page: Page) {
  const viewport = page.viewportSize();
  if (!viewport || viewport.width >= 985) return;
  const toggle = page.getByRole("button", { name: /^Разделы курса,/ });
  await toggle.waitFor({ state: "visible" });
  if ((await toggle.getAttribute("aria-expanded")) === "false")
    await toggle.click();
}
