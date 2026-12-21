import { test, expect, mockSession } from "./fixtures";
const path = "/catalog/courses/919/settings/theme";
const endpoint = "**/api/courses/919/theme";
const save = "Сохранить оформление";

test("Контраст, логотип, публикация и сброс", async ({ page }) => {
  await page.goto("/api/theme-demo");
  const primary = page.getByRole("textbox", { name: "Основной", exact: true });
  const button = page.getByRole("button", { name: save });
  await expect(primary).toHaveValue("#1D4ED8");
  await expect(button).toBeDisabled();
  await primary.fill("#FFFFFF");
  await expect(page.getByText(/Контраст с фоном/)).toBeVisible();
  await expect(button).toBeDisabled();
  await primary.fill("#124578");
  await page.getByText("← К курсу").click();
  await page.getByRole("alertdialog").getByText("Отмена").click();
  await page.getByLabel("Выбрать логотип").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  const request = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().endsWith("/919/theme"),
  );
  await button.click();
  expect((await request).postDataJSON()).toEqual({
    schema_version: 1,
    palette: { primary: "#124578", background: "#FFFFFF", accent: "#7E22CE" },
    logo_file_id: 33,
  });
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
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
    await expect(heading).toHaveCSS("color", "rgb(18, 69, 120)");
    await expect(student.getByAltText("Логотип курса")).toHaveJSProperty(
      "naturalWidth",
      1,
    );
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", { name: "Вернуть стандартную тему" })
      .click();
    await expect(primary).toHaveValue("#1D4ED8");
    await expect(page.getByAltText("Логотип курса")).toHaveCount(0);
    const refreshed = student.waitForResponse(endpoint);
    await student.reload();
    expect((await (await refreshed).json()).is_default).toBe(true);
    await expect(student.getByAltText("Логотип курса")).toHaveCount(0);
    await expect(heading).not.toHaveCSS("color", "rgb(18, 69, 120)");
  } finally {
    await student.close();
  }
});
test("Восстановление только в черновик с повторной проверкой после конфликта", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  await page.getByLabel("Версия курса").selectOption("17");
  const check = page.getByRole("button", { name: "Проверить черновик" });
  const restore = page.getByRole("button", { name: "Восстановить в черновик" });
  await check.click();
  const route = "**/api/courses/919/versions/17/restore-theme";
  const root = "/api/courses/919";
  const concurrent = await page.request.post(
    root + "/versions/12/restore-theme",
    { data: { expected_revision: 3 } },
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
    (await (await page.request.get(root + "/draft")).json()).content.theme
      .palette.primary,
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
  const field = page.getByRole("textbox", { name: "Акцент", exact: true });
  await field.fill("#112233");
  await page.getByRole("button", { name: save }).click();
  await expect(page.getByText(/Недостаточно прав/)).toBeVisible();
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
  await expect(page.getByLabel("Версия курса")).toHaveCount(0);
});
test("Оформление видно на странице курса", async ({ page }) => {
  await page.goto("/api/theme-demo");
  await page
    .getByRole("textbox", { name: "Основной", exact: true })
    .fill("#123456");
  await page.getByRole("button", { name: save }).click();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  await page.getByText("← К курсу").click();
  await expect(
    page
      .locator("main")
      .getByText("Основы композиции", { exact: true })
      .first(),
  ).toHaveCSS("color", "rgb(18, 52, 86)");
});
test("Повреждённый логотип не загружается", async ({ page }) => {
  await page.goto("/api/theme-demo");
  await page.getByLabel("Выбрать логотип").setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("bad"),
  });
  await expect(page.getByText(/исправное изображение/)).toBeVisible();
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
      : r.fulfill({ json: { revision: 1 } });
  });
  await page.goto("/api/theme-demo");
  await page.getByLabel("Версия курса").selectOption("12");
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
  const field = page.getByRole("textbox", { name: "Акцент", exact: true });
  await field.fill("#112233");
  await page.getByRole("button", { name: save }).click();
  await expect(page.getByText(/Нет прав на использование/)).toBeVisible();
  await expect(field).toHaveValue("#112233");
  await expect(page.getByAltText("Логотип курса")).toBeVisible();
});
test("Клавиатурный фокус и переход по истории", async ({ page }) => {
  await page.goto("/api/theme-demo");
  const select = page.getByLabel("Версия курса");
  await select.selectOption("17");
  await select.focus();
  await page.keyboard.press("Tab");
  const check = page.getByRole("button", { name: "Проверить черновик" });
  await expect(check).toBeFocused();
  await expect(check).toHaveCSS("outline-style", "solid");
  await expect(check).toHaveCSS("outline-width", "2px");
  await test
    .info()
    .attach("keyboard-focus", {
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
  await page.getByText("← К курсу").click();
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
  await page.getByLabel("Версия курса").selectOption("12");
  await page.getByRole("button", { name: "Проверить черновик" }).click();
  await expect(page.getByText(/Не удалось выполнить запрос/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Открыть черновик" }),
  ).toHaveCount(0);
});
