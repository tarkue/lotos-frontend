import { test, expect, mockSession } from "./fixtures";

const item = {
  id: 9,
  course_id: 1,
  course_title: "Алгебра",
  entity_id: 2,
  kind: "grade",
  message: "Выставлена оценка",
  created_at: "2026-12-01T12:00:00Z",
  read_at: null,
  due_at: null,
};

test("Счётчик, курсор, прочтение и фильтр", async ({ page }) => {
  await mockSession(page, 1);
  let unread = 2;
  await page.route("**/api/notifications**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/unread-count"))
      return route.fulfill({ json: { unread } });
    if (route.request().method() === "POST") {
      expect(url.pathname).toBe(
        unread === 2
          ? "/api/notifications/9/read"
          : "/api/notifications/read-all",
      );
      unread--;
      return route.fulfill({ status: 204 });
    }
    const more = url.searchParams.get("before_id") === "9";
    const only = url.searchParams.get("only_unread") === "true";
    return route.fulfill({
      json: {
        items:
          only && !unread
            ? []
            : more
              ? [
                  {
                    ...item,
                    id: 8,
                    course_title: "Физика",
                    read_at: unread ? null : item.created_at,
                  },
                ]
              : [{ ...item, read_at: unread === 2 ? null : item.created_at }],
        unread,
        next_before_id: more || (only && !unread) ? null : 9,
      },
    });
  });
  await page.goto("/notifications");
  await expect(
    page.getByRole("link", { name: /Уведомления.*2/ }),
  ).toBeVisible();
  await page.getByText("Показать ещё").click();
  await expect(page.getByText("Физика")).toBeVisible();
  await expect(page.locator("#notice-8")).toBeFocused();
  await page.getByRole("button", { name: /Прочитать.*Алгебра/ }).click();
  await expect(
    page.getByRole("link", { name: /Уведомления.*1/ }),
  ).toBeVisible();
  await page.getByText("Прочитать все").click();
  await expect.poll(() => unread).toBe(0);
  await expect(
    page.getByRole("checkbox", { name: "Только непрочитанные" }),
  ).toBeFocused();
  await expect(page.getByText("Физика")).toBeVisible();
  await expect(page.getByText("Новое")).toHaveCount(0);
  await page.getByText("Только непрочитанные").click();
  await expect(page.getByText("Непрочитанных нет")).toBeVisible();
});

test("Настройки сохраняют оба канала и позволяют повторить запрос", async ({
  page,
}) => {
  await mockSession(page, 2);
  let attempts = 0;
  let release!: () => void;
  const refresh = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/notifications**", async (route) => {
    if (route.request().method() === "PUT") {
      expect(new URL(route.request().url()).pathname).toBe(
        "/api/notifications/settings/grade",
      );
      expect(route.request().postDataJSON()).toEqual({
        in_app: attempts === 0,
        email: true,
      });
      return ++attempts === 1
        ? route.fulfill({ status: 500, json: { detail: "Ошибка сохранения" } })
        : route.fulfill({ json: { in_app: false, email: true } });
    }
    const settings = route.request().url().endsWith("/settings");
    if (settings && attempts) await refresh;
    return route.fulfill({
      json: settings
        ? { grade: { in_app: attempts === 0, email: false } }
        : { items: [], unread: 0, next_before_id: null },
    });
  });
  await page.goto("/notifications");
  await page.getByRole("button", { name: "Настройки" }).click();
  const mail = page.getByText("Почта", { exact: true });
  const area = await mail.boundingBox();
  expect(area?.height).toBeGreaterThanOrEqual(44);
  await mail.click({ position: { x: area!.width - 3, y: 3 } });
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Входящие" }).click();
  await page.getByRole("button", { name: "Настройки" }).click();
  await expect(page.getByRole("button", { name: "Повторить" })).toBeDisabled();
  await expect(page.getByRole("checkbox", { name: "Почта" })).toBeDisabled();
  release();
  await expect(
    page.getByRole("checkbox", { name: "В Лотосе" }),
  ).not.toBeChecked();
  await page.getByRole("button", { name: "Повторить" }).press("Enter");
  await expect(page.getByRole("checkbox", { name: "Почта" })).toBeChecked();
  await expect(page.getByText("Сохранено")).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Почта" })).toBeFocused();
});

