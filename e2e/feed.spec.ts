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
  await mockSession(page, role);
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
    posts = [{ ...post, course_id: null, audience: "global", ...data }];
    await route.fulfill({
      status: req.method() === "POST" ? 201 : 200,
      json: posts[0],
    });
  });
  await page.goto("/feed");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Создать").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(button("Создать")).toBeFocused();
  await button("Создать").click();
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
test("Преподаватель управляет курсом коллеги, отказ сохраняет текст", async ({
  page,
}) => {
  await feedSession(page, 2);
  await page.route("**/api/posts/**", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({
        json: {
          posts: [
            post,
            { ...post, id: 2, course_id: null, audience: "global" },
          ],
          total: 2,
          total_pages: 1,
        },
      });
    expect(route.request().method()).toBe("PATCH");
    expect(route.request().url()).toMatch(/posts\/1$/);
    return route.fulfill({ status: 403, json: { detail: "Нет прав" } });
  });
  await page.goto("/feed");
  await page.getByRole("button", { name: "Создать" }).click();
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(
    page.getByRole("combobox", { name: "Кому показать" }),
  ).toHaveAccessibleErrorMessage("Выберите курс");
  await page.getByRole("button", { name: "Отмена" }).click();
  await expect(
    page.getByRole("article").filter({ hasText: "Общее" }).getByRole("button"),
  ).toHaveCount(0);
  await page
    .getByRole("article")
    .filter({ hasText: "Физика" })
    .getByRole("button", { name: "Изменить" })
    .click();
  await page.getByLabel("Заголовок").fill("Черновик");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Заголовок")).toHaveValue("Черновик");
  await expect(page.getByRole("dialog").getByRole("alert")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toBeVisible();
});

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
        course_id: 7,
        title: post.title,
        body: post.body,
      });
      created = true;
      return route.fulfill({ status: 201, json: post });
    }
    const params = new URL(request.url()).searchParams;
    if (params.has("q")) {
      expect(params.get("audience")).toBe("course");
      expect(params.get("course_id")).toBe("7");
      expect(params.get("q")).toBe("лекция");
    }
    if (created && params.has("audience")) {
      expect(params.has("q")).toBe(false);
      expect(params.get("audience")).toBe("course");
      expect(params.get("course_id")).toBe("7");
    }
    return route.fulfill({
      json: {
        posts: created ? [post] : [],
        total: Number(created),
        total_pages: Number(created),
      },
    });
  });
  await page.goto("/feed");
  await selectPhysics(page);
  await page.getByRole("searchbox").fill(" лекция ");
  const searched = page.waitForRequest((req) =>
    new URL(req.url()).searchParams.has("q"),
  );
  await page.getByRole("searchbox").press("Enter");
  await searched;
  await page.getByRole("button", { name: "Создать" }).click();
  await expect(page.getByRole("dialog")).toContainText("Физика");
  const target = page.getByRole("combobox", { name: "Кому показать" });
  await target.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Физика" })).toBeVisible();
  await expect(
    page.getByRole("option", { name: "Всем в организации" }),
  ).toHaveCount(0);
  await target.press("Escape");
  await expect(target).toBeFocused();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.getByLabel("Заголовок").fill(post.title);
  await page.getByLabel("Текст объявления").fill(post.body);
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByRole("article")).toContainText(post.title);
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByRole("region", { name: "Фильтры" })).toContainText(
    "Физика",
  );
  await page.getByRole("button", { name: "Сбросить фильтры" }).click();
  await expect(
    page.getByRole("button", { name: "Все", exact: true }),
  ).toBeFocused();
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
  const menu = page.getByLabel("Меню", { exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Объявления" }).click();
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
  await create.click();
  const target = page.getByRole("combobox", { name: "Кому показать" });
  await target.press("ArrowDown");
  const option = page.getByRole("option", { name: /Физика/ });
  await expect(option).toBeVisible();
  expect(await option.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await target.press("Enter");
  await expect(page.getByRole("dialog")).toContainText("Физика");
  await target.press("Escape");
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Не сохранять" }).click();
  await expect(create).toBeFocused();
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
  let current: typeof post | null = post;
  await page.route("**/api/posts/**", (route) => {
    const req = route.request();
    if (req.method() === "PATCH") {
      current = { ...post, ...req.postDataJSON() };
      return route.fulfill({ json: current });
    }
    if (req.method() === "DELETE") {
      current = null;
      return route.fulfill({ json: { message: "Post deleted successfully" } });
    }
    if (current?.title !== post.title) {
      const params = new URL(req.url()).searchParams;
      expect(params.get("course_id")).toBe("7");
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
  await page.goto("/feed");
  await selectPhysics(page);
  await page.getByRole("button", { name: "Изменить" }).click();
  await page.getByLabel("Заголовок").fill("Новое время");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByRole("article")).toContainText("Новое время");
  const panel = page.getByRole("region", { name: "Фильтры" });
  await expect(panel).toContainText("Физика");
  await page.getByRole("button", { name: "Удалить" }).click();
  await expect(page.getByRole("dialog")).toContainText("Новое время");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Удалить" })
    .click();
  await expect(page.getByText("Ничего не найдено")).toBeVisible();
  await expect(panel).toContainText("Физика");
});

test("Смена получателя в редакторе показывает публикацию вне исходного фильтра", async ({
  page,
}) => {
  await feedSession(page, 3);
  const globalPost = { ...post, audience: "global", course_id: null };
  let created = false;
  await page.route("**/api/posts/**", (route) => {
    const req = route.request();
    if (req.method() === "POST") {
      expect(req.postDataJSON()).toEqual({
        audience: "global",
        title: post.title,
        body: post.body,
      });
      created = true;
      return route.fulfill({ status: 201, json: globalPost });
    }
    const visible = created && !new URL(req.url()).searchParams.has("audience");
    return route.fulfill({
      json: {
        posts: visible ? [globalPost] : [],
        total: Number(visible),
        total_pages: Number(visible),
      },
    });
  });
  await page.goto("/feed");
  await selectPhysics(page);
  await page.getByRole("button", { name: "Создать" }).click();
  const target = page.getByRole("combobox", { name: "Кому показать" });
  await target.fill("Всем");
  await target.press("Enter");
  await page.getByLabel("Заголовок").fill(post.title);
  await page.getByLabel("Текст объявления").fill(post.body);
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByRole("article")).toContainText("Общее");
  await expect(
    page.getByRole("button", { name: "Все", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("Курс стал недоступен в открытом редакторе", async ({ page }) => {
  await feedSession(page, 2);
  let revoked = false;
  await page.route("**/api/teacher/courses?*", (route) =>
    route.fulfill({
      json: {
        courses: revoked
          ? [{ id: 8, title: "Математика" }]
          : [{ id: 7, title: "Физика" }],
        total_pages: 1,
      },
    }),
  );
  const writes: string[] = [];
  await page.route("**/api/posts/**", (route) => {
    if (route.request().method() !== "GET")
      writes.push(route.request().postData() ?? "");
    return route.fulfill({ json: { posts: [], total: 0, total_pages: 0 } });
  });
  await page.goto("/feed");
  await selectPhysics(page);
  await page.getByRole("button", { name: "Создать" }).click();
  await page.getByLabel("Заголовок").fill(post.title);
  await page.getByLabel("Текст объявления").fill(post.body);
  revoked = true;
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  const target = page.getByRole("combobox", { name: "Кому показать" });
  await expect(target).toHaveAccessibleErrorMessage(
    "Курс недоступен. Выберите другой курс.",
  );
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByLabel("Текст объявления")).toHaveValue(post.body);
  expect(writes).toEqual([]);
  await target.click();
  await page.getByRole("option", { name: "Математика" }).click();
  await expect(target).toHaveAttribute("aria-invalid", "false");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Не сохранять" }).click();
  await expect(page.getByRole("region", { name: "Фильтры" })).toContainText(
    "Все курсы",
  );
});

for (const name of ["Изменить", "Удалить", "Создать"]) {
  test("Отозван последний курс, открыто действие " + name, async ({ page }) => {
    await feedSession(page, 2);
    let revoked = false;
    await page.route("**/api/teacher/courses?*", (route) =>
      route.fulfill({
        json: {
          courses: revoked ? [] : [{ id: 7, title: "Физика" }],
          total_pages: Number(!revoked),
        },
      }),
    );
    const writes: string[] = [];
    await page.route("**/api/posts/**", (route) => {
      if (route.request().method() !== "GET")
        writes.push(route.request().method());
      return route.fulfill({
        json: {
          posts: revoked ? [] : [post],
          total: Number(!revoked),
          total_pages: Number(!revoked),
        },
      });
    });
    await page.goto("/feed");
    await selectPhysics(page);
    await page.getByRole("button", { name, exact: true }).click();
    const dialog = page.getByRole("dialog");
    if (name === "Изменить")
      await page.getByLabel("Заголовок").fill("Черновик");
    revoked = true;
    await page.evaluate(() =>
      window.dispatchEvent(new Event("visibilitychange")),
    );
    await expect(dialog.getByRole("alert")).toContainText("Курс недоступен");
    await expect(
      dialog.getByRole("button", { name: /Удалить|Сохранить|Опубликовать/ }),
    ).toBeDisabled();
    if (name === "Изменить")
      await expect(page.getByLabel("Заголовок")).toHaveValue("Черновик");
    await dialog.getByRole("button", { name: "Отмена" }).click();
    if (name === "Изменить") {
      await expect(
        page
          .getByRole("alertdialog")
          .getByRole("button", { name: "Сохранить" }),
      ).toHaveCount(0);
      await page.getByRole("button", { name: "Не сохранять" }).click();
    }
    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    expect(writes).toEqual([]);
  });
}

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
  await page.getByRole("button", { name: "Создать" }).click();
  await expect(page.getByRole("dialog")).toContainText("Физика");
});

test("Администратор в режиме курсов явно подтверждает адресата", async ({
  page,
}) => {
  await feedSession(page, 3);
  let sent = false;
  await page.route("**/api/posts/**", (route) => {
    const req = route.request();
    if (req.method() === "POST") {
      expect(req.postDataJSON()).toEqual({
        audience: "course",
        course_id: 7,
        title: post.title,
        body: post.body,
      });
      sent = true;
      return route.fulfill({ status: 201, json: post });
    }
    return route.fulfill({
      json: {
        posts: sent ? [post] : [],
        total: Number(sent),
        total_pages: Number(sent),
      },
    });
  });
  await page.goto("/feed");
  await page.getByRole("button", { name: "По курсам" }).click();
  await page.getByRole("button", { name: "Создать" }).click();
  await page.getByLabel("Заголовок").fill(post.title);
  await page.getByLabel("Текст объявления").fill(post.body);
  const publish = page.getByRole("button", { name: "Опубликовать" });
  await publish.click();
  const picker = page.getByRole("combobox", { name: "Кому показать" });
  await expect(picker).toHaveAccessibleErrorMessage("Выберите курс");
  expect(sent).toBe(false);
  await picker.press("ArrowDown");
  const status = page.getByRole("dialog").getByRole("log");
  await expect(status).toContainText("Стрелки");
  await expect(
    page.getByRole("option", { name: "Всем в организации" }),
  ).toBeVisible();
  await picker.fill("xyz");
  await expect(status).toContainText("Найдено вариантов: 0");
  await picker.fill("Физ");
  await picker.press("Enter");
  await expect(status).toContainText("Выбрано: Физика");
  await publish.click();
  await expect(page.getByRole("article")).toContainText("Физика");
  await page.getByRole("button", { name: "Изменить" }).click();
  await expect(page.getByRole("dialog")).toContainText("Физика");
});
