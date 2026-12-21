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
  await expect(page.getByLabel("Кому показать")).toHaveAccessibleDescription(
    "Выберите курс",
  );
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
    if (created) {
      expect(
        params.has("q") || params.has("audience") || params.has("course_id"),
      ).toBe(false);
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
  await page.getByRole("button", { name: "По курсам" }).click();
  await page.getByLabel("Курс", { exact: true }).selectOption("7");
  await page.getByRole("searchbox").fill(" лекция ");
  const searched = page.waitForRequest((req) =>
    new URL(req.url()).searchParams.has("q"),
  );
  await page.getByRole("searchbox").press("Enter");
  await searched;
  await page.getByRole("button", { name: "Создать" }).click();
  await expect(page.getByLabel("Кому показать")).toHaveValue("7");
  await expect(
    page.getByRole("option", { name: "Всем в организации" }),
  ).toHaveCount(0);
  await page.getByLabel("Заголовок").fill(post.title);
  await page.getByLabel("Текст объявления").fill(post.body);
  await page.getByRole("button", { name: "Опубликовать" }).click();
  await expect(page.getByRole("article")).toContainText(post.title);
  await expect(page.getByRole("searchbox")).toHaveValue("");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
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
  await picker.selectOption("7");
  await courses.click();
  await expect(picker).toHaveValue("7");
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
