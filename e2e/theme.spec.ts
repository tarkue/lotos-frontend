import type { Page } from "@playwright/test";
import { test, expect, mockSession } from "./fixtures";
const path = "/catalog/courses/919/settings/theme";
const endpoint = "**/api/courses/919/theme";
const save = "Сохранить оформление";
const reset = "Сбросить тему";
const png = {
  name: "logo.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  ),
};
const replacement = {
  name: "next.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVR4nGMQMgkTMgljgFAAEA4CcUNrdOsAAAAASUVORK5CYII=",
    "base64",
  ),
};
async function returnFromSettings(page: Page) {
  await page.goBack();
  await expect(
    page.getByRole("textbox", { name: "Название курса" }),
  ).toBeVisible();
  await page.goForward();
  await expect(page.getByLabel("Основной", { exact: true })).toBeVisible();
}
const sectionButton = (page: Page) =>
  page.getByRole("button", { name: "Разделы курса, Настройки курса" });
async function showCourseMenu(page: Page) {
  if (page.viewportSize()!.width >= 985) return;
  const button = page.getByRole("button", { name: /^Разделы курса,/ });
  await expect(button.or(courseLink(page))).toBeVisible();
  if (
    (await button.isVisible()) &&
    (await button.getAttribute("aria-expanded")) === "false"
  )
    await button.click();
}
async function openFromSettings(page: Page) {
  await page.goto("/api/theme-demo");
  await showCourseMenu(page);
  await page.getByRole("link", { name: "Настройки курса" }).click();
  await expect(page.getByRole("link", { name: "Основные" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.getByRole("link", { name: "Оформление" }).click();
  await expect(page.getByLabel("Основной", { exact: true })).toHaveValue(
    "#2563EB",
  );
}
async function delayResponse(page: Page, url: string, method: string) {
  const sent = Promise.withResolvers<void>();
  const pending = Promise.withResolvers<void>();
  let first = true;
  await page.route(url, async (route) => {
    if (first && route.request().method() === method) {
      first = false;
      sent.resolve();
      await pending.promise;
    }
    await route.continue();
  });
  return { sent: sent.promise, release: pending.resolve };
}
const courseLink = (page: Page) =>
  page.getByRole("link", { name: "О курсе", exact: true });
async function chooseVersion(page: Page, number: number) {
  await page.getByText("Выберите версию", { exact: true }).click();
  await page
    .getByRole("option", { name: new RegExp("^Версия " + number) })
    .click();
}

test("Контраст, логотип, публикация и сброс", async ({ page }) => {
  await page.goto("/api/theme-demo");
  const primary = page.getByRole("textbox", { name: "Основной", exact: true });
  const button = page.getByRole("button", { name: save });
  await expect(primary).toHaveValue("#2563EB");
  await expect(button).toBeDisabled();
  await primary.fill("#FFFFFF");
  await expect(page.getByText(/Контраст с фоном/)).toHaveCount(0);
  await expect(button).toBeEnabled();
  await primary.fill("#124578");
  await showCourseMenu(page);
  await courseLink(page).click();
  await page.getByRole("alertdialog").getByText("Отмена").click();
  await page.getByLabel("Выбрать логотип").setInputFiles(png);
  const request = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith("/919/theme"),
  );
  await button.click();
  expect((await request).postDataJSON()).toEqual({
    schema_version: 1,
    palette: { primary: "#124578", background: "#F0F2F5", accent: "#124578" },
    logo_file_id: 33,
  });
  await expect(page.getByAltText("Логотип курса")).toHaveAttribute(
    "src",
    /\/919\/theme\/logo/,
  );
  await expect(page.getByText("Оформление сохранено.")).toBeFocused();
  await expect(page.getByText("Оформление сохранено.")).toBeInViewport({
    ratio: 1,
  });
  await chooseVersion(page, 2);
  await page.getByRole("button", { name: "Проверить черновик" }).click();
  await expect(page.getByText(/Заменить тему черновика/)).toBeInViewport({
    ratio: 1,
  });
  await page.getByRole("button", { name: "Восстановить в черновик" }).click();
  await expect(page.getByText(/Оформление восстановлено/)).toBeInViewport({
    ratio: 1,
  });
  await page.reload();
  await expect(primary).toHaveValue("#124578");
  await expect(page.getByAltText("Логотип курса")).toHaveJSProperty(
    "naturalWidth",
    1,
  );
  const student = await page
    .context()
    .browser()!
    .newPage({ baseURL: new URL(page.url()).origin });
  try {
    await mockSession(student, 1);
    await student
      .context()
      .addCookies(
        (await page.context().cookies()).filter(
          (cookie) => cookie.name === "theme_demo",
        ),
      );
    await student.goto("/catalog/courses/919");
    const heading = student
      .locator("main")
      .getByRole("heading", { name: "Основы композиции" });
    await expect(heading).toHaveCSS("color", "rgb(42, 42, 42)");
    await expect(student.locator("html")).toHaveCSS(
      "--color-primary",
      "#124578",
    );
    await expect(student.getByAltText("Логотип курса")).toHaveJSProperty(
      "naturalWidth",
      1,
    );
    await page.getByRole("button", { name: reset }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Сбросить", exact: true })
      .click();
    await expect(page.getByText("Оформление сброшено.")).toBeFocused();
    await expect(primary).toHaveValue("#2563EB");
    await expect(page.getByAltText("Логотип курса")).toHaveCount(0);
    const refreshed = student.waitForResponse(endpoint);
    await student.reload();
    expect((await (await refreshed).json()).is_default).toBe(true);
    await expect(student.getByAltText("Логотип курса")).toHaveCount(0);
    await expect(student.locator("html")).toHaveCSS(
      "--color-primary",
      "#2563eb",
    );
  } finally {
    await student.close();
  }
});
test("Восстановление только в черновик с повторной проверкой после конфликта", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  await chooseVersion(page, 2);
  const check = page.getByRole("button", { name: "Проверить черновик" });
  const restore = page.getByRole("button", { name: "Восстановить в черновик" });
  await check.click();
  const route = "**/api/courses/919/versions/17/restore-theme";
  const root = "/api/courses/919";
  const concurrent = await page.request.post(
    root + "/versions/12/restore-theme",
    {
      headers: { Authorization: "Bearer theme-teacher" },
      data: { expected_revision: 3 },
    },
  );
  expect(concurrent.ok()).toBeTruthy();
  await restore.click();
  await expect(page.getByText(/Черновик изменился/)).toBeVisible();
  await check.click();
  const req = page.waitForRequest(route);
  await restore.click();
  expect((await req).method()).toBe("POST");
  expect((await req).postDataJSON()).toEqual({ expected_revision: 4 });
  await expect(page.getByText(/Оформление восстановлено/)).toBeVisible();
  expect(
    (
      await (
        await page.request.get(root + "/draft", {
          headers: { Authorization: "Bearer theme-teacher" },
        })
      ).json()
    ).content.theme.palette.primary,
  ).toBe("#123456");
  expect(
    (await (await page.request.get(root + "/theme")).json()).palette.primary,
  ).toBe("#1D4ED8");
});
test("Отказ в записи сохраняет ввод", async ({ page }) => {
  await page.route(endpoint, (r) =>
    r.request().method() === "PUT"
      ? r.fulfill({ status: 403, json: {} })
      : r.continue(),
  );
  await page.goto("/api/theme-demo");
  const field = page.getByRole("textbox", { name: "Основной", exact: true });
  await field.fill("#112233");
  await page.getByRole("button", { name: save }).click();
  await expect(page.getByText(/Недостаточно прав/)).toBeVisible();
  await expect(page.getByRole("button", { name: save })).toBeFocused();
  await expect(field).toHaveValue("#112233");
});
test("Ученик не получает редактор", async ({ page }) => {
  await mockSession(page, 1);
  await page.goto(path);
  await expect(page.getByRole("button", { name: save })).toHaveCount(0);
  await expect(
    page.getByText(/404|Страница не найдена/i).first(),
  ).toBeVisible();
});
for (const denied of [true, false]) {
  test(
    "Каталог ученика " +
      (denied ? "после отказа в доступе к теме" : "при прямом входе"),
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const response = await page.goto(
        "/api/theme-demo?role=student" + (denied ? "" : "&start=catalog"),
      );
      expect(response?.status()).toBe(denied ? 404 : 200);
      if (denied) {
        expect(await response?.text()).not.toMatch(
          /Основы композиции|Работа с формой/,
        );
        await expect(page.getByRole("button", { name: save })).toHaveCount(0);
        await page.getByRole("link", { name: "В каталог курсов" }).click();
      }
      await expect(page).toHaveURL(/\/catalog\/all(?:\?q=theme-demo)?$/);
      await expect(
        page.getByRole("heading", { name: "Каталог курсов" }),
      ).toBeVisible();
      await page.getByRole("link", { name: /Основы композиции/ }).click();
      await expect(page).toHaveURL(/\/catalog\/courses\/919$/);
      await expect(
        page
          .locator("main")
          .getByRole("heading", { name: "Основы композиции" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Настройки курса" }),
      ).toHaveCount(0);
      expect(errors).toEqual([]);
    },
  );
}
test("Тариф без истории и повтор после ошибки чтения", async ({ page }) => {
  await page.route("**/api/organization", (r) =>
    r.fulfill({
      json: {
        id: 1,
        name: "Лотос",
        plan: "Default",
        features: { theme_versions: false },
      },
    }),
  );
  await page.route(endpoint, (r) => r.fulfill({ status: 503, json: {} }), {
    times: 1,
  });
  await page.goto("/api/theme-demo");
  await page.getByRole("button", { name: "Повторить", exact: true }).click();
  await expect(page.getByText(/недоступно на вашем тарифе/)).toBeVisible();
  await expect(
    page.getByLabel("Версия для восстановления оформления"),
  ).toHaveCount(0);
});
test("Оформление видно на странице курса", async ({ page }) => {
  await page.goto("/api/theme-demo");
  await page
    .getByRole("textbox", { name: "Основной", exact: true })
    .fill("#123456");
  await page.getByRole("button", { name: save }).click();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  await showCourseMenu(page);
  await courseLink(page).click();
  await expect(page).toHaveURL(/courses\/919$/);
  await expect(page.getByText("Обзор", { exact: true })).toHaveCount(0);
  await expect(
    page
      .locator("main")
      .getByText("Основы композиции", { exact: true })
      .first(),
  ).toHaveCSS("color", "rgb(42, 42, 42)");
  await expect(page.locator("html")).toHaveCSS("--color-primary", "#123456");
});
test("Логотип в шапке при ошибке, удалении и выходе из курса", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  const home = page.locator('header a[href="/catalog/all"]');
  const mark = home.getByAltText("Логотип курса");
  const standard = home.getByAltText("Лотос");
  const submit = page.getByRole("button", { name: save });
  await expect(standard).toBeVisible();
  await page.getByLabel("Выбрать логотип").setInputFiles(replacement);
  await expect(mark).toHaveJSProperty("naturalWidth", 2);
  await submit.click();
  await expect(mark).toHaveAttribute("src", /\/919\/theme\/logo/);
  const url = "**/api/courses/919/theme/logo*";
  await page.route(url, (route) =>
    route.fulfill({ contentType: "image/png", body: "broken" }),
  );
  const broken = page.waitForResponse(url);
  await page.reload();
  await broken;
  await expect(mark).toHaveCount(0);
  await expect(standard).toBeVisible();
  if (process.env.EVIDENCE)
    await page.screenshot({
      path:
        process.env.EVIDENCE +
        "/fallback-" +
        page.viewportSize()!.width +
        ".png",
    });
  await page.unroute(url);
  await page.reload();
  await expect(mark).toHaveJSProperty("naturalWidth", 2);
  await mark.click();
  await expect(page).toHaveURL(/\/catalog\/all$/);
  await expect(standard).toBeVisible();
  await page.goBack();
  await expect(mark).toHaveJSProperty("naturalWidth", 2);
  await page.getByRole("button", { name: "Убрать логотип" }).click();
  await expect(standard).toBeVisible();
  await submit.click();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  await page.reload();
  await expect(submit).toBeDisabled();
  await expect(standard).toBeVisible();
  await expect(mark).toHaveCount(0);
});
test("Повреждённый логотип не загружается", async ({ page }) => {
  await page.goto("/api/theme-demo");
  await page.getByLabel("Выбрать логотип").setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("bad"),
  });
  await expect(page.getByText(/исправное изображение/)).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByRole("button", { name: save })).toBeDisabled();
  await page.getByLabel("Выбрать логотип").setInputFiles({
    ...png,
    mimeType: "image/svg+xml",
  });
  await expect(page.getByText(/Выберите изображение PNG/)).toBeVisible();
  await expect(page.getByRole("button", { name: save })).toBeDisabled();
});
test("Для создания черновика требуется отдельное действие", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/courses/919/draft", (r) => {
    calls.push(r.request().method());
    return r.request().method() === "GET"
      ? r.fulfill({
          status: 404,
          json: { detail: "Open a course draft first" },
        })
      : r.fulfill({ json: { course_id: 919, revision: 1 } });
  });
  await page.goto("/api/theme-demo");
  await chooseVersion(page, 1);
  await page.getByRole("button", { name: "Проверить черновик" }).click();
  await expect(page.getByText(/Черновика нет/)).toBeVisible();
  expect(calls).toEqual(["GET"]);
  await page.getByRole("button", { name: "Открыть черновик" }).click();
  await expect(page.getByText(/редакция 1/)).toBeVisible();
  expect(calls).toEqual(["GET", "POST"]);
  await page.getByRole("button", { name: "Отмена" }).click();
  await expect(
    page.getByRole("button", { name: "Восстановить в черновик" }),
  ).toHaveCount(0);
});
test("Отказ при прикреплении логотипа не удаляет его", async ({ page }) => {
  await page.route(endpoint, (r) =>
    r.request().method() === "PUT"
      ? r.fulfill({
          status: 403,
          json: { detail: "You cannot attach this file" },
        })
      : r.fulfill({
          json: {
            course_id: 919,
            schema_version: 1,
            updated_at: null,
            palette: {
              primary: "#123456",
              accent: "#111111",
              background: "#FFFFFF",
            },
            logo_file_id: 14,
            logo_url: "/logo.svg",
            is_default: false,
          },
        }),
  );
  await page.goto("/api/theme-demo");
  const field = page.getByRole("textbox", { name: "Основной", exact: true });
  await field.fill("#112233");
  await page.getByRole("button", { name: save }).click();
  await expect(page.getByText(/Нет прав на использование/)).toBeVisible();
  await expect(field).toHaveValue("#112233");
  await expect(page.getByAltText("Логотип курса")).toBeVisible();
});
test("Клавиатурный фокус и переход по истории", async ({ page }) => {
  await page.goto("/api/theme-demo");
  const select = page.getByLabel("Версия для восстановления оформления");
  await chooseVersion(page, 2);
  const check = page.getByRole("button", { name: "Проверить черновик" });
  await expect(check).toBeEnabled();
  await select.focus();
  await page.keyboard.press("Tab");
  await expect(check).toBeFocused();
  await expect(check).toHaveCSS("outline-style", "solid");
  await expect(check).toHaveCSS("outline-width", "2px");
  await test.info().attach("keyboard-focus", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  if (test.info().project.name === "desktop") {
    const before = await check.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    );
    await check.hover();
    await expect(check).not.toHaveCSS("background-color", before);
  }
  await showCourseMenu(page);
  await courseLink(page).click();
  await expect(page).toHaveURL(/courses\/919$/);
  await page.goBack();
  const field = page.getByRole("textbox", { name: "Основной", exact: true });
  await field.fill("#224466");
  await page.goForward();
  await expect(page).toHaveURL(/courses\/919$/);
  await page.goBack();
  await expect(field).toHaveValue("#224466");
});
test("Неизвестный курс не предлагает создание черновика", async ({ page }) => {
  await page.route("**/api/courses/919/draft", (r) =>
    r.fulfill({ status: 404, json: { detail: "Course not found" } }),
  );
  await page.goto("/api/theme-demo");
  await chooseVersion(page, 1);
  await page.getByRole("button", { name: "Проверить черновик" }).click();
  await expect(page.getByText(/Не удалось выполнить запрос/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Открыть черновик" }),
  ).toHaveCount(0);
});

test("Из каталога в настройки и обратно через меню курса", async ({ page }) => {
  await page.goto("/api/theme-demo?start=catalog");
  await page.getByRole("link", { name: /Основы композиции/ }).click();
  await showCourseMenu(page);
  const settings = page.getByRole("link", { name: "Настройки курса" });
  await settings.click();
  await expect(page.getByRole("link", { name: "Основные" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.getByRole("link", { name: "Оформление" }).click();
  await expect(page).toHaveURL(new RegExp(path + "$"));
  await showCourseMenu(page);
  await expect(settings).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "История оформления" }),
  ).toBeVisible();
  await settings.click();
  await expect(
    page.getByRole("textbox", { name: "Название курса" }),
  ).toHaveValue("Основы композиции");
  await showCourseMenu(page);
  await courseLink(page).click();
  await expect(page).toHaveURL(/courses\/919$/);
});

test("Неверный цвет не сдвигает поле, подсказка остаётся в окне", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/api/theme-demo");
  const primary = page.getByLabel("Основной", { exact: true });
  await expect(primary).toHaveValue("#2563EB");
  await page.evaluate(() => document.fonts.ready);
  const position = () =>
    primary.evaluate((input) => input.getBoundingClientRect().top + scrollY);
  const before = await position();
  await primary.selectText();
  await primary.pressSequentially("#77777");
  await expect(primary).toHaveAccessibleDescription(/HEX/);
  expect(await position()).toBe(before);
  await expect(primary).toBeFocused();
  await expect(primary).toBeInViewport({ ratio: 1 });
  await expect(page.getByText(/Введите HEX/)).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("Предпросмотр", { exact: true })).toBeVisible();
  await primary.fill("#767676");
  await expect(page.getByText("Предпросмотр")).toBeVisible();
  expect(await position()).toBe(before);
});

