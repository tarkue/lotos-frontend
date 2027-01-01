import { events } from "../src/entity/notice/events";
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
  await expect(
    page.getByRole("listitem").filter({ hasText: "Физика" }),
  ).toBeFocused();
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
  hasTouch,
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
  const position = { x: area!.width - 3, y: 3 };
  if (hasTouch) await mail.tap({ position });
  else await mail.click({ position });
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

test("Колокольчик, сетка каталога и возврат из настроек", async ({
  page,
  hasTouch,
}) => {
  await mockSession(page, 1);
  await page.route("**/api/notifications**", (route) => {
    const url = route.request().url();
    const json = url.endsWith("/settings")
      ? { homework: { in_app: true, email: false } }
      : url.endsWith("/unread-count")
        ? { unread: 123 }
        : {
            items: [
              {
                ...item,
                course_title: "Курс".repeat(80),
                message: "Сообщение".repeat(55),
              },
            ],
            unread: 123,
            next_before_id: null,
          };
    return route.fulfill({ json });
  });
  await page.goto("/catalog/all");
  const bell = page.getByRole("link", { name: /Уведомления.*123/ });
  await expect(bell).toHaveText("99+");
  const main = page.getByRole("main");
  const widths = [320, 390, 768, 1024, 1159, 1160, 1440];
  const positions = new Map<number, number>();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    const heading = await main
      .getByRole("heading", { name: "Каталог курсов" })
      .boundingBox();
    positions.set(width, heading!.x);
  }
  if (hasTouch) {
    await page.setViewportSize({ width: 320, height: 640 });
    await bell.tap();
  } else await bell.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Уведомления" }),
  ).toBeVisible();

  await expect(bell).toHaveAttribute("aria-current", "page");
  const settings = page.getByRole("button", { name: "Настройки", exact: true });
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    const heading = await main
      .getByRole("heading", { name: "Уведомления" })
      .boundingBox();
    expect(heading!.x).toBe(positions.get(width));
    expect(heading!.width).toBe(width - 2 * positions.get(width)!);
    const hit = await bell.boundingBox();
    expect(hit!.width).toBeGreaterThanOrEqual(44);
    expect(hit!.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByText("Курс".repeat(80))).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await settings.click();
    const row = page.getByRole("group", { name: "Новое домашнее задание" });
    await expect(row.getByRole("checkbox", { name: "В Лотосе" })).toBeChecked();
    const title = await row.locator("span[aria-hidden]").first().boundingBox();
    const mail = await row.getByText("Почта").boundingBox();
    expect(mail!.height).toBeGreaterThanOrEqual(44);
    expect(mail!.y >= title!.y + title!.height).toBe(width < 640);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await bell.click();
    await expect(
      page.getByRole("button", { name: "Входящие" }),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page.goBack();
  await expect(page).toHaveURL(/\/catalog\/all$/);
  await expect(bell).not.toHaveAttribute("aria-current", "page");
});

test("Администратор повторяет загрузку настроек после отказа", async ({
  page,
}) => {
  await mockSession(page, 3, "documents-admin");
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let denied = true;
  await page.route("**/api/notifications**", async (route) => {
    const url = route.request().url();
    if (!url.endsWith("/settings"))
      return route.fulfill({
        json: url.endsWith("count")
          ? { unread: 0 }
          : { items: [], unread: 0, next_before_id: null },
      });
    if (denied) {
      await pending;
      denied = false;
      return route.fulfill({ status: 403, json: { detail: "Нет доступа" } });
    }
    const kinds = Object.keys(events);
    return route.fulfill({
      json: Object.fromEntries(
        kinds.map((kind) => [
          kind,
          { in_app: kind !== "grade", email: kind === "grade" },
        ]),
      ),
    });
  });
  await page.goto("/notifications");
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  await expect(page.getByText("Загрузка настроек…")).toBeVisible();
  release();
  const main = page.getByRole("main");
  await expect(main.getByRole("alert")).toBeVisible();
  await expect(main.getByRole("checkbox")).toHaveCount(0);
  await main.getByRole("button", { name: "Повторить" }).press("Enter");
  await expect(main.getByRole("checkbox")).toHaveCount(
    Object.keys(events).length * 2,
  );
  const grade = main.getByRole("group", { name: "Оценка" });
  await expect(grade.getByRole("checkbox", { name: "Почта" })).toBeChecked();
  await expect(
    grade.getByRole("checkbox", { name: "В Лотосе" }),
  ).not.toBeChecked();
  await expect(main.getByRole("alert")).toHaveCount(0);
});

