import { expect, test } from "./fixtures";
import type { BrowserContext } from "@playwright/test";

const origin = "http://127.0.0.1:" + (process.env.PORT || 3411);
const catalog = "/catalog/all";
const login = "/login?reason=session";

async function student(
  context: BrowserContext,
  access: string,
  refresh = false,
) {
  const values = {
    access_token: access,
    role: "1",
    ...(refresh && { refresh_token: "rotate-once" }),
  };
  await context.addCookies(
    Object.entries(values).map(([name, value]) => ({
      name,
      value,
      url: origin,
    })),
  );
}

for (const direct of [true, false]) {
  for (const session of [
    "student-pages",
    "expired",
    "catalog-401",
    "refresh",
  ]) {
    test(`Каталог ученика — ${direct ? "прямой вход" : "переход из 404"}, ${session}`, async ({
      page,
      context,
    }) => {
      const failures: string[] = [];
      let loginDocuments = 0;
      let leftLogin = false;
      let reachedLogin = false;
      page.on("pageerror", (e) => failures.push(e.message));
      page.on("response", (r) => {
        const path = new URL(r.url()).pathname;
        if (path === "/login" && r.request().isNavigationRequest())
          loginDocuments++;
        if (
          r.status() >= 500 &&
          [catalog, "/login", "/restore-session"].includes(path)
        )
          failures.push(path);
      });
      page.on("framenavigated", (f) => {
        if (f !== page.mainFrame()) return;
        // Next may replaceState the same URL during hydration.
        if (new URL(f.url()).pathname === "/login") reachedLogin = true;
        else if (reachedLogin) leftLogin = true;
      });
      let rotations = 0;
      await page.route("**/api/auth/refresh", (route) => {
        rotations++;
        return route.fulfill({
          json: { access_token: "new-access", refresh_token: "rotated" },
        });
      });
      if (!direct) {
        await student(context, "student-pages");
        await page.goto("/no-such-page");
        await expect(
          page.getByRole("banner").getByLabel("Мой профиль"),
        ).toBeVisible();
      }
      const rotate = session === "refresh";
      await student(context, rotate ? "expired" : session, rotate);
      if (direct) await page.goto(catalog);
      else
        await page
          .getByRole("banner")
          .getByRole("link", { name: "Лотос" })
          .click();
      if (session === "expired" || session === "catalog-401") {
        await expect(page).toHaveURL(origin + login);
        await expect(
          page.getByText(/Не удалось подтвердить сессию/),
        ).toBeVisible();
        await expect(page.getByLabel("Почта")).toBeEditable();
        await expect(page.getByText("В каталоге пока нет курсов.")).toHaveCount(
          0,
        );
        expect(reachedLogin).toBe(true);
        expect(leftLogin).toBe(false);
        expect(loginDocuments).toBeLessThanOrEqual(1);
      } else {
        await expect(
          page.getByRole("heading", { name: "Каталог курсов" }),
        ).toBeVisible();
        await expect(page).toHaveURL(origin + catalog);
        await expect(page.getByRole("searchbox")).toBeVisible();
        expect(reachedLogin).toBe(false);
        if (rotate)
          expect(
            (await context.cookies()).find((c) => c.name === "refresh_token")
              ?.value,
          ).toBe("rotated");
      }
      expect(rotations).toBe(rotate ? 1 : 0);
      expect(failures).toEqual([]);
    });
  }
}

test("401 без refresh направляет на вход до запуска клиента", async ({
  context,
}) => {
  await student(context, "expired");
  const response = await context.request.get(catalog + "?q=private", {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(307);
  expect(new URL(response.headers().location, origin).href).toBe(
    origin + login,
  );
});

test("При отказе и сбое каталога не показываем пустой список или форму входа", async ({
  page,
  context,
}) => {
  await student(context, "catalog-403", true);
  await page.goto(catalog);
  await expect(
    page.getByRole("alert").filter({ hasText: "нет доступа к каталогу" }),
  ).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  for (const failure of ["503", "disconnect"]) {
    await student(context, "catalog-" + failure, true);
    const response = await context.request.get(catalog, { maxRedirects: 0 });
    expect(response.status()).toBe(500);
    expect(await response.text()).not.toContain("В каталоге пока нет курсов.");
  }
});