test("Палитра автоматически подбирает контраст и сохраняет цвета превью", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  const heading = page
    .locator("main")
    .getByRole("heading", { name: "Основы композиции" });
  const button = page.getByRole("button", { name: save });
  await expect(page.getByLabel("Акцент", { exact: true })).toHaveCount(0);
  const field = page.getByLabel("Основной", { exact: true });
  await field.fill("#777777");
  await field.blur();
  await expect(field).toHaveValue("#6E6E6E");
  await expect(button).toBeEnabled();
  await expect(heading).toHaveCSS("color", "rgb(42, 42, 42)");
  const request = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith("/919/theme"),
  );
  await button.click();
  expect((await request).postDataJSON().palette).toEqual({
    primary: "#6E6E6E",
    accent: "#6E6E6E",
    background: "#F0F2F5",
  });
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  await page.getByLabel("Основной", { exact: true }).fill("#12");
  await expect(
    page.getByLabel("Основной", { exact: true }),
  ).toHaveAccessibleDescription(/HEX/);
  await expect(button).toBeDisabled();
});

test("Отмена сброса возвращает фокус, отказ сохраняет локальные изменения", async ({
  page,
}) => {
  let deletes = 0;
  await page.route(endpoint, (r) => {
    if (r.request().method() !== "DELETE") return r.continue();
    deletes++;
    return r.fulfill({ status: 403, json: {} });
  });
  await page.goto("/api/theme-demo");
  const field = page.getByLabel("Основной", { exact: true });
  await field.fill("#112233");
  const button = page.getByRole("button", { name: reset });
  await button.press("Enter");
  const dialog = page.getByRole("dialog", { name: /Сбросить/ });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
  expect(deletes).toBe(0);
  await button.click();
  await dialog.getByRole("button", { name: "Сбросить", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "Недостаточно прав",
  );
  expect(deletes).toBe(1);
  await expect(field).toHaveValue("#112233");
  await expect(page.getByText("Оформление сброшено.")).toHaveCount(0);
});

test("Отказ чтения не открывает историю и форму, можно вернуться к курсу", async ({
  page,
}) => {
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.url().endsWith("919/versions")) calls.push(req.url());
  });
  await page.route(endpoint, (r) => r.fulfill({ status: 403, json: {} }));
  await page.goto("/api/theme-demo");
  await expect(page.getByText(/Недостаточно прав/)).toBeVisible();
  await expect(page.getByRole("button", { name: save })).toHaveCount(0);
  expect(calls).toEqual([]);
  await showCourseMenu(page);
  await courseLink(page).click();
  await expect(page).toHaveURL(/courses\/919$/);
});

