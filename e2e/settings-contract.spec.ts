import { expect, openCourseSections, test } from "./fixtures";
import { settingsResponse } from "./settings-response";
import { matchesApplication } from "../src/entity/course/models/application";
import { ApplicationStatus as Status } from "../src/shared/api/enum/application-status.enum";

for (const status of [201, 400]) {
  test(
    "Быстрый отказ после " + status + " разрешает повтор без размонтирования",
    async ({ page }) => {
      await page.goto("/api/theme-demo?role=student&start=catalog");
      await page.goto("/catalog/courses/921");
      await openCourseSections(page);
      const apply = page.getByRole("button", {
        name: "Записаться",
        exact: true,
      });
      const original = await apply.elementHandle();
      let posts = 0;
      await page.route("**/api/students/courses/921/apply", (route) => {
        posts++;
        return route.fulfill({
          status,
          json:
            status === 201
              ? {
                  id: 83,
                  course: { id: 921 },
                  user: { id: 1 },
                  status: "pending",
                }
              : {
                  detail:
                    "You already have a pending application for this course",
                },
        });
      });
      // The SSR fixture returns rejected both before the POST and on its first refresh.
      const gate = Promise.withResolvers<void>();
      const refreshed = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/catalog/courses/921" &&
          response.request().headers().rsc === "1",
      );
      await page.route("**/catalog/courses/921*", async (route) => {
        if (route.request().headers().rsc === "1") await gate.promise;
        await route.continue();
      });
      await apply.click();
      try {
        const sent = page.getByRole("button", { name: "Заявка отправлена" });
        await expect(sent).toBeDisabled();
        await sent.evaluate((button) => (button as HTMLButtonElement).click());
        expect(posts).toBe(1);
      } finally {
        gate.resolve();
      }
      expect((await refreshed).ok()).toBe(true);
      await expect(apply).toBeEnabled();
      expect(
        await apply.evaluate((node, previous) => node === previous, original),
      ).toBe(true);
      await apply.click();
      await expect.poll(() => posts).toBe(2);
    },
  );
}

test("Заявка и решение должны относиться к нужным курсу, ученику и заявке", () => {
  const expected = { courseId: 919, userId: 61, status: Status.PENDING };
  const row = {
    id: 72,
    course: { id: 919 },
    user: { id: 61 },
    status: Status.PENDING,
  };
  expect(matchesApplication(row, expected)).toBe(true);
  for (const bad of [
    {},
    { ...row, id: 0 },
    { ...row, course: { id: 920 } },
    { ...row, user: { id: 62 } },
    { ...row, status: Status.APPROVED },
  ])
    expect(matchesApplication(bad, expected)).toBe(false);
  for (const status of [Status.APPROVED, Status.REJECTED]) {
    const decision = { ...expected, id: 72, status };
    expect(matchesApplication({ ...row, status }, decision)).toBe(true);
    expect(matchesApplication({ ...row, status, id: 73 }, decision)).toBe(
      false,
    );
    expect(matchesApplication(row, decision)).toBe(false);
  }
});

for (const result of ["empty", "partial", "stale", "confirmed"]) {
  test("Сверка настроек после неполного PUT — " + result, async ({ page }) => {
    await page.goto("/api/theme-demo?mode=requests");
    await page.getByRole("link", { name: "Основные" }).click();
    const title = page.getByLabel("Название курса", { exact: true });
    const description = page.getByLabel("Описание курса", { exact: true });
    await title.fill("Физика");
    const methods: string[] = [];
    await page.route("**/api/teacher/courses/919", (route) => {
      methods.push(route.request().method());
      if (route.request().method() === "PUT")
        return route.fulfill({ json: result === "empty" ? {} : { id: 919 } });
      if (result === "empty") return route.fulfill({ status: 204 });
      if (result === "partial")
        return route.fulfill({ json: { id: 919, title: "Физика" } });
      return settingsResponse(result === "stale" ? "Старое" : "Физика")(route);
    });
    await page.getByRole("button", { name: "Изменить", exact: true }).click();
    if (result === "confirmed") {
      await expect(page.getByText("Изменения применены")).toBeVisible();
    } else {
      await expect(
        page.getByText(/Не удалось подтвердить сохранение/),
      ).toBeVisible();
      await expect(page.getByText("Изменения применены")).toHaveCount(0);
    }
    await expect(title).toHaveValue("Физика");
    await expect(description).toHaveValue("Работа с формой и цветом");
    expect(methods).toEqual(["PUT", "GET"]);
  });
}

