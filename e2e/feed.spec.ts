import { test, expect, mockSession } from "./fixtures";
const stamp = "2026-12-20T10:00:00Z";
const post = {
  id: 1,
  title: "Консультация",
  body: "В аудитории 314",
  author_id: 8,
  author_name: "Анна Орлова",
  audience: "course",
  course_id: 7 as number | null,
  published_at: stamp,
  created_at: stamp,
  updated_at: stamp,
};
async function selectPhysics(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "По курсам" }).click();
  await page.getByRole("combobox", { name: "Курс" }).click();
  await page.getByRole("option", { name: "Физика" }).click();
}
async function feedSession(
  page: import("@playwright/test").Page,
  role: 1 | 2 | 3,
) {
  await mockSession(
    page,
    role,
    ["", "access_token-test", "documents-teacher", "documents-admin"][role],
  );
  const paths = {
    1: "/api/students/my-courses",
    2: "/api/teacher/courses",
    3: "/api/students/courses",
  };
  await page.route(
    /\/api\/(teacher\/courses|students\/(my-)?courses)\?/,
    (route) => {
      expect(new URL(route.request().url()).pathname).toBe(paths[role]);
      return route.fulfill({
        json: { courses: [{ id: 7, title: "Физика" }], total_pages: 1 },
      });
    },
  );
}
const adminUrl = "/admin/announcements";
const courseUrl = "/catalog/courses/42/announcements";

test("Администратор переходит к объявлениям из управления", async ({
  page,
}) => {
  await feedSession(page, 3);
  await page.route("**/api/posts/**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("audience")).toBe("global");
    expect(params.has("course_id")).toBe(false);
    return route.fulfill({
      json: {
        posts: [{ ...post, audience: "global", course_id: null }],
        total: 1,
        total_pages: 1,
      },
    });
  });
  await page.goto("/admin");
  const nav = page.getByRole("navigation", { name: "Управление" });
  const link = nav.getByRole("link", { name: "Объявления" });
  await expect(link).toHaveAttribute("href", adminUrl);
  await link.click();
  await expect(page).toHaveURL(adminUrl);
  await expect(link).toHaveAttribute("aria-current", "page");
  await expect(page.getByText(post.body)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Создать", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    page.viewportSize()!.width,
  );
  if (process.env.ANN_PROOF)
    await page.screenshot({
      path:
        process.env.ANN_PROOF + "/admin-" + page.viewportSize()!.width + ".png",
      fullPage: true,
    });
});

test.describe("Серверный доступ к объявлениям организации", () => {
  test.use({ javaScriptEnabled: false });
  for (const role of [1, 2] as const) {
    test(
      "Подмена cookie не открывает управление для роли " + role,
      async ({ page, context, baseURL }) => {
        await feedSession(page, role);
        await context.addCookies([{ name: "role", value: "3", url: baseURL! }]);
        await page.goto(adminUrl);
        await expect(page).toHaveURL(/\/catalog\/all$/);
      },
    );
  }
  test("Гостю нужен вход", async ({ page }) => {
    await page.goto(adminUrl);
    await expect(page).toHaveURL(/\/login$/);
  });
});

