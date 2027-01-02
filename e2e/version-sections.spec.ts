import { test, expect, mockSession, openCourseSections } from "./fixtures";

const root = "/catalog/courses/820";
test("Выбор версии остаётся в разделах курса и при возврате к уроку", async ({
  page,
}) => {
  await mockSession(page, 2, "versions-demo");
  const sidebar = page.getByRole("complementary");
  const picker = sidebar.getByRole("combobox", { name: "Версия курса" });
  const main = page.getByRole("main");
  const body = page.locator("body");
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" && r.url().includes("/api/")) writes.push(r.url());
  });
  const palette = {
    primary: "#124C37",
    background: "#E1FFE3",
    accent: "#922255",
  };
  const draft = await (
    await page.request.get("/api/courses/820/draft", {
      headers: { Authorization: "Bearer versions-demo" },
    })
  ).json();
  const home = page.locator('header a[href="/catalog/all"]');
  for (const [id, label] of [
    [201, "ПРОЕКТ"],
    [202, "АРХИВ"],
  ] as const) {
    await page.route("**/api/files/" + id + "/download", (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${id}" height="80"><text x="0" y="54" font-family="Arial" font-size="42" fill="#144F42">${label}</text></svg>`,
      }),
    );
  }
  draft.content.title = "Проект курса";
  draft.content.theme = { schema_version: 1, logo_file_id: 201, palette };
  await page.route("**/api/courses/820/draft", (route) => {
    if (route.request().method() === "PUT") {
      const data = route.request().postDataJSON();
      expect(data.expected_revision).toBe(draft.revision);
      expect(data.content.modules).toEqual(draft.content.modules);
      draft.content = data.content;
      draft.revision++;
    }
    return route.fulfill({ json: draft });
  });
  await page.route("**/api/courses/820/versions/15", (route) =>
    route.fulfill({
      json: {
        ...draft.content,
        title: "Ранняя редакция",
        theme: {
          schema_version: 1,
          logo_file_id: 202,
          palette: { ...palette, background: "#FFE1F2" },
        },
      },
    }),
  );
  await page.route("**/api/courses/820/journal/sessions**", (route) =>
    route.fulfill({ json: { items: [], page: 1, total_pages: 0, total: 0 } }),
  );
  await page.route("**/api/courses/820/question-bank**", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route("**/api/posts/**", (route) =>
    route.fulfill({ json: { posts: [], total: 0, total_pages: 0 } }),
  );
  async function section(name: string) {
    await openCourseSections(page);
    await sidebar.getByRole("link", { name, exact: true }).click();
    await expect(sidebar.locator('a[aria-current="page"]')).toHaveText(name);
  }
  async function choose(name: RegExp) {
    await picker.press("ArrowDown");
    await page.getByRole("option", { name }).click();
  }
  async function shot(name: string) {
    await expect(home.getByAltText("Логотип курса")).toHaveJSProperty(
      "naturalWidth",
      name === "archive-about" ? 202 : 201,
    );
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(page.viewportSize()!.width);
    if (process.env.EVIDENCE)
      await page.screenshot({
        path:
          process.env.EVIDENCE +
          "/" +
          name +
          "-" +
          page.viewportSize()!.width +
          ".png",
        animations: "disabled",
      });
  }
  await page.goto(root + "?version=15");
  await expect(sidebar.getByRole("heading")).toHaveText("Ранняя редакция");
  await section("Настройки курса");
  await expect(page).toHaveURL(root + "/settings/about?version=15", {
    timeout: 3000,
  });
  await expect(
    main.getByText("Ранняя редакция", { exact: true }),
  ).toBeVisible();
  await expect(main.getByLabel("Название курса", { exact: true })).toHaveCount(
    0,
  );
  await expect(body).toHaveCSS("background-color", "rgb(255, 225, 242)");
  await shot("archive-about");
  await section("Банк вопросов");
  await expect(
    main.getByRole("button", { name: "Создать с ИИ" }),
  ).toBeDisabled();
  await expect(
    main.getByRole("button", { name: "Новый вопрос" }),
  ).toBeEnabled();
  await section("Настройки курса");
  await main.getByRole("link", { name: "Оформление" }).click();
  await expect(page).toHaveURL(root + "/settings/theme?version=15");
  await expect(
    main.getByText("Ранняя редакция", { exact: true }),
  ).toBeVisible();
  await expect(
    main.getByRole("button", { name: /Сохранить|Сбросить/ }),
  ).toHaveCount(0);
  await page.reload();
  await expect(sidebar.getByRole("heading")).toHaveText("Ранняя редакция");
  await choose(/^Черновик/);
  await expect(page).toHaveURL(root + "/settings/theme?version=draft");
  await expect(body).toHaveCSS("background-color", "rgb(225, 255, 227)");
  await page.goBack();
  await expect(sidebar.getByRole("heading")).toHaveText("Ранняя редакция");
  await page.goForward();
  await expect(sidebar.getByRole("heading")).toHaveText("Проект курса");
  await shot("draft-theme");
  expect(writes).toEqual([]);
  await main.getByLabel("Основной", { exact: true }).fill("#331177");
  await main.getByRole("button", { name: "Сохранить в черновик" }).click();
  await expect(
    main.getByText(/Оформление сохранено в черновике/),
  ).toBeVisible();
  expect(draft.content.theme.palette.primary).toBe("#331177");
  expect(draft.content.theme.palette.accent).toBe("#922255");
  await main.getByRole("link", { name: "Основные" }).click();
  await expect(page).toHaveURL(root + "/settings/about?version=draft");
  const title = main.getByLabel("Название курса", { exact: true });
  await expect(title).toHaveValue("Проект курса");
  await title.fill("Новая редакция");
  await main.getByRole("button", { name: "Сохранить в черновик" }).click();
  await expect(sidebar.getByRole("heading")).toHaveText("Новая редакция");
  expect(writes.map((url) => new URL(url).pathname)).toEqual([
    "/api/courses/820/draft",
    "/api/courses/820/draft",
  ]);
  for (const [label, path] of [
    ["Журнал курса", "/catalog/journal/820"],
    ["Банк вопросов", "/catalog/bank/820"],
    ["Объявления", root + "/announcements"],
    ["О курсе", root],
  ]) {
    await section(label);
    await expect(page).toHaveURL(path + "?version=draft");
    await expect(sidebar.getByRole("heading")).toHaveText("Новая редакция");
    await expect(body).toHaveCSS("background-color", "rgb(225, 255, 227)");
    await shot(path.split("/").at(-2) + "-" + path.split("/").at(-1));
  }
  await main.getByRole("link", { name: "Греческий храм" }).click();
  await expect(page).toHaveURL(root + "/42/63?version=draft");
  await page.goto(
    root + "/settings/about?teachers_q=test&version=15&students_p=2",
  );
  await main.getByRole("link", { name: "Оформление" }).click();
  await expect(page).toHaveURL(
    root + "/settings/theme?teachers_q=test&version=15&students_p=2",
  );
  await section("О курсе");
  await main.getByRole("link", { name: "Греческий храм" }).click();
  await expect(page).toHaveURL(
    root + "/42/63?teachers_q=test&version=15&students_p=2",
  );
  await page.getByRole("link", { name: "Вернуться к курсу" }).click();
  await expect(page).toHaveURL(
    root + "?teachers_q=test&version=15&students_p=2",
  );
  await section("Настройки курса");
  await choose(/^Текущий курс/);
  await expect(page).toHaveURL(
    root + "/settings/about?teachers_q=test&students_p=2",
  );
  await expect(sidebar.getByRole("heading")).toHaveText("История архитектуры");
  await expect(body).toHaveCSS("background-color", "rgb(240, 242, 245)");
  await expect(home.getByAltText("Лотос")).toBeVisible();
});