test("Отказ чужому преподавателю и некорректный адрес", async ({ page }) => {
  const reads: string[] = [];
  page.on("request", (r) => {
    if (/\/api\/courses\/919\/(theme|versions)/.test(r.url()))
      reads.push(r.url());
  });
  await page.goto("/api/theme-demo?role=foreign");
  await expect(
    page.getByText(/404|Страница не найдена/i).first(),
  ).toBeVisible();
  await page.goto("/api/theme-demo?start=catalog");
  await page.goto(path.replace("919", "919extra"));
  await expect(
    page.getByText(/404|Страница не найдена/i).first(),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: save })).toHaveCount(0);
  expect(reads).toEqual([]);
});

test("Администратор меняет тему при пустой истории", async ({ page }) => {
  await page.goto("/api/theme-demo?role=admin&mode=empty");
  await expect(page.getByText("Пока нет опубликованных версий.")).toBeVisible();
  await page.getByLabel("Основной", { exact: true }).fill("#123456");
  await page.getByRole("button", { name: save }).click();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Основной", { exact: true })).toHaveValue(
    "#123456",
  );
});

test("История после отказа сохраняет выбор и не объявляет успех", async ({
  page,
}) => {
  await page.goto("/api/theme-demo?mode=denied");
  const selector = page.getByRole("combobox", {
    name: "Версия для восстановления оформления",
  });
  await selector.press("ArrowDown");
  await expect(page.getByRole("option").first()).toBeVisible();
  await selector.press("Escape");
  await expect(selector).toBeFocused();
  await selector.press("ArrowDown");
  await selector.press("Enter");
  const check = page.getByRole("button", { name: "Проверить черновик" });
  await check.click();
  await page.getByRole("button", { name: "Восстановить в черновик" }).click();
  await expect(page.getByText(/Недостаточно прав/)).toBeVisible();
  await expect(page.getByText("Весенний курс", { exact: true })).toBeVisible();
  await expect(page.getByText(/Оформление восстановлено/)).toHaveCount(0);
  await expect(check).toBeEnabled();
});