test("Администратор публикует, изменяет и удаляет общее объявление", async ({
  page,
}) => {
  await feedSession(page, 3);
  let posts: (typeof post)[] = [];
  await page.route("**/api/posts/**", async (route) => {
    const req = route.request();
    if (req.method() === "GET")
      return route.fulfill({
        json: { posts, total: posts.length, total_pages: posts.length },
      });
    if (req.method() === "DELETE") {
      expect(req.url()).toMatch(/posts\/1$/);
      posts = [];
      return route.fulfill({ json: { message: "Post deleted successfully" } });
    }
    const data = req.postDataJSON();
    if (req.method() === "POST")
      expect(data).toEqual({
        title: post.title,
        body: post.body,
        audience: "global",
      });
    else {
      expect(req.method()).toBe("PATCH");
      expect(req.url()).toMatch(/posts\/1$/);
      expect(data).toEqual({ title: "Перенос", body: post.body });
    }
    posts = [
      { ...post, author_id: 1, course_id: null, audience: "global", ...data },
    ];
    await route.fulfill({
      status: req.method() === "POST" ? 201 : 200,
      json: posts[0],
    });
  });
  await page.goto(adminUrl);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Создать").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(button("Создать")).toBeFocused();
  await button("Создать").click();
  await expect(page.getByRole("dialog").getByRole("combobox")).toHaveCount(0);
  await page.getByLabel("Заголовок").fill(post.title);
  const draft = "ф".repeat(18000);
  await page.getByLabel("Текст объявления").fill(draft);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await expect(
      page
        .getByRole("alertdialog")
        .getByRole("button", { name: /^Сохранить$|Опубликовать/ }),
    ).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByLabel("Текст объявления")).toHaveValue(draft);
    await expect(page.getByLabel("Текст объявления")).toBeFocused();
    await expect(page.getByLabel("Заголовок")).toHaveValue(post.title);
  }
  await page.keyboard.press("Escape");
  await button("Не сохранять").click();
  await expect(button("Создать")).toBeFocused();
  await button("Создать").click();
  await page.getByLabel("Заголовок").fill(post.title);
  await page.getByLabel("Текст объявления").fill(post.body);
  await button("Опубликовать").click();
  await expect(page.getByText(post.author_name)).toBeVisible();
  await expect(page.getByText(post.body)).toHaveCSS("color", "rgb(42, 42, 42)");
  await button("Изменить").click();
  await page.getByLabel("Заголовок").fill("Перенос");
  await button("Сохранить").click();
  await expect(page.getByRole("heading", { name: "Перенос" })).toBeVisible();
  await button("Удалить").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Удалить" })
    .click();
  await expect(page.getByText("Объявлений пока нет")).toBeVisible();
});
test("Ученик повторяет загрузку после ошибки и только читает", async ({
  page,
}) => {
  await feedSession(page, 1);
  let failed = false;
  await page.route("**/api/posts/**", (route) => {
    if (!failed) {
      failed = true;
      return route.fulfill({ status: 503, json: { detail: "Недоступно" } });
    }
    return route.fulfill({ json: { posts: [post], total: 1, total_pages: 1 } });
  });
  await page.goto("/feed");
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByText(post.title)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Создать|Изменить|Удалить/ }),
  ).toHaveCount(0);
});
const ownPost = {
  ...post,
  course_id: 42,
  author_id: 1,
  author_name: "Анна Лотова",
};

for (const [action, submit, method] of [
  ["Создать", "Опубликовать", "POST"],
  ["Изменить", "Сохранить", "PATCH"],
  ["Удалить", "Удалить", "DELETE"],
] as const) {
  test(
    "Отказ в доступе при действии " + action + " сохраняет диалог курса",
    async ({ page }) => {
      await feedSession(page, 2);
      await page.route("**/api/posts/**", (route) => {
        const req = route.request();
        if (req.method() === "GET")
          return route.fulfill({
            json: { posts: [ownPost], total: 1, total_pages: 1 },
          });
        expect(req.method()).toBe(method);
        if (method !== "POST") expect(req.url()).toMatch(/posts\/1$/);
        return route.fulfill({ status: 403, json: { detail: "Нет прав" } });
      });
      await page.goto(courseUrl);
      await page.getByRole("button", { name: action, exact: true }).click();
      const dialog = page.getByRole("dialog");
      if (method !== "DELETE") {
        await dialog.getByLabel("Заголовок").fill("Черновик");
        await dialog.getByLabel("Текст объявления").fill(post.body);
      }
      await dialog.getByRole("button", { name: submit, exact: true }).click();
      await expect(dialog.getByRole("alert")).toBeFocused();
      if (method !== "DELETE") {
        await expect(dialog.getByLabel("Заголовок")).toHaveValue("Черновик");
        await page.keyboard.press("Escape");
        await expect(page.getByRole("alertdialog")).toBeVisible();
      }
    },
  );
}

test("Преподаватель публикует в выбранном курсе и сбрасывает поиск", async ({
  page,
}) => {
  await feedSession(page, 2);
  let created = false;
  await page.route("**/api/posts/**", async (route) => {
    const request = route.request();
    if (request.method() === "POST") {
      expect(request.postDataJSON()).toEqual({
        audience: "course",
        course_id: 42,
        title: post.title,
        body: post.body,
      });
      created = true;
      return route.fulfill({ status: 201, json: ownPost });
    }
    const params = new URL(request.url()).searchParams;
    if (params.has("q")) {
      expect(params.get("audience")).toBe("course");
      expect(params.get("course_id")).toBe("42");
      expect(params.get("q")).toBe("лекция");
    }
    if (created && params.has("audience")) {
      expect(params.has("q")).toBe(false);
      expect(params.get("audience")).toBe("course");
      expect(params.get("course_id")).toBe("42");
    }
    return route.fulfill({
      json: {
        posts: created ? [ownPost] : [],
        total: Number(created),
        total_pages: Number(created),
      },
    });
  });
  await page.goto(courseUrl);
  await page.getByRole("searchbox").fill(" лекция ");
  const searched = page.waitForRequest((req) =>
    new URL(req.url()).searchParams.has("q"),
  );
  await page.getByRole("searchbox").press("Enter");
  await searched;
  await page.getByRole("button", { name: "Создать" }).click();
  await expect(page.getByRole("dialog").getByRole("combobox")).toHaveCount(0);
  await page.getByLabel("Заголовок").fill(post.title);
  await page.getByLabel("Текст объявления").fill(post.body);
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByRole("article")).toContainText(post.title);
  await expect(page.getByRole("searchbox")).toHaveValue("");
});