test("Конфликт черновика не меняет опубликованный курс и не переносит ввод в архив", async ({
  page,
}) => {
  await mockSession(page, 3, "versions-demo");
  const writes: string[] = [];
  await page.route("**/api/courses/820/draft", (route) => {
    if (route.request().method() === "GET") return route.continue();
    writes.push(route.request().url());
    return route.fulfill({
      status: 409,
      json: { detail: "The draft changed" },
    });
  });
  await page.goto(root + "/settings/about?version=draft");
  const field = page.getByLabel("Название курса", { exact: true });
  await field.fill("Не сохранено");
  await page.getByRole("button", { name: "Сохранить в черновик" }).click();
  await expect(page.getByText(/Черновик изменился/)).toBeVisible();
  await expect(field).toHaveValue("Не сохранено");
  await page.getByRole("combobox", { name: "Версия курса" }).press("ArrowDown");
  await page.getByRole("option", { name: /Версия 2/ }).click();
  await page.getByRole("alertdialog").getByText("Не сохранять").click();
  await expect(page).toHaveURL(root + "/settings/about?version=15");
  await expect(page.getByText(/Архивная версия/)).toBeVisible();
  await expect(field).toHaveCount(0);
  await expect(page.getByText("Не сохранено")).toHaveCount(0);
  expect(writes).toHaveLength(1);
  await page.goto(root + "/settings/theme?version=14");
  await expect(page.getByText(/Версия недоступна/)).toBeVisible();
  await expect(page.getByLabel("Основной", { exact: true })).toHaveCount(0);
  await page.goto("/catalog/courses/819/settings/about");
  await expect(page.getByText("Текущий курс", { exact: true })).toBeVisible();
  await expect(field).toHaveValue("История архитектуры");
});

test("Ученик не запрашивает снимок и не переносит version из объявлений", async ({
  page,
}) => {
  await mockSession(page, 1);
  const reads: string[] = [];
  page.on("request", (req) => {
    if (/\/api\/courses\/42\/(draft|versions)/.test(req.url()))
      reads.push(req.url());
  });
  await page.route("**/api/posts/**", (route) =>
    route.fulfill({ json: { posts: [], total: 0, total_pages: 0 } }),
  );
  await page.goto("/catalog/courses/42/announcements?version=draft");
  await openCourseSections(page);
  await expect(
    page.getByRole("link", { name: "О курсе", exact: true }),
  ).toHaveAttribute("href", "/catalog/courses/42");
  await expect(
    page.getByRole("combobox", { name: "Версия курса" }),
  ).toHaveCount(0);
  expect(reads).toEqual([]);
});

test("При отказе в доступе к общему разделу возврат сохраняет версию преподавателя", async ({
  page,
}) => {
  await mockSession(page, 2, "versions-demo");
  const query = "?teachers_q=abc&version=15";
  const back = page.getByRole("link", { name: /К курсу/ });
  for (const [section, endpoint] of [
    ["journal", "journal/sessions"],
    ["bank", "question-bank"],
  ]) {
    await page.route("**/api/courses/820/" + endpoint + "**", (route) =>
      route.fulfill({ status: 403, json: { detail: "Запрещено" } }),
    );
    await page.goto("/catalog/" + section + "/820" + query);
    await expect(back).toHaveAttribute("href", root + query);
    await back.click();
    await expect(page).toHaveURL(root + query);
    await expect(page.getByText("Версия 2", { exact: true })).toBeVisible();
  }
  await mockSession(page, 1);
  await page.goto("/catalog/journal/820" + query);
  await expect(back).toHaveAttribute("href", root);
});