test("Без переполнения на семи ширинах и при смене контраста системы", async ({
  page,
}, info) => {
  const long = "Композиция".repeat(50);
  await page.route("**/api/courses/919/versions", (route) =>
    route.fulfill({ json: [{ id: 17, number: 2, message: long }] }),
  );
  await page.goto("/api/theme-demo");
  await chooseVersion(page, 2);
  await expect(page.getByText(long, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Проверить черновик" }).click();
  await expect(
    page.getByRole("button", { name: "Восстановить в черновик" }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const dark of [false, true]) {
      const [primary, bg] = dark
        ? ["#BFD7FF", "#112136"]
        : ["#2563EB", "#F0F2F5"];
      await page.getByLabel("Основной", { exact: true }).fill(primary);
      await page.getByLabel("Фон", { exact: true }).fill(bg);
      await expect(page.getByText("Предпросмотр", { exact: true })).toHaveCSS(
        "color",
        dark ? "rgb(255, 255, 255)" : "rgb(42, 42, 42)",
      );
      await expect(
        page
          .locator("main")
          .getByRole("heading", { name: "Основы композиции" }),
      ).toHaveCSS("color", dark ? "rgb(255, 255, 255)" : "rgb(42, 42, 42)");
      for (const width of info.project.name === "mobile"
        ? [320, 390]
        : [768, 1024, 1159, 1160, 1440]) {
        await page.setViewportSize({ width, height: width < 768 ? 640 : 900 });
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect
          .poll(
            () =>
              page.evaluate(() => {
                const main = document.querySelector("main")!;
                const header = document
                  .querySelector("header")!
                  .getBoundingClientRect();
                const box = main.getBoundingClientRect();
                const controls = Array.from(
                  main.querySelectorAll(
                    "button, [role=button], input[type=color]",
                  ),
                );
                return [
                  document.documentElement.scrollWidth <= innerWidth,
                  main.scrollWidth <= main.clientWidth,
                  box.top >= header.bottom,
                  controls.every((el) => {
                    const rect = el.getBoundingClientRect();
                    return (
                      rect.width >= 44 &&
                      rect.height >= 44 &&
                      rect.right <= innerWidth &&
                      rect.left >= 0 &&
                      el.scrollWidth <= el.clientWidth + 1
                    );
                  }),
                ];
              }),
            { message: "Ширина " + width + " в режиме " + colorScheme },
          )
          .toEqual([true, true, true, true]);
      }
    }
  }
});

test("Отмена из шапки возвращает фокус, ошибка при выходе видна рядом с повтором", async ({
  page,
}, info) => {
  await page.goto("/api/theme-demo?mode=denied");
  const field = page.getByLabel("Основной", { exact: true });
  await field.fill("#124578");
  const menu = page.getByLabel("Меню", { exact: true });
  const mobile = info.project.name === "mobile";
  if (mobile) await menu.tap();
  const link = page.getByRole("link", { name: "Каталог курсов" });
  await link.click();
  const dialog = page.getByRole("alertdialog");
  await dialog.getByRole("button", { name: "Отмена" }).click();
  await expect(mobile ? menu : link).toBeFocused();
  await showCourseMenu(page);
  await courseLink(page).click();
  await dialog.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByText(/Недостаточно прав/)).toBeInViewport({
    ratio: 1,
  });
  await expect(page.getByRole("button", { name: save })).toBeFocused();
  await expect(field).toHaveValue("#124578");
  await expect(page).toHaveURL(new RegExp(path + "$"));
});

test("Отклонённая замена не отправляет старый файл и сохраняет опубликованный логотип", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  const picker = page.getByLabel("Выбрать логотип");
  const button = page.getByRole("button", { name: save });
  const image = page.getByAltText("Логотип курса");
  const rejected = page.getByText("Проверьте формат и размер файлов.");
  const names: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith("/teacher/files/upload"))
      names.push(response.json().then((body) => body.original_filename));
  });
  await picker.setInputFiles(png);
  await button.click();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  const first = await image.getAttribute("src");
  await picker.setInputFiles({ ...png, name: "old.png" });
  await expect(page.getByText("old.png")).toBeVisible();
  await picker.setInputFiles({
    ...png,
    name: "oversize.png",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(rejected).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("old.png")).toHaveCount(0);
  await expect(button).toBeDisabled();
  await expect(image).toHaveAttribute("src", first!);
  await page.getByRole("button", { name: "Отменить выбор" }).click();
  await expect(rejected).toHaveCount(0);
  await expect(image).toHaveAttribute("src", first!);
  await picker.setInputFiles({
    ...png,
    name: "logo.jfif",
    mimeType: "image/jpeg",
  });
  await expect(rejected).toBeVisible();
  await picker.setInputFiles(replacement);
  await expect(rejected).toHaveCount(0);
  await button.click();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  expect(await Promise.all(names)).toEqual(["logo.png", "next.png"]);
  await expect(image).toHaveJSProperty("naturalWidth", 2);
  const repeat = await page.request.post("/api/teacher/files/upload", {
    headers: { Authorization: "Bearer theme-teacher" },
    multipart: { file: { ...png, name: "duplicate.png" } },
  });
  expect(await repeat.json()).toMatchObject({
    id: 33,
    original_filename: "logo.png",
  });
  await picker.setInputFiles({
    ...png,
    name: "bad.txt",
    mimeType: "text/plain",
  });
  await expect(rejected).toBeVisible();
  await page.getByRole("button", { name: reset }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Сбросить", exact: true })
    .click();
  await expect(page.getByText("Оформление сброшено.")).toBeVisible();
  await expect(rejected).toHaveCount(0);
  const invalid = await page.request.post("/api/teacher/files/upload", {
    headers: { Authorization: "Bearer theme-teacher" },
    multipart: { file: { ...png, name: "logo.jfif", mimeType: "image/jpeg" } },
  });
  expect(invalid.status()).toBe(400);
});