test("Фильтры учитывают очищенный поиск и сохраняют выбранный курс", async ({
  page,
}) => {
  await feedSession(page, 1);
  await page.route("**/api/posts/**", (route) => {
    const q = new URL(route.request().url()).searchParams.get("q");
    return route.fulfill({
      json: {
        posts: q ? [] : [post],
        total: q ? 0 : 1,
        total_pages: q ? 0 : 1,
      },
    });
  });
  await page.goto("/feed");
  const search = page.getByRole("searchbox");
  await search.fill("xyz");
  await search.press("Enter");
  await expect(page.getByText("Ничего не найдено")).toBeVisible();
  await search.clear();
  const courses = page.getByRole("button", { name: "По курсам" });
  await courses.click();
  await expect(page.getByRole("article")).toBeVisible();
  const picker = page.getByLabel("Курс", { exact: true });
  await picker.fill("Физ");
  await picker.press("Enter");
  await courses.click();
  await expect(page.getByRole("region", { name: "Фильтры" })).toContainText(
    "Физика",
  );
});

test("После исчезновения последней страницы лента возвращается на доступную", async ({
  page,
}) => {
  await feedSession(page, 1);
  let removed = false;
  await page.route("**/api/posts/**", (route) => {
    const second =
      new URL(route.request().url()).searchParams.get("page") === "2";
    if (second) removed = true;
    return route.fulfill({
      json: {
        posts: second
          ? []
          : [{ ...post, title: removed ? "Актуальное" : "Первое" }],
        total: removed ? 1 : 21,
        total_pages: removed ? 1 : 2,
      },
    });
  });
  await page.goto("/feed");
  await page.getByRole("button", { name: "Страница 2", exact: true }).click();
  await expect(page.getByText("Актуальное")).toBeVisible();
});

