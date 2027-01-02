import { courseTokens } from "../src/features/course-theme/tokens";
import {
  contrast,
  defaultPalette,
  readablePalette,
} from "../src/features/course-theme/palette";
import { test, expect, mockSession } from "./fixtures";

test("Скрытый акцент проверяется на итоговом фоне темы и черновика", () => {
  const theme = { palette: defaultPalette, is_default: false };
  const fresh = { ...theme, is_default: true };
  const input = { ...defaultPalette, background: "#EBEBEB" };
  const expected = {
    primary: "#2460E5",
    background: "#EBEBEB",
    accent: "#2460E5",
  };
  expect(readablePalette(input, theme)).toEqual(expected);
  expect(readablePalette(input, theme, defaultPalette)).toEqual(expected);
  const draft = { ...defaultPalette, background: "#000000", accent: "#FFFFFF" };
  const edited = { ...defaultPalette, primary: "#FFDD00" };
  expect(readablePalette(edited, fresh, draft)).toEqual({
    ...draft,
    primary: edited.primary,
  });
  const created = readablePalette(edited, fresh);
  expect(created.accent).toBe(created.primary);
  const custom = { ...input, accent: "#922255" };
  expect(readablePalette(custom, theme).accent).toBe(custom.accent);
});

test("Оформление версии действует на курс и материал", async ({ page }) => {
  await mockSession(page, 2, "versions-demo");
  await page.route("**/api/students/my-courses/820/**/comments**", (route) =>
    route.fulfill({
      json: { comments: [], total: 0, total_pages: 0, page: 1, page_size: 10 },
    }),
  );
  const root = "/catalog/courses/820";
  const marks = {
    current: [210, "#166355", "АТЛАС"],
    draft: [211, "#A23927", "АРКА"],
    archive: [212, "#73459D", "ФОРУМ"],
  } as const;
  for (const [name, [width, color, title]] of Object.entries(marks)) {
    const url =
      name === "current"
        ? "**/api/courses/820/theme/logo*"
        : "**/api/files/" + width + "/download";
    await page.route(url, (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="80" viewBox="0 0 210 80"><rect width="210" height="80" rx="16" fill="${color}"/><path fill="white" d="M14 58V34L39 17L64 34V58H52V43A13 13 0 0 0 26 43V58Z"/><text x="76" y="50" font-family="Arial" font-weight="bold" font-size="32" fill="white">${title}</text></svg>`,
      }),
    );
  }
  const themes = {
    draft: { background: "#FFE2A3", primary: "#BA4700", accent: "#AD345B" },
    archive: { background: "#142534", primary: "#85F4DF", accent: "#E8BDF6" },
    current: { background: "#E0F5EE", primary: "#166355", accent: "#126C86" },
  };
  await page.route("**/api/courses/820/theme", (route) =>
    route.fulfill({
      json: {
        course_id: 820,
        schema_version: 1,
        palette: themes.current,
        is_default: false,
        logo_file_id: marks.current[0],
        logo_url: "/api/courses/820/theme/logo?size=100#mark",
        updated_at: null,
      },
    }),
  );
  for (const endpoint of ["draft", "versions/15"]) {
    await page.route("**/api/courses/820/" + endpoint, async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      (json.content ?? json).theme = {
        schema_version: 1,
        palette: endpoint === "draft" ? themes.draft : themes.archive,
        logo_file_id: endpoint === "draft" ? marks.draft[0] : marks.archive[0],
      };
      await route.fulfill({ json });
    });
  }
  for (const [name, query, background] of [
    ["draft", "?version=draft", "rgb(255, 226, 163)"],
    ["archive", "?version=15", "rgb(20, 37, 52)"],
    ["current", "", "rgb(224, 245, 238)"],
  ] as const) {
    await page.goto(root + query);
    const main = page.getByRole("main");
    for (const view of ["course", "lesson"]) {
      const link = main.getByRole("link", { name: "Греческий храм" });
      if (view === "lesson") {
        await link.click();
        await expect(main.getByText(/Дорический, ионический/)).toBeVisible();
      } else await expect(link).toBeVisible();
      if (view === "lesson" && !query)
        await expect(main.getByText("Комментарии (0)")).toBeVisible();
      await expect(page.locator("body")).toHaveCSS(
        "background-color",
        background,
      );
      const sidebar = page.locator("aside > div").first();
      const white = "rgb(255, 255, 255)";
      if (name === "archive")
        await expect(sidebar).not.toHaveCSS("background-color", white);
      else await expect(sidebar).toHaveCSS("background-color", white);
      const home = page.locator('header a[href="/catalog/all"]').first();
      await page.evaluate(() => document.fonts.ready);
      await expect(home.getByAltText("Логотип курса")).toHaveJSProperty(
        "naturalWidth",
        marks[name][0],
      );
      await expect(home).toHaveAccessibleName("Лотос — перейти в каталог");
      if (name === "current")
        await expect(home.getByAltText("Логотип курса")).toHaveAttribute(
          "src",
          /logo\?size=100&v=210#mark$/,
        );
      await expect(home.getByAltText("Лотос")).toHaveCount(0);
      await expect(main.getByAltText("Логотип курса")).toHaveCount(0);
      await expect(main.getByText("Обзор", { exact: true })).toHaveCount(0);
      if (view === "course") {
        await expect(
          main.getByRole("heading", { name: "История архитектуры" }),
        ).toBeVisible();
        await expect(
          main.getByText("От античности до модернизма"),
        ).toBeVisible();
      }
      if (process.env.EVIDENCE)
        await page.screenshot({
          path:
            process.env.EVIDENCE +
            "/" +
            [name, view, page.viewportSize()!.width].join("-") +
            ".png",
          fullPage: true,
          animations: "disabled",
        });

      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(page.viewportSize()!.width);
    }
  }
});

test("Редактор применяет автоконтраст, сохранение и сброс ко всей странице", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  const body = page.locator("body");
  const standard = "rgb(240, 242, 245)";
  await expect(body).toHaveCSS("background-color", standard);
  await page.getByLabel("Фон", { exact: true }).fill("#172132");
  await page.getByLabel("Основной", { exact: true }).fill("#172132");
  await expect(body).toHaveCSS("background-color", "rgb(23, 33, 50)");
  const save = page.getByRole("button", { name: "Сохранить оформление" });
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByText("Оформление сохранено.")).toBeVisible();
  await page.reload();
  await expect(body).toHaveCSS("background-color", "rgb(23, 33, 50)");
  await page.evaluate(() => document.fonts.ready);
  async function capture(name: string) {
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
        fullPage: name === "editor",
        animations: "disabled",
      });
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await capture("editor");
  await page
    .getByRole("button", { name: "Сбросить тему", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Сбросить тему?" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".bg-white").first()).not.toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await capture("modal");
  const reset = dialog.getByRole("button", { name: "Сбросить", exact: true });
  await expect(reset).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(reset).toHaveCSS("background-color", "rgb(199, 35, 35)");
  await reset.click();
  await expect(page.getByText("Оформление сброшено.")).toBeVisible();
  await expect(body).toHaveCSS("background-color", standard);
});

test("Общие разделы используют опубликованную тему, каталог возвращает стандартную", async ({
  page,
}) => {
  await page.route("**/api/courses/*/theme", (route) =>
    route.fulfill({
      json: {
        course_id: Number(route.request().url().split("/").at(-2)),
        schema_version: 1,
        is_default: false,
        logo_file_id: null,
        logo_url: null,
        updated_at: null,
        palette: {
          background: "#F6E7FF",
          primary: "#633181",
          accent: "#973055",
        },
      },
    }),
  );
  const body = page.locator("body");
  async function check(name: string) {
    await expect(body).toHaveCSS("background-color", "rgb(246, 231, 255)");
    await page.evaluate(() => document.fonts.ready);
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
  await page.goto("/api/journal-demo");
  await expect(page.getByRole("button", { name: "Экспорт CSV" })).toBeVisible();
  await check("journal");
  await page.goto("/api/bank-demo");
  await expect(page.getByRole("checkbox").first()).toBeVisible();
  await check("bank");
  await mockSession(page, 2, "documents-teacher");
  await page.route("**/api/posts/**", (route) =>
    route.fulfill({ json: { posts: [], total: 0, total_pages: 0 } }),
  );
  await page.goto("/catalog/courses/42/announcements");
  await expect(
    page.getByRole("main").getByRole("heading").first(),
  ).toBeVisible();
  await check("announcements");
  await page.locator('header a[href="/catalog/all"]').first().click();
  await expect(page).toHaveURL(/\/catalog\/all/);
  await expect(body).toHaveCSS("background-color", "rgb(240, 242, 245)");
});

test("Штатные палитры не переопределяют дизайн-систему", () => {
  for (const palette of [
    { primary: "#1d4ed8", background: "#ffffff", accent: "#7e22ce" },
    { primary: "#2563EB", background: "#F0F2F5", accent: "#2563EB" },
  ])
    expect(courseTokens(palette)).toEqual({});
  expect(
    courseTokens({
      primary: "#166355",
      background: "#E0F5EE",
      accent: "#126C86",
    }),
  ).toEqual({
    primary: "#166355",
    "primary-hover": "#125146",
    "primary-pressed": "#0e3f36",
    "base-gray": "#E0F5EE",
  });
});

test("У почти чёрной кнопки различимы наведение и нажатие", () => {
  const background = "#F0F2F5";
  const tokens = courseTokens({
    background,
    primary: "#020101",
    accent: "#020101",
  });
  const hover = tokens["primary-hover"];
  const pressed = tokens["primary-pressed"];
  expect(contrast(tokens.primary, hover)).toBeGreaterThan(1.2);
  expect(contrast(hover, pressed)).toBeGreaterThan(1.2);
  for (const fill of [hover, pressed])
    expect(contrast(fill, background)).toBeGreaterThanOrEqual(4.5);
});

test("Текст и состояния кнопок читаются на светлых, тёмных и пограничных фонах", () => {
  for (const background of [
    "#FFFFFF",
    "#000000",
    "#757575",
    "#767676",
    "#777777",
    "#FFE2A3",
    "#142534",
    "#FF00FF",
  ]) {
    const tokens = courseTokens({
      background,
      primary: background,
      accent: "#787878",
    });
    expect(
      courseTokens({ background, primary: background, accent: "#AABBCC" }),
    ).toEqual(tokens);
    if (background === "#FFFFFF" || background === "#FFE2A3") {
      expect(contrast(tokens.primary, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(tokens.primary, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
      continue;
    }
    for (const surface of [
      "base-gray",
      "white",
      "base-raised",
      "base-sunken",
      "primary-subtitle",
      "border-disabled",
      "status-error",
      "status-warning",
      "status-success",
    ] as const) {
      for (const text of [
        "primary",
        "primary-hover",
        "link",
        "black",
        "dark-gray",
        "red",
        "green",
        "yellow",
      ] as const) {
        expect(
          contrast(tokens[text], tokens[surface]),
          [background, surface, text].join(" "),
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const fill of [
      "primary",
      "primary-hover",
      "primary-pressed",
    ] as const) {
      expect(
        contrast(tokens[fill], tokens["course-on-fill"]),
      ).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("В тёмной теме панель плеера сохраняет контраст белых значков и таймера", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.route("**/api/courses/717/theme", (route) =>
    route.fulfill({
      json: {
        course_id: 717,
        schema_version: 1,
        is_default: false,
        logo_file_id: null,
        logo_url: null,
        updated_at: null,
        palette: {
          background: "#142534",
          primary: "#85F4DF",
          accent: "#E8BDF6",
        },
      },
    }),
  );
  await page.goto("/catalog/courses/717/71/702");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(20, 37, 52)",
  );
  const player = page.locator("media-controller");
  await expect(player.getByRole("timer")).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  );
  const bars = player.locator("media-control-bar");
  await expect(bars).toHaveCount(2);
  for (const bar of await bars.all())
    await expect(bar).toHaveCSS("background-color", "rgb(0, 0, 0)");
});