test("После выхода из оформления сброс недоступен", async ({ page }) => {
  await openFromSettings(page);
  let deletes = 0;
  page.on("request", (req) => {
    if (req.method() === "DELETE") deletes++;
  });
  await page.getByLabel("Основной", { exact: true }).fill("#123456");
  await page.getByRole("button", { name: reset }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("textbox", { name: "Название курса" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.goForward();
  await expect(page.getByLabel("Основной", { exact: true })).toHaveValue(
    "#123456",
  );
  expect(deletes).toBe(0);
});

test("Поздний ответ сохранения не удаляет более свежий ввод", async ({
  page,
}) => {
  await openFromSettings(page);
  const field = page.getByLabel("Основной", { exact: true });
  const gate = await delayResponse(page, endpoint, "PUT");
  await field.fill("#123456");
  await page.getByRole("button", { name: save }).click();
  await gate.sent;
  await returnFromSettings(page);
  await field.fill("#112233");
  const response = page.waitForResponse(
    (r) => r.request().method() === "PUT" && r.url().endsWith("/919/theme"),
  );
  gate.release();
  expect((await response).ok()).toBeTruthy();
  await expect(field).toHaveValue("#112233");
  await returnFromSettings(page);
  await expect(field).toHaveValue("#112233");
});

test("Поздние ответы не закрывают список и не прокручивают активное поле", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  const field = page.getByLabel("Основной", { exact: true });
  const selector = page.getByLabel("Версия для восстановления оформления");
  const put = await delayResponse(page, endpoint, "PUT");
  await field.fill("#123456");
  await page.getByRole("button", { name: save }).click();
  await put.sent;
  await selector.press("ArrowDown");
  await expect(page.getByRole("option").first()).toBeVisible();
  put.release();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  await expect(selector).toBeFocused();
  await expect(selector).toHaveAttribute("aria-expanded", "true");
  await selector.press("Enter");
  const get = await delayResponse(page, "**/api/courses/919/draft", "GET");
  await page.getByRole("button", { name: "Проверить черновик" }).click();
  await get.sent;
  await field.focus();
  await field.evaluate((el) => el.scrollIntoView({ block: "center" }));
  get.release();
  await expect(page.getByText(/Заменить тему черновика/)).toBeVisible();
  await expect(field).toBeFocused();
  await expect(field).toBeInViewport({ ratio: 1 });
});

test("Изменение фона корректирует основной цвет без потери исходного выбора", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  const background = page.getByLabel("Фон", { exact: true });
  await background.fill("#000000");
  const field = page.getByLabel("Основной", { exact: true });
  const rgb = (await field.inputValue())
    .slice(1)
    .match(/../g)!
    .map((v) => parseInt(v, 16) / 255);
  const luminance = rgb.reduce(
    (sum, c, i) =>
      sum +
      [0.2126, 0.7152, 0.0722][i] *
        (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
    0,
  );
  expect((luminance + 0.05) / 0.05).toBeGreaterThanOrEqual(4.5);
  await expect(page.getByText(/Контраст с фоном/)).toHaveCount(0);
  await background.fill("#F0F2F5");
  await expect(page.getByRole("button", { name: save })).toBeDisabled();
});

test("Вкладки настроек, проверка названия и защита черновика", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  const tabs = page.getByRole("navigation", { name: "Разделы настроек" });
  const about = tabs.getByRole("link", { name: "Основные" });
  const theme = tabs.getByRole("link", { name: "Оформление" });
  await expect(theme).toHaveAttribute("aria-current", "page");
  await about.click();
  await expect(about).toHaveAttribute("aria-current", "page");
  await page.getByRole("textbox", { name: "Название курса" }).fill("   ");
  await expect(page.getByText("Укажите название курса")).toBeVisible();
  await theme.click();
  const dialog = page.getByRole("alertdialog");
  await expect(
    dialog.getByRole("button", { name: "Сохранить", exact: true }),
  ).toBeDisabled();
  await dialog.getByText("Не сохранять").click();
  await page.getByLabel("Основной", { exact: true }).fill("#FFFFFF");
  await about.click();
  await page.getByRole("alertdialog").getByText("Отмена").click();
  await expect(about).toBeFocused();
  await expect(theme).toHaveAttribute("aria-current", "page");
});

test("Загрузка из закрытой формы не публикует логотип поверх новой темы", async ({
  page,
}) => {
  await openFromSettings(page);
  const field = page.getByLabel("Основной", { exact: true });
  const picker = page.getByLabel("Выбрать логотип");
  const button = page.getByRole("button", { name: save });
  const url = "**/api/teacher/files/upload";
  const gate = await delayResponse(page, url, "POST");
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().endsWith("/919/theme"))
      writes.push(request.postDataJSON().palette.primary);
  });
  await field.fill("#123456");
  await picker.setInputFiles({ ...png, name: "old.png" });
  await expect(page.getByText("old.png")).toBeVisible();
  await button.click();
  await gate.sent;
  await returnFromSettings(page);
  await field.fill("#112233");
  await picker.setInputFiles(replacement);
  await expect(page.getByText("next.png")).toBeVisible();
  await button.click();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  const uploaded = page.waitForResponse(url);
  gate.release();
  expect(await (await uploaded).json()).toMatchObject({
    original_filename: "old.png",
  });
  await page.reload();
  await expect(field).toHaveValue("#112233");
  await expect(page.getByAltText("Логотип курса")).toHaveJSProperty(
    "naturalWidth",
    2,
  );
  expect(writes).toEqual(["#112233"]);
});