test("Ошибка входящих, повтор и возврат фокуса", async ({ page }) => {
  await mockSession(page, 1);
  let failed = false;
  await page.route("**/api/notifications**", (route) => {
    if (route.request().url().endsWith("count"))
      return route.fulfill({ json: { unread: 1 } });
    if (!failed) {
      failed = true;
      return route.fulfill({
        status: 500,
        json: { detail: "Ошибка загрузки" },
      });
    }
    return route.fulfill({
      json: { unread: 1, items: [item], next_before_id: null },
    });
  });
  await page.goto("/notifications");
  const main = page.getByRole("main");
  await expect(main.getByRole("alert")).toBeVisible();
  await main.getByRole("button", { name: "Повторить" }).press("Enter");
  await expect(main.getByText("Алгебра")).toBeVisible();
  await expect(
    main.getByRole("checkbox", { name: "Только непрочитанные" }),
  ).toBeFocused();
  await expect(main.getByRole("alert")).toHaveCount(0);
});

test("Повторный переход обновляет счётчик после чтения в другой вкладке", async ({
  page,
}) => {
  await mockSession(page, 1);
  let unread = 1;
  await page.route("**/api/notifications**", (route) => {
    const url = route.request().url();
    return route.fulfill({
      json: url.endsWith("/unread-count")
        ? { unread }
        : { items: unread ? [item] : [], unread, next_before_id: null },
    });
  });
  await page.goto("/notifications");
  await page.getByText("Только непрочитанные").click();
  await expect(page.getByText("Алгебра")).toBeVisible();
  const bell = page.getByRole("link", { name: /Уведомления/ });
  await expect(bell).toHaveText("1");
  unread = 0;
  await bell.click();
  await expect(page.getByText("Непрочитанных нет")).toBeVisible();
  await expect(bell).toHaveText("", { timeout: 3000 });
});

test("Tab и Shift+Tab оставляют событие и канал в видимой части окна", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.route("**/api/notifications**", (route) =>
    route.fulfill({
      json: route.request().url().endsWith("/settings")
        ? Object.fromEntries(
            Object.keys(events).map((kind) => [
              kind,
              { in_app: true, email: false },
            ]),
          )
        : { items: [], unread: 0, next_before_id: null },
    }),
  );
  await page.goto("/notifications");
  const settings = page.getByRole("button", { name: "Настройки", exact: true });
  await settings.press("Enter");
  const channels = page.getByRole("main").getByRole("checkbox");
  const count = Object.keys(events).length * 2;
  await expect(channels).toHaveCount(count);
  const header = await page.getByRole("banner").boundingBox();
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = key === "Tab" ? 0 : 1; i < count; i++) {
      await page.keyboard.press(key);
      const input = channels.nth(key === "Tab" ? i : count - 1 - i);
      await expect(input).toBeFocused();
      const bounds = await input.evaluate((el) => {
        const row = el.closest("fieldset")!.getBoundingClientRect();
        return { top: row.top, bottom: row.bottom, height: innerHeight };
      });
      expect(bounds.top).toBeGreaterThanOrEqual(header!.y + header!.height);
      expect(bounds.bottom).toBeLessThanOrEqual(bounds.height);
    }
  }
});

test("Шапка и подписи каналов не получают фоновую заливку при наведении", async ({
  page,
  hasTouch,
}, info) => {
  await mockSession(page, 2);
  await page.route("**/api/notifications**", (route) =>
    route.fulfill({
      json: route.request().url().endsWith("/settings")
        ? Object.fromEntries(
            Object.keys(events).map((kind) => [
              kind,
              { in_app: true, email: false },
            ]),
          )
        : { items: [], unread: 0, next_before_id: null },
    }),
  );
  await page.goto("/notifications");
  await page.getByRole("button", { name: "Настройки" }).click();
  const label = page.getByText("В Лотосе", { exact: true }).first();
  await expect(label).toBeVisible();
  const header = page.getByRole("banner");
  for (const target of [
    header.getByRole("link", { name: /Уведомления/ }),
    header.getByRole("link", { name: "Мой профиль" }),
    ...(hasTouch ? [] : [header.getByRole("link", { name: "Каталог курсов" })]),
    label,
  ]) {
    if (!hasTouch) await target.hover();
    await expect(target).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }
  if (process.env.SHELL_PROOF)
    await page.screenshot({
      path: process.env.SHELL_PROOF + "/notices-" + info.project.name + ".png",
    });
});
