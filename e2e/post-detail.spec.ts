import { test, expect, mockSession } from "./fixtures";

const date = "2026-12-01T12:00:00Z";
const post = {
  id: 42,
  title: "Подготовка к экзамену",
  body: "Принесите тетради.",
  course_id: 7,
  audience: "course",
  author_id: 3,
  author_name: "Анна Орлова",
  created_at: date,
  updated_at: date,
  published_at: date,
};

test("Из входящих открывается конкретное объявление курса", async ({
  page,
}, info) => {
  await mockSession(page, 1);
  const notice = {
    id: 8,
    kind: "new_post",
    entity_id: 42,
    course_title: "Физика",
    course_id: 7,
    message: post.title,
    created_at: date,
    read_at: null,
    due_at: null,
  };
  await page.route("**/api/notifications**", (route) =>
    route.fulfill({
      json: {
        unread: 1,
        next_before_id: null,
        items: [
          { ...notice, link: "/feed/42" },
          {
            ...notice,
            id: 7,
            entity_id: 43,
            course_id: null,
            course_title: null,
            read_at: date,
          },
          { ...notice, id: 6, link: "//example.org/feed/42", read_at: date },
        ],
      },
    }),
  );
  await page.route("**/api/posts/42", (route) => route.fulfill({ json: post }));
  await page.goto("/notifications");
  const links = page.getByRole("link", { name: /Открыть объявление/ });
  await expect(links).toHaveCount(2);
  await expect(links.last()).toHaveAttribute("href", "/feed/43");
  await expect(page.getByText("Общее объявление")).toBeVisible();
  await page.screenshot({ path: info.outputPath("inbox.png"), fullPage: true });
  await expect(links.first()).toHaveCSS("font-size", "16px");
  await links.first().press("Enter");
  await expect(page).toHaveURL(/\/feed\/42$/);
  await expect(page.getByRole("article")).toContainText(post.body);
  await expect(
    page.getByRole("link", { name: "Перейти в курс" }),
  ).toHaveAttribute("href", "/catalog/courses/7");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.screenshot({ path: info.outputPath("post.png"), fullPage: true });
});

for (const role of [2, 3])
  test(
    "Общее объявление доступно для чтения роли " + role,
    async ({ page }) => {
      await mockSession(page, role);
      await page.route("**/api/posts/42", (route) =>
        route.fulfill({
          json: { ...post, audience: "global", course_id: null },
        }),
      );
      await page.goto("/feed/42");
      await expect(page.getByRole("article")).toContainText(post.body);
      await expect(page.getByRole("article").getByRole("button")).toHaveCount(
        0,
      );
      await expect(
        page.getByRole("link", { name: "Перейти в курс" }),
      ).toHaveCount(0);
    },
  );

test("Отказ, удаление, неверный id и повтор после сбоя", async ({
  page,
}, info) => {
  await mockSession(page, 1);
  const statuses = [403, 404, 500, 200];
  await page.route("**/api/posts/**", (route) =>
    route.fulfill({ status: statuses.shift(), json: post }),
  );
  await page.goto("/feed/0");
  await expect(page.getByText(/Объявление недоступно/)).toBeVisible();
  for (const id of [11, 12]) {
    await page.goto("/feed/" + id);
    await expect(page.getByText(/Объявление недоступно/)).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
  }
  await page.screenshot({
    path: info.outputPath("missing.png"),
    fullPage: true,
  });
  await page.goto("/feed/42");
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByRole("article")).toContainText(post.body);
});

test("Гость не запрашивает объявление", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/posts/")) requests.push(request.url());
  });
  await page.goto("/feed/42");
  await expect(
    page.getByRole("link", { name: /Войдите, чтобы/ }),
  ).toHaveAttribute("href", "/login");
  expect(requests).toEqual([]);
});

test("Ответ с чужим id не раскрывает текст или ссылку на курс", async ({
  page,
}) => {
  await mockSession(page, 1);
  await page.route("**/api/posts/41", (route) => route.fulfill({ json: post }));
  await page.goto("/feed/41");
  await expect(page.getByRole("button", { name: "Повторить" })).toBeVisible();
  await expect(page.getByText(post.body)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Перейти в курс" })).toHaveCount(
    0,
  );
});