test("Поздний сброс обновляет форму без нового ввода", async ({ page }) => {
  await openFromSettings(page);
  const field = page.getByLabel("Основной", { exact: true });
  const button = page.getByRole("button", { name: save });
  await field.fill("#123456");
  await button.click();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  const gate = await delayResponse(page, endpoint, "DELETE");
  await page.getByRole("button", { name: reset }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Сбросить", exact: true })
    .click();
  await gate.sent;
  await returnFromSettings(page);
  await expect(field).toHaveValue("#123456");
  gate.release();
  await expect(field).toHaveValue("#2563EB");
  await expect(button).toBeDisabled();
  await returnFromSettings(page);
  await expect(field).toHaveValue("#2563EB");
  await expect(page.getByText(/Восстановлены несохранённые/)).toHaveCount(0);
});

test("Отмена возвращает фокус в видимую навигацию после смены ширины", async ({
  page,
}, info) => {
  const compact = info.project.name === "mobile";
  await page.setViewportSize({ width: compact ? 1159 : 1160, height: 850 });
  await page.goto("/api/theme-demo");
  await page.getByLabel("Основной", { exact: true }).fill("#123456");
  const menu = page.getByLabel("Меню", { exact: true });
  const catalog = page.getByRole("link", { name: "Каталог курсов" });
  if (compact) await menu.click();
  await catalog.click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.setViewportSize({ width: compact ? 1160 : 1159, height: 850 });
  await page.keyboard.press("Escape");
  await expect(compact ? catalog : menu).toBeFocused();
});

test("Обратный Tab к цветам не скрывает поле за шапкой", async ({ page }) => {
  await page.goto("/api/theme-demo");
  await chooseVersion(page, 2);
  const check = page.getByRole("button", { name: "Проверить черновик" });
  await expect(check).toBeEnabled();
  await check.press("Enter");
  await expect(
    page.getByRole("button", { name: "Восстановить в черновик" }),
  ).toBeFocused();
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Shift+Tab");
    if (i < 6) continue;
    const control = page.getByLabel(
      i === 6 ? "Основной" : "Основной — выбрать цвет",
      { exact: true },
    );
    await expect(control).toBeFocused();
    await expect
      .poll(() =>
        control.evaluate(
          (el) =>
            el.getBoundingClientRect().top >=
            document.querySelector("header")!.getBoundingClientRect().bottom,
        ),
      )
      .toBe(true);
  }
});

