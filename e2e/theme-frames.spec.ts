import { test, expect, mockSession, openCourseSections } from "./fixtures";
import { writeFileSync } from "node:fs";

type Frame = {
  time: number;
  bg: string;
  content: boolean;
  path: string;
  header: boolean;
  pending: boolean;
  surface: string;
  logo: string;
};
declare global {
  interface Window {
    courseFrames: Frame[];
  }
}

test("Первый кадр курса и переходы при медленном оформлении", async ({
  page,
}) => {
  await mockSession(page, 2, "versions-demo");
  const width = page.viewportSize()!.width;
  const root = "/catalog/courses/820";
  const current = "rgb(20, 37, 52)";
  const draft = "rgb(255, 226, 163)";
  const archive = "rgb(224, 245, 238)";
  const standard = "rgb(240, 242, 245)";
  const evidence = process.env.EVIDENCE;
  const delay = () => new Promise((resolve) => setTimeout(resolve, 550));
  let failure = false;
  for (const [path, width] of [
    ["courses/820/theme/logo*", 210],
    ["files/211/download", 211],
    ["files/212/download", 212],
  ] as const) {
    await page.route("**/api/" + path, async (route) => {
      await delay();
      await route.fulfill({
        contentType: "image/svg+xml",
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="40"><rect width="100%" height="100%"/></svg>`,
      });
    });
  }
  await page.route("**/api/courses/820/theme", async (route) => {
    await delay();
    if (failure) return route.fulfill({ status: 503, json: {} });
    await route.fulfill({
      json: {
        course_id: 820,
        schema_version: 1,
        updated_at: null,
        is_default: false,
        logo_url: "/api/courses/820/theme/logo",
        logo_file_id: 210,
        palette: {
          background: "#142534",
          primary: "#85F4DF",
          accent: "#E8BDF6",
        },
      },
    });
  });
  for (const endpoint of ["draft", "versions/15"]) {
    await page.route("**/api/courses/820/" + endpoint, async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      (json.content ?? json).theme = {
        schema_version: 1,
        logo_file_id: endpoint === "draft" ? 211 : 212,
        palette: {
          background: endpoint === "draft" ? "#FFE2A3" : "#E0F5EE",
          primary: "#124C37",
          accent: "#922255",
        },
      };
      await delay();
      await route.fulfill({ json });
    });
  }
  await page.route("**/api/students/my-courses/820/**/comments**", (route) =>
    route.fulfill({
      json: { comments: [], total: 0, total_pages: 0, page: 1, page_size: 10 },
    }),
  );
  await page.addInitScript(() => {
    window.courseFrames = [];
    function tick() {
      if (document.body) {
        const main = document.querySelector("main");
        const content = !!main
          ?.querySelector("h1,h2,h3,[data-course-module],form")
          ?.getClientRects().length;
        const header = document.querySelector("header");
        const img = header?.querySelector<HTMLImageElement>(
          'a[href="/catalog/all"] img',
        );
        window.courseFrames.push({
          surface: header ? getComputedStyle(header).backgroundColor : "",
          logo: img?.checkVisibility({
            visibilityProperty: true,
            opacityProperty: true,
          })
            ? img.alt === "Лотос"
              ? "Лотос"
              : String(img.naturalWidth)
            : "",
          pending: !!header?.querySelector("[data-course-pending]"),
          header: !!header?.getClientRects().length,
          time: Math.round(performance.now()),
          bg: getComputedStyle(document.body).backgroundColor,
          content,
          path: location.pathname + location.search,
        });
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
  const main = page.getByRole("main");
  const lesson = main.getByRole("link", { name: "Греческий храм" });
  const logos = new Map([
    [current, "210"],
    [draft, "211"],
    [archive, "212"],
    [standard, "Лотос"],
  ]);
  const frames = async (name: string, color: string, continuous = false) => {
    await expect(page.locator("body")).toHaveCSS("background-color", color);
    const logo = logos.get(color)!;
    await expect(
      page
        .locator("header")
        .getByAltText(logo === "Лотос" ? logo : "Логотип курса"),
    ).toBeVisible();
    await page.evaluate(
      () =>
        new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
    const samples = await page.evaluate(() => window.courseFrames.splice(0));
    const surface = samples.at(-1)!.surface;
    const errors = samples.filter((s) => {
      if (name === "switch" && !s.path.includes("version=draft"))
        return s.bg !== current || s.logo !== logos.get(current);
      if (!continuous && s.pending)
        return (
          s.content ||
          !!s.logo ||
          s.bg !== standard ||
          s.surface !== "rgb(255, 255, 255)"
        );
      return (
        s.bg !== color ||
        s.surface !== surface ||
        ((continuous || !!s.logo) && s.logo !== logo)
      );
    });
    console.log(name, samples.length, "frames", errors.length, "wrong", [
      ...new Set(samples.map((s) => s.bg)),
    ]);
    if (evidence)
      writeFileSync(
        evidence + "/" + name + "-" + width + ".json",
        JSON.stringify(samples, null, 2),
      );
    expect.soft(samples.at(-1)?.logo, name).toBe(logo);
    expect.soft(errors.length, name).toBe(0);
    if (name === "initial" || name === "reload") {
      expect(samples.some((s) => s.header && !s.content)).toBeTruthy();
      expect(samples.find((s) => s.content)?.bg).toBe(current);
    }
  };
  await page.goto(root, { waitUntil: "domcontentloaded" });
  await expect(main.getByText("Загружаем курс…")).toBeVisible();
  await expect(page.locator("header")).toBeVisible();
  if (evidence)
    await page.screenshot({
      path: evidence + "/loading-" + width + ".png",
      animations: "disabled",
    });
  await expect(lesson).toBeVisible();
  if (evidence)
    await page.screenshot({
      path: evidence + "/course-" + width + ".png",
      animations: "disabled",
    });
  await frames("initial", current);
  await page.reload();
  await expect(lesson).toBeVisible();
  await frames("reload", current);
  await lesson.click();
  await expect(main.getByText(/Дорический, ионический/)).toBeVisible();
  await frames("lesson", current, true);
  await page.goBack();
  await expect(lesson).toBeVisible();
  await frames("back", current, true);
  const sidebar = page.getByRole("complementary");
  async function settings() {
    await openCourseSections(page);
    await sidebar
      .getByRole("link", { name: "Настройки курса", exact: true })
      .click();
    await expect(main.getByRole("link", { name: "Оформление" })).toBeVisible();
  }
  await settings();
  await frames("settings", current, true);
  async function select(name: RegExp) {
    await sidebar
      .getByRole("combobox", { name: "Версия курса" })
      .press("ArrowDown");
    await page.getByRole("option", { name }).click();
  }
  await select(/^Черновик/);
  await expect(page).toHaveURL(root + "/settings/about?version=draft");
  await expect(page.locator("body")).toHaveCSS("background-color", draft);
  await frames("switch", draft);
  await main.getByRole("link", { name: "Оформление" }).click();
  await expect(main.getByLabel("Основной", { exact: true })).toBeVisible();
  await frames("draft-theme", draft, true);
  await openCourseSections(page);
  await sidebar.getByRole("link", { name: "О курсе", exact: true }).click();
  await expect(lesson).toBeVisible();
  await frames("draft-course", draft, true);
  await lesson.click();
  await expect(main.getByText(/Дорический, ионический/)).toBeVisible();
  await frames("draft-lesson", draft, true);
  await page.goBack();
  await expect(lesson).toBeVisible();
  await frames("draft-back", draft, true);
  await page.goto(root + "?version=15");
  await expect(lesson).toBeVisible();
  await frames("archive", archive);
  await lesson.click();
  await expect(main.getByText(/Дорический, ионический/)).toBeVisible();
  await frames("archive-lesson", archive, true);
  await page.context().clearCookies();
  await page.evaluate(() => window.dispatchEvent(new Event("lotos:logout")));
  await expect(page.locator("header").getByAltText("Лотос")).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("background-color", standard);
  await mockSession(page, 2, "versions-demo");
  failure = true;
  const failedResponse = page.waitForResponse("**/api/courses/820/theme");
  await page.goto(root);
  await expect(lesson).toBeVisible();
  await failedResponse;
  await frames("failure", standard);
});

test("Поздний ответ темы не возвращает цвета и логотип после выхода", async ({
  page,
}) => {
  await mockSession(page, 2, "versions-demo");
  let release!: () => void;
  const delayed = new Promise<void>((r) => {
    release = r;
  });
  let requested = false;
  await page.route("**/api/courses/820/theme", async (route) => {
    if (!route.request().headers().authorization)
      return route.fulfill({ status: 403, json: {} });
    requested = true;
    await delayed;
    await route.fulfill({
      json: {
        course_id: 820,
        schema_version: 1,
        is_default: false,
        updated_at: null,
        logo_file_id: 71,
        logo_url: "/logo.svg",
        palette: {
          background: "#142534",
          primary: "#85F4DF",
          accent: "#E8BDF6",
        },
      },
    });
  });
  await page.goto("/catalog/courses/820");
  await expect.poll(() => requested).toBe(true);
  await page.context().clearCookies();
  await page.evaluate(() => window.dispatchEvent(new Event("lotos:logout")));
  release();
  await expect(
    page
      .getByRole("main")
      .getByRole("heading", { name: "История архитектуры" }),
  ).toBeVisible();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(240, 242, 245)",
  );
  await expect(page.locator("header").getByAltText("Лотос")).toBeVisible();
  await expect(page.getByAltText("Логотип курса")).toHaveCount(0);
});

test("После восстановления текущий курс сразу получает новую палитру и логотип", async ({
  page,
}) => {
  // Keep the old theme fresh even on a slow CI worker.
  await page.clock.setFixedTime(new Date());
  await mockSession(page, 3, "versions-demo");
  let restored = false;
  await page.route("**/api/courses/820/theme", (route) =>
    route.fulfill({
      json: {
        course_id: 820,
        schema_version: 1,
        is_default: false,
        palette: {
          background: restored ? "#142534" : "#E0F5EE",
          primary: "#166355",
          accent: "#126C86",
        },
        logo_file_id: restored ? 72 : 71,
        logo_url: "/api/courses/820/theme/logo",
        updated_at: null,
      },
    }),
  );
  await page.route("**/api/courses/820/theme/logo*", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="40"/>',
    }),
  );
  await page.route("**/api/courses/820/versions/15/restore", (route) => {
    restored = true;
    return route.fulfill({ status: 201, json: { number: 3 } });
  });

  const picker = page.getByRole("combobox", { name: "Версия курса" });
  const logo = page.locator("header").getByAltText("Логотип курса");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/catalog/courses/820");
  await expect(logo).toHaveAttribute("src", /logo\?v=71$/);
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(224, 245, 238)",
  );
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: /Версия 2/ }).click();
  await button("Восстановить версию 2").click();
  await button("Восстановить и опубликовать").click();
  await expect(page.getByText("Опубликована версия 3.")).toBeVisible();
  await picker.press("ArrowDown");
  await page.getByRole("option", { name: "Текущий курс" }).click();
  await expect(logo).toHaveAttribute("src", /logo\?v=72$/);
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(20, 37, 52)",
  );
});

test("Белый фон курса не сливается с карточками и навигацией", async ({
  page,
}) => {
  test.skip(page.viewportSize()!.width < 985, "Боковая панель на десктопе");
  await mockSession(page, 2, "versions-demo");
  const white = "rgb(255, 255, 255)";
  for (const [background, canvas] of [
    ["#FFFFFF", white],
    ["#FAFBFF", "rgb(250, 251, 255)"],
  ]) {
    await page.route(
      "**/api/courses/820/theme",
      (route) =>
        route.fulfill({
          json: {
            course_id: 820,
            schema_version: 1,
            is_default: false,
            updated_at: null,
            logo_file_id: null,
            logo_url: null,
            palette: { background, primary: "#2563EB", accent: "#FF00FF" },
          },
        }),
      { times: 1 },
    );
    await page.goto("/catalog/courses/820");
    await expect(
      page.getByRole("link", { name: "Греческий храм" }),
    ).toBeVisible();
    await expect(page.locator("[data-course-pending]")).toHaveCount(0);
    await expect(page.locator("body")).toHaveCSS("background-color", canvas);
    for (const selector of [
      "main .bg-white",
      "main ul:has([data-course-module])",
    ]) {
      const card = page.locator(selector).first();
      await expect(card).toHaveCSS("outline-width", "1px");
      await expect(card).toHaveCSS("outline-color", "rgb(209, 209, 209)");
    }
    for (const selector of [
      "main .bg-white",
      "[data-course-module]",
      "header",
      "aside > div",
      "aside .text-field",
    ])
      await expect(page.locator(selector).first()).toHaveCSS(
        "background-color",
        white,
      );
  }
});