test("Из каталога в ленту и обратно, сетка и длинный текст", async ({
  page,
}) => {
  await feedSession(page, 3);
  await page.route("**/api/posts/**", (route) =>
    route.fulfill({
      json: {
        posts: [
          {
            ...post,
            title: "Я".repeat(255),
            body: "https://example.org/" + "а".repeat(400),
            author_name: "Я".repeat(150),
          },
        ],
        total: 1,
        total_pages: 1,
      },
    }),
  );
  await page.goto("/catalog/all");
  await expect(
    page.getByRole("heading", { name: "Каталог курсов" }),
  ).toBeVisible();
  await page.goto("/feed");
  const article = page.getByRole("article");
  await expect(article).toBeVisible();
  const filters = page.getByRole("region", { name: "Фильтры" });
  await filters.getByRole("button", { name: "По курсам" }).click();
  for (const width of [320, 390, 768, 1024, 1159, 1160, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const main = await page.getByRole("main").boundingBox();
    expect(main!.width).toBe(Math.min(width, 1100));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const card = await article.boundingBox(),
      panel = await filters.boundingBox();
    if (width >= 1024) expect(panel!.x + panel!.width).toBeLessThan(card!.x);
    else expect(panel!.y + panel!.height).toBeLessThan(card!.y);
    expect(
      await article.locator("p").evaluate((e) => e.clientWidth),
    ).toBeLessThan(750);
    for (const action of await article.getByRole("button").all())
      expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.goBack();
  await expect(page).toHaveURL(/\/catalog\/all/);
});

test("Ошибка курсов, повтор и выбор длинного названия с клавиатуры", async ({
  page,
}) => {
  await feedSession(page, 2);
  let retry = false;
  await page.route("**/api/teacher/courses?*", (route) => {
    if (!retry) {
      retry = true;
      return route.fulfill({ status: 503, json: { detail: "Недоступно" } });
    }
    return route.fulfill({
      json: {
        courses: [{ id: 7, title: "Физика " + "Я".repeat(200) }],
        total_pages: 1,
      },
    });
  });
  await page.route("**/api/posts/**", (route) =>
    route.fulfill({ json: { posts: [post], total: 1, total_pages: 1 } }),
  );
  await page.goto("/feed");
  await expect(page.getByText("Не удалось загрузить курсы")).toBeVisible();
  const create = page.getByRole("button", { name: "Создать" });
  await expect(create).toHaveCount(0);
  await page.getByRole("button", { name: "Загрузить курсы" }).click();
  await page.getByRole("button", { name: "По курсам" }).click();
  const target = page.getByRole("combobox", { name: "Курс" });
  await target.fill("Физ");
  const option = page.getByRole("option", { name: /Физика/ });
  await expect(option).toBeVisible();
  expect(await option.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await target.press("Enter");
  await expect(page.getByRole("region", { name: "Фильтры" })).toContainText(
    "Физика",
  );
  await expect(create).toHaveCount(0);
});

test("Ученик видит загрузку, затем пустую ленту", async ({ page }) => {
  await feedSession(page, 1);
  let finish!: () => void;
  const ready = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/posts/**", async (route) => {
    await ready;
    await route.fulfill({ json: { posts: [], total: 0, total_pages: 0 } });
  });
  await page.goto("/feed");
  await expect(page.getByText("Загрузка объявлений…")).toBeVisible();
  finish();
  await expect(page.getByText("Объявлений пока нет")).toBeVisible();
  await expect(page.getByRole("button", { name: "Создать" })).toHaveCount(0);
});

test("При правке и удалении сохраняется выбранный курс", async ({ page }) => {
  await feedSession(page, 2);
  let current: typeof post | null = ownPost;
  await page.route("**/api/posts/**", (route) => {
    const req = route.request();
    if (req.method() === "PATCH") {
      current = { ...ownPost, ...req.postDataJSON() };
      return route.fulfill({ json: current });
    }
    if (req.method() === "DELETE") {
      current = null;
      return route.fulfill({ json: { message: "Post deleted successfully" } });
    }
    if (current?.title !== post.title) {
      const params = new URL(req.url()).searchParams;
      expect(params.get("course_id")).toBe("42");
      expect(params.get("audience")).toBe("course");
    }
    return route.fulfill({
      json: {
        posts: current ? [current] : [],
        total: Number(!!current),
        total_pages: Number(!!current),
      },
    });
  });
  await page.goto(courseUrl);
  await page.getByRole("button", { name: "Изменить" }).click();
  await page.getByLabel("Заголовок").fill("Новое время");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("article")).toContainText("Новое время");
  await page.getByRole("button", { name: "Удалить" }).click();
  await expect(page.getByRole("dialog")).toContainText("Новое время");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Удалить" })
    .click();
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page).toHaveURL(courseUrl);
});

test("Назад из каталога восстанавливает курс и поиск ленты", async ({
  page,
}) => {
  await feedSession(page, 3);
  await page.route("**/api/posts/**", (route) =>
    route.fulfill({ json: { posts: [post], total: 1, total_pages: 1 } }),
  );
  await page.goto("/feed");
  await selectPhysics(page);
  await page.getByRole("searchbox").fill("Консультация");
  const searched = page.waitForRequest(
    (r) => new URL(r.url()).searchParams.get("q") === "Консультация",
  );
  await page.getByRole("searchbox").press("Enter");
  await searched;
  const menu = page.getByLabel("Меню", { exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Каталог курсов", exact: true }).click();
  await expect(page).toHaveURL(/\/catalog\/all/);
  await page.goBack();
  await expect(page.getByRole("region", { name: "Фильтры" })).toContainText(
    "Физика",
  );
  await expect(page.getByRole("searchbox")).toHaveValue("Консультация");
  await expect(page.getByRole("button", { name: "Создать" })).toHaveCount(0);
});

for (const role of [2, 3] as const) {
  test(
    "Старая лента доступна только для чтения для роли " + role,
    async ({ page }) => {
      await feedSession(page, role);
      await page.route("**/api/posts/**", (route) =>
        route.fulfill({
          json: {
            posts: [
              { ...post, author_id: 1 },
              {
                ...post,
                id: 2,
                title: "Общее собрание",
                audience: "global",
                course_id: null,
              },
            ],
            total: 2,
            total_pages: 1,
          },
        }),
      );
      await page.goto("/feed");
      await expect(page.getByRole("article")).toHaveCount(2);
      await expect(
        page.getByRole("button", { name: /Создать|Изменить|Удалить/ }),
      ).toHaveCount(0);
    },
  );
}