test("Возврат из основных настроек сохраняет публикацию и требует новой проверки черновика", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  await chooseVersion(page, 2);
  const check = page.getByRole("button", { name: "Проверить черновик" });
  await check.click();
  await expect(page.getByText(/редакция 3/)).toBeVisible();
  await page.getByRole("link", { name: "Основные" }).click();
  await expect(page).toHaveURL(/settings\/about$/);
  const changed = await page.request.post(
    "/api/courses/919/versions/12/restore-theme",
    {
      headers: { Authorization: "Bearer theme-teacher" },
      data: { expected_revision: 3 },
    },
  );
  expect(changed.ok()).toBeTruthy();
  await page.goBack();
  await expect(page.getByText("Весенний курс", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Восстановить в черновик" }),
  ).toHaveCount(0);
  await check.click();
  await expect(page.getByText(/редакция 4/)).toBeVisible();
});

test("Компактное меню редактора открывается, возвращает фокус и ведёт в настройки", async ({
  page,
}, info) => {
  const mobile = info.project.name === "mobile";
  for (const width of mobile ? [320, 390, 768] : [984, 985, 1440]) {
    await page.setViewportSize({ width, height: width < 985 ? 640 : 900 });
    await page.goto("/api/theme-demo");
    const toggle = sectionButton(page);
    const active = page.getByRole("link", { name: "Настройки курса" });
    await expect(page.getByLabel("Основной", { exact: true })).toBeVisible();
    if (width < 985) {
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      await expect(active).toBeHidden();
      const sidebar = page.getByRole("complementary");
      await expect(
        sidebar.getByRole("combobox", { name: "Версия курса" }),
      ).toBeVisible();
      const title = sidebar.getByRole("heading", { name: "Основы композиции" });
      await expect(title).toBeInViewport({ ratio: 1 });
      await expect(title).toHaveCSS("font-size", "16px");
      expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await sidebar.boundingBox())!.height).toBeLessThanOrEqual(136);
      await toggle.press("Enter");
      await expect(active).toHaveAttribute("aria-current", "page");
      await active.press("Escape");
      await expect(toggle).toBeFocused();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");
      if (mobile) await toggle.tap();
      else await toggle.click();
    } else await expect(toggle).toBeHidden();
    await expect(active).toHaveAttribute("aria-current", "page");
    if (mobile) await active.tap();
    else await active.click();
    await expect(page).toHaveURL(/settings\/about$/);
    await expect(
      page.getByRole("textbox", { name: "Название курса" }),
    ).toHaveValue("Основы композиции");
    await showCourseMenu(page);
    await expect(active).toHaveAttribute("aria-current", "page");
  }
});

test("Меню разделов сохраняет клавиатурный фокус на границе 985 пикселей", async ({
  page,
}) => {
  const resize = (width: number) =>
    page.setViewportSize({ width, height: 760 });
  await resize(985);
  await page.goto("/api/theme-demo");
  const current = "Настройки курса";
  const bank = page.getByRole("link", { name: "Банк вопросов" });
  await page.getByRole("link", { name: "Журнал курса" }).press("Tab");
  await expect(bank).toBeFocused();
  const toggle = page.getByRole("button", {
    name: "Разделы курса, " + current,
  });
  for (const open of [false, true]) {
    await resize(768);
    await expect(toggle).toBeFocused();
    await expect(toggle).toBeInViewport({ ratio: 1 });
    if (open) {
      await page.keyboard.press("Enter");
      await expect(bank).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(toggle).toBeFocused();
    }
    await resize(985);
    await expect(bank).toBeFocused();
    await expect(bank).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/catalog\/bank\/919$/);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(path + "$"));

  const input = page.getByRole("textbox", { name: "Основной", exact: true });
  await bank.focus();
  await resize(768);
  await expect(toggle).toBeFocused();
  await input.focus();
  await toggle.focus();
  await resize(985);
  await expect(page.getByRole("link", { name: current })).toBeFocused();
  await input.focus();
  await resize(768);
  await expect(toggle).toBeVisible();
  await expect(input).toBeFocused();

  await input.fill("#124578");
  await resize(985);
  await bank.click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await resize(768);
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
});

