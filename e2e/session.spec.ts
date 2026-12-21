import { test, expect, mockSession } from "./fixtures";

for (const status of [401, 403]) {
  test(`профиль ${status} — ротация только при 401`, async ({ page }) => {
    await mockSession(page, 2);
    let rotations = 0;
    await page.route("**/api/auth/refresh", route => {
      rotations++;
      return route.fulfill({ json: { access_token: "new-access", refresh_token: "new-refresh" } });
    });
    await page.route("**/api/users/profile", route =>
      route.request().headers().authorization === "Bearer new-access"
        ? route.fallback()
        : route.fulfill({ status, json: {} }));
    await page.goto("/login");
    await expect(page.getByRole("banner").getByRole("link", {
      name: status === 401 ? "Мой профиль" : /Вход|Войти/,
    })).toBeVisible();
    expect(rotations).toBe(status === 401 ? 1 : 0);
    expect((await page.context().cookies()).find(c => c.name === "refresh_token")?.value)
      .toBe(status === 401 ? "new-refresh" : "refresh_token-test");
  });
}