test("Гость не запрашивает личные данные", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/notifications")) requests.push(r.url());
  });
  await page.goto("/notifications");
  await expect(
    page.getByRole("main").getByRole("link", { name: "Войти" }),
  ).toBeVisible();
  expect(requests).toEqual([]);
});

test("Отказ сервера не маскируется пустым списком", async ({ page }) => {
  await mockSession(page, 3);
  await page.route("**/api/notifications**", (route) =>
    route.fulfill({ status: 403, json: { detail: "Нет доступа" } }),
  );
  await page.goto("/notifications");
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await expect(page.getByText("Прочитать все")).toHaveCount(0);
});

for (const mode of ["broadcast", "read-all", "settings"] as const) {
  test(
    "Смена аккаунта в другой вкладке • " + mode,
    async ({ page, context }) => {
      if (mode !== "broadcast")
        await context.addInitScript(() =>
          Object.defineProperty(window, "BroadcastChannel", {
            value: undefined,
          }),
        );
      const writes: string[] = [];
      const other = await context.newPage();
      await other.goto("/login");
      await other.route("**/api/auth/login", (route) =>
        route.fulfill({
          json: {
            access_token: "signed-in",
            refresh_token: "other-refresh",
            token_type: "bearer",
          },
        }),
      );
      await other.route("**/api/users/profile", (route) =>
        route.fulfill({
          json: { id: 2, role_id: 1, first_name: "Иван", last_name: "Тестов" },
        }),
      );
      await mockSession(page, 1);
      await page.route("**/api/users/profile", (route) =>
        route.request().headers().authorization === "Bearer signed-in"
          ? route.fulfill({
              json: {
                id: 2,
                role_id: 1,
                first_name: "Иван",
                last_name: "Тестов",
              },
            })
          : route.fallback(),
      );
      await page.route("**/api/notifications**", (route) => {
        if (route.request().method() !== "GET") {
          writes.push(route.request().url());
          return route.fulfill({ status: 403 });
        }
        const second =
          route.request().headers().authorization === "Bearer signed-in";
        if (route.request().url().endsWith("/settings"))
          return route.fulfill({
            json: { grade: { in_app: true, email: false } },
          });
        return route.fulfill({
          json: {
            items: second ? [] : [item],
            unread: second ? 0 : 1,
            next_before_id: null,
          },
        });
      });
      await page.goto("/notifications");
      await expect(page.getByText("Алгебра")).toBeVisible();
      if (mode === "settings") {
        await page.getByRole("button", { name: "Настройки" }).click();
        await expect(page.getByText("Почта", { exact: true })).toBeVisible();
      }
      await other
        .getByPlaceholder("example@mail.ru")
        .fill("other@example.test");
      await other
        .getByPlaceholder("Пароль", { exact: true })
        .fill("test-password");
      await other.getByRole("button", { name: "Вход", exact: true }).click();
      await expect
        .poll(
          async () =>
            (await context.cookies()).find(
              (cookie) => cookie.name === "access_token",
            )?.value,
        )
        .toBe("signed-in");
      if (mode === "read-all") await page.getByText("Прочитать все").click();
      if (mode === "settings")
        await page.getByText("Почта", { exact: true }).click();
      await page.bringToFront();
      await expect(page.getByText("Уведомлений пока нет")).toBeVisible();
      await expect(page.getByText("Алгебра")).toHaveCount(0);
      await expect(page.getByText("Прочитать все")).toHaveCount(0);
      expect(writes).toEqual([]);
    },
  );
}
