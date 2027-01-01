import { expect, mockSession, openCourseSections, test } from "./fixtures";

const root = "/catalog/courses/42";
const stamp = "2026-12-20T10:00:00Z";
const post = {
  id: 11,
  title: "Консультация",
  body: "В пятницу в аудитории 314",
  author_id: 8,
  author_name: "Анна Орлова",
  audience: "course",
  course_id: 42,
  published_at: stamp,
  created_at: stamp,
  updated_at: stamp,
};

for (const role of [1, 2]) {
  test("История объявлений курса, роль " + role, async ({ page }, info) => {
    await mockSession(
      page,
      role,
      role === 2 ? "documents-teacher" : "access_token-test",
    );
    const posts = [post];
    await page.route("**/api/posts/**", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (req.method() === "GET") {
        expect(url.searchParams.get("audience")).toBe("course");
        expect(url.searchParams.get("course_id")).toBe("42");
        const visible = posts.filter((p) =>
          p.title.includes(url.searchParams.get("q") ?? ""),
        );
        return route.fulfill({
          json: {
            posts: visible,
            total: visible.length,
            total_pages: Number(!!visible.length),
          },
        });
      }
      expect(role).toBe(2);
      if (req.method() === "POST") {
        expect(req.postDataJSON()).toEqual({
          title: "Экзамен",
          body: "Сбор в 10:00",
          audience: "course",
          course_id: 42,
        });
        posts.unshift({
          ...post,
          ...req.postDataJSON(),
          id: 12,
          author_id: 1,
          author_name: "Анна Лотова",
        });
      } else {
        expect(url.pathname).toBe("/api/posts/12");
        if (req.method() === "DELETE") {
          posts.shift();
          return route.fulfill({ json: { message: "OK" } });
        }
        expect(req.method()).toBe("PATCH");
        expect(req.postDataJSON()).toEqual({
          title: "Перенос",
          body: "Сбор в 10:00",
        });
        posts[0] = { ...posts[0], ...req.postDataJSON() };
      }
      return route.fulfill({ json: posts[0] });
    });
    await page.goto(root);
    await openCourseSections(page);
    const nav = page.getByRole("navigation", { name: "Разделы курса" });
    await nav.getByRole("link", { name: "Объявления" }).click();
    await expect(page).toHaveURL(root + "/announcements");
    const main = page.getByRole("main");
    await expect(main.getByText(post.title)).toBeVisible();
    await expect(main.getByRole("group", { name: "Аудитория" })).toHaveCount(0);
    await expect(
      main.getByRole("button", { name: /Изменить|Удалить/ }),
    ).toHaveCount(0);
    const button = (name: string) =>
      main.getByRole("button", { name, exact: true });
    if (role === 1) {
      await expect(button("Создать")).toHaveCount(0);
      await expect(nav.getByRole("link", { name: "Журнал курса" })).toHaveCount(
        0,
      );
    } else {
      await button("Создать").click();
      await expect(page.getByRole("dialog").getByRole("combobox")).toHaveCount(
        0,
      );
      await page.getByLabel("Заголовок", { exact: true }).fill("Экзамен");
      await page.getByLabel("Текст объявления").fill("Сбор в 10:00");
      if (process.env.ANN_PROOF)
        await page.screenshot({
          path: process.env.ANN_PROOF + "/editor-" + info.project.name + ".png",
        });
      await button("Опубликовать").click();
      await expect(main.getByText("Экзамен")).toBeVisible();
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(page.viewportSize()!.width);
    if (process.env.ANN_PROOF)
      await page.screenshot({
        path:
          process.env.ANN_PROOF +
          "/course-" +
          role +
          "-" +
          info.project.name +
          ".png",
        fullPage: true,
      });
    await page.getByRole("searchbox").fill("Нет такого");
    await button("Найти").click();
    await expect(main.getByText("Ничего не найдено")).toBeVisible();
    await button("Сбросить фильтры").click();
    await expect(main.getByText(post.title)).toBeVisible();
    if (role === 2) {
      await button("Изменить").click();
      await page.getByLabel("Заголовок", { exact: true }).fill("Перенос");
      await button("Сохранить").click();
      await expect(main.getByText("Перенос")).toBeVisible();
      await button("Удалить").click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Удалить" })
        .click();
      await expect(main.getByText("Перенос")).toHaveCount(0);
    }
    await openCourseSections(page);
    await expect(nav.getByRole("link", { name: "Объявления" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await nav.getByRole("link", { name: "О курсе" }).click();
    await expect(page).toHaveURL(root);
  });
}
test("Публичный просмотр не открывает историю курса", async ({ page }) => {
  await mockSession(page, 2, "documents-teacher");
  await page.goto("/catalog/courses/43/announcements");
  await expect(page.getByText("Страница не найдена").first()).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
});