test("Увеличение текста сохраняет значения, подписи и действия целиком", async ({
  page,
}, info) => {
  const standard = info.project.name === "mobile" ? 32 : 16;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.setFontSizes", { fontSizes: { standard } });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/api/theme-demo");
  const primary = page.getByRole("textbox", { name: "Основной", exact: true });
  await expect(primary).toHaveValue("#2563EB");
  await expect(primary).toHaveCSS("font-size", standard + "px");
  await expect(page.getByText("Выберите версию")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const checkLayout = async (width: number) => {
    await page.setViewportSize({ width, height: 640 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const clipped = await page
      .locator(
        "main, main h1, main fieldset, main label, main input[type=text], main button, main p, main [id$=-placeholder], dialog[open], dialog[open] button",
      )
      .evaluateAll((elements) =>
        elements
          .filter(
            (el) =>
              el.clientWidth &&
              (el.scrollWidth > el.clientWidth + 1 ||
                (el.matches("label, button, h1") &&
                  el.scrollHeight > el.clientHeight + 1)),
          )
          .map((el) =>
            el instanceof HTMLInputElement
              ? el.value
              : el.textContent?.slice(0, 45),
          ),
      );
    expect(clipped, "Обрезанный текст на ширине " + width).toEqual([]);
  };
  for (const width of [320, 390, 740, 985, 1440, 320]) await checkLayout(width);
  await primary.fill("#124578");
  await chooseVersion(page, 2);
  await page.getByRole("button", { name: "Проверить черновик" }).click();
  await expect(page.getByText(/редакция 3/)).toBeVisible();
  await checkLayout(320);
  await page.getByRole("button", { name: reset }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await checkLayout(320);
  await page.keyboard.press("Escape");
  await showCourseMenu(page);
  await courseLink(page).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await checkLayout(320);
});

test("Список версий виден под шапкой при удвоенном размере текста", async ({
  page,
  hasTouch,
}) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/api/theme-demo");
  const field = page.getByText("Выберите версию");
  const combo = page.getByRole("combobox", {
    name: "Версия для восстановления оформления",
  });
  const options = page.getByRole("option");
  await expect(field).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const checkOptions = async () => {
    await expect(options).toHaveText([
      "Версия 2 · Весенний курс",
      "Версия 1 · Первая публикация",
    ]);
    const header = await page.getByRole("banner").boundingBox();
    for (const option of await options.all()) {
      await expect(option).toBeInViewport({ ratio: 1 });
      expect((await option.boundingBox())!.y).toBeGreaterThanOrEqual(
        header!.y + header!.height,
      );
    }
  };
  for (let tab = 0; tab < 30; tab++) {
    await page.keyboard.press("Tab");
    if (await combo.evaluate((node) => node.matches(":focus"))) break;
  }
  await expect(combo).toBeFocused();
  await expect(combo).toHaveAttribute("inputmode", "none");
  for (const key of ["ArrowDown", "ArrowDown", "ArrowUp"]) {
    await page.keyboard.press(key);
    await checkOptions();
  }
  for (const name of ["Весенний курс", "Первая публикация"]) {
    await page.keyboard.press("Enter");
    await expect(page.getByText(name, { exact: true })).toBeVisible();
    await expect(combo).toBeFocused();
    await expect(combo).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("ArrowDown");
    await checkOptions();
    if (name === "Весенний курс") await page.keyboard.press("ArrowDown");
  }
  await page.keyboard.press("Escape");
  await expect(options).toHaveCount(0);
  await expect(combo).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Проверить черновик" }),
  ).toBeFocused();
  if (hasTouch) {
    await page.goto("/api/theme-demo");
    await expect(field).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const [label, name] of [
      ["Выберите версию", "Весенний курс"],
      ["Версия 2", "Первая публикация"],
    ]) {
      const value = page.getByText(label, { exact: true });
      await value.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await value.tap();
      await expect(combo).toHaveAttribute("inputmode", "none");
      await checkOptions();
      await options.filter({ hasText: name }).tap();
      await expect(page.getByText(name, { exact: true })).toBeVisible();
      await expect(combo).toHaveAttribute("aria-expanded", "false");
    }
  }
});

for (const standard of [16, 32]) {
  test(`Настройки курса — подпись «Изменить» помещается при ${standard} px`, async ({
    page,
  }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Page.setFontSizes", { fontSizes: { standard } });
    await page.goto("/api/theme-demo");
    await page.goto("/catalog/courses/919/settings/about");
    const button = page.getByRole("button", { name: "Изменить", exact: true });
    await expect(button).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await button.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(button).toBeInViewport({ ratio: 1 });
    await expect(button).toHaveCSS("font-size", standard + "px");
    const bounds = await button.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const label = range.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      return {
        left: label.left - rect.left,
        right: rect.right - label.right,
        top: label.top - rect.top,
        bottom: rect.bottom - label.bottom,
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(bounds.overflow).toBe(0);
    expect(Math.min(bounds.left, bounds.right)).toBeGreaterThan(0);
    expect(Math.min(bounds.top, bounds.bottom)).toBeGreaterThanOrEqual(0);
  });
}

test("Подписка демо-курса требует действующую сессию и авторизацию", async ({
  request,
}) => {
  const own = "/api/organization/subscription";
  const headers = { Authorization: "Bearer theme-teacher" };
  expect((await request.get(own, { headers })).status()).toBe(401);
  const demo = await request.get("/api/theme-demo", { maxRedirects: 0 });
  expect(demo.status()).toBe(302);
  expect((await request.get(own)).status()).toBe(401);
  const unknown = { Authorization: "Bearer theme-unknown" };
  expect((await request.get(own, { headers: unknown })).status()).toBe(401);
  const subscription = await request.get(own, { headers });
  expect(subscription.status()).toBe(200);
  expect(await subscription.json()).toMatchObject({
    tenant_id: 1,
    effective_plan: "Pro",
  });
  expect((await request.put(own, { headers })).status()).toBe(405);
  const admin = "/api/admin/tenants/1/subscription";
  expect((await request.get(admin, { headers })).status()).toBe(401);

  await request.get("/api/theme-demo?mode=basic", { maxRedirects: 0 });
  const basic = await request.get(own, { headers });
  expect(await basic.json()).toMatchObject({
    effective_plan: "Default",
    features: { theme_versions: false },
  });
});