for (const bad of ["revision", "patch"]) {
  test(
    "Правка описания сохраняет заголовок черновика и проверяет ответ — " + bad,
    async ({ page }) => {
      await page.goto("/api/theme-demo?mode=spaced");
      await page.getByRole("link", { name: "Основные" }).click();
      const description = page.getByLabel("Описание курса", { exact: true });
      await description.fill("Правка");
      await page.route("**/api/teacher/courses/919", (route) => {
        expect(route.request().postDataJSON()).toEqual({
          description: "Правка",
        });
        return route.fulfill({
          status: 409,
          json: { detail: "Edit the course draft and request publication" },
        });
      });
      const content = {
        title: "Свой заголовок",
        description: "Было",
        img_url: null,
        theme: null,
        modules: [],
      };
      let writes = 0;
      await page.route("**/api/courses/919/draft", (route) => {
        if (route.request().method() === "GET")
          return route.fulfill({
            json: { course_id: 919, revision: 7, content },
          });
        writes++;
        const next = { ...content, description: "Правка" };
        expect(route.request().postDataJSON()).toEqual({
          expected_revision: 7,
          content: next,
        });
        return route.fulfill({
          json: {
            course_id: 919,
            revision: bad === "revision" ? 9 : 8,
            content: bad === "patch" ? content : next,
          },
        });
      });
      await page.getByRole("button", { name: "Изменить", exact: true }).click();
      await page.getByRole("button", { name: "Сохранить в черновик" }).click();
      await expect(
        page.getByText(/Не удалось подтвердить сохранение черновика/),
      ).toBeVisible();
      await expect(description).toHaveValue("Правка");
      expect(writes).toBe(1);
    },
  );
}

for (const missing of ["description", "img_url", "theme"]) {
  test(
    "Без поля " + missing + " черновик нельзя перезаписать",
    async ({ page }) => {
      await page.goto("/api/theme-demo?mode=requests");
      await page.getByRole("link", { name: "Основные" }).click();
      const title = page.getByLabel("Название курса", { exact: true });
      await title.fill("Новый заголовок");
      await page.route("**/api/teacher/courses/919", (route) =>
        route.fulfill({
          status: 409,
          json: { detail: "Edit the course draft and request publication" },
        }),
      );
      const methods: string[] = [];
      await page.route("**/api/courses/919/draft", (route) => {
        methods.push(route.request().method());
        const content: Record<string, unknown> = {
          schema_version: 1,
          title: "Исходный",
          description: null,
          img_url: null,
          theme: null,
          modules: [],
        };
        delete content[missing];
        return route.fulfill({
          json: { course_id: 919, revision: 7, content },
        });
      });
      await page.getByRole("button", { name: "Изменить", exact: true }).click();
      await expect(
        page.getByText(/Не удалось прочитать черновик курса/),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Сохранить в черновик" }),
      ).toHaveCount(0);
      await expect(title).toHaveValue("Новый заголовок");
      expect(methods).toEqual(["GET"]);
    },
  );
}

for (const method of ["GET", "PUT", "DELETE"]) {
  test(
    "Оформление чужого курса не принимается — " + method,
    async ({ page }) => {
      await page.route("**/api/courses/919/theme", async (route) => {
        if (route.request().method() !== method) return route.continue();
        const response = await route.fetch();
        await route.fulfill({
          response,
          json: { ...(await response.json()), course_id: 920 },
        });
      });
      await page.goto("/api/theme-demo");
      const accent = page.getByLabel("Акцент", { exact: true });
      if (method === "GET") {
        await expect(
          page.getByRole("button", { name: "Повторить" }),
        ).toBeVisible();
        await expect(accent).toHaveCount(0);
        return;
      }
      await accent.fill("#123456");
      if (method === "PUT")
        await page
          .getByRole("button", { name: "Сохранить оформление" })
          .click();
      else {
        await page.getByRole("button", { name: "Сбросить тему" }).click();
        await page
          .getByRole("button", { name: "Сбросить", exact: true })
          .click();
      }
      await expect(
        page.getByText(/Не удалось подтвердить изменение оформления/),
      ).toBeVisible();
      await expect(accent).toHaveValue("#123456");
    },
  );
}
