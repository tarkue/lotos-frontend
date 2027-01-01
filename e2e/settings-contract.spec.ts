import { expect, openCourseSections, test } from "./fixtures";
import { settingsResponse, settingsSnapshot } from "./settings-response";
import { snapshot } from "../src/entity/course-version/snapshot";
import {
  matchesApplication,
  readApplicationStatus,
} from "../src/entity/course/models/application";
import { ApplicationStatus as Status } from "../src/shared/api/enum/application-status.enum";

test("Отсутствующий статус отличается от отмены и отчисления", () => {
  const course = { id: 921, is_enrolled: false };
  expect(readApplicationStatus(course, 921)).toBeUndefined();
  expect(
    readApplicationStatus({ id: 921, application_status: null }, 921),
  ).toBeUndefined();
  for (const application_status of [null, Status.APPROVED]) {
    const response = { ...course, application_status };
    expect(readApplicationStatus(response, 921)).toBe("available");
    expect(
      readApplicationStatus({ ...response, is_enrolled: true }, 921),
    ).toBe(Status.APPROVED);
  }
});

for (const previous of [null, Status.APPROVED]) {
  const action = previous === null ? "отмены" : "отчисления";
  test("Обрыв POST и повторное чтение после " + action, async ({ page }) => {
    await page.goto("/api/theme-demo?role=student&start=catalog");
    await page.goto("/catalog/courses/921");
    await openCourseSections(page);
    const calls: string[] = [];
    await page.route("**/api/students/courses/921/apply", (route) => {
      calls.push(route.request().method());
      return route.abort("connectionreset");
    });
    await page.route("**/api/students/courses/921", (route) => {
      calls.push(route.request().method());
      const course = { id: 921, is_enrolled: false };
      if (calls.length === 2) return route.fulfill({ json: course });
      return route.fulfill({
        json: {
          ...course,
          application_status: calls.length === 3 ? Status.PENDING : previous,
        },
      });
    });

    const apply = page.getByRole("button", { name: "Записаться", exact: true });
    await apply.click();
    const retry = page.getByRole("button", { name: "Повторить проверку" });
    await expect(retry).toBeEnabled();
    await expect(apply).toHaveCount(0);
    expect(calls).toEqual(["POST", "GET"]);
    await retry.click();
    await expect(
      page.getByRole("button", { name: "Заявка отправлена" }),
    ).toBeDisabled();
    await page.getByRole("button", { name: "Проверить статус" }).click();
    await expect(apply).toBeEnabled();
    await expect(page.getByText(/Заявка отклонена/)).toHaveCount(0);
    expect(calls).toEqual(["POST", "GET", "GET", "GET"]);
  });
}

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
      // Keep the old rejected props visible until the direct status read finishes.
      const gate = Promise.withResolvers<void>();
      await page.route("**/api/students/courses/921", async (route) => {
        await gate.promise;
        await route.fulfill({
          json: { id: 921, application_status: "rejected", is_enrolled: false },
        });
      });
      await apply.click();
      try {
        const sent = page.getByRole("button", { name: "Проверяем статус" });
        await expect(sent).toBeDisabled();
        await sent.evaluate((button) => (button as HTMLButtonElement).click());
        expect(posts).toBe(1);
      } finally {
        gate.resolve();
      }
      await expect(apply).toBeEnabled();
      await expect(
        page.getByText("Можно подать заявку повторно", { exact: true }),
      ).toBeVisible();
      expect(
        await apply.evaluate((node, previous) => node === previous, original),
      ).toBe(true);
      await apply.click();
      await expect.poll(() => posts).toBe(2);
    },
  );
}

for (const status of [201, 400]) {
  test(
    "Сбой чтения после " + status + " разрешает только повтор GET",
    async ({ page }) => {
      await page.goto("/api/theme-demo?role=student&start=catalog");
      await page.goto("/catalog/courses/921");
      await openCourseSections(page);
      const calls: string[] = [];
      await page.route("**/api/students/courses/921/apply", (route) => {
        calls.push(route.request().method());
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
      await page.route("**/api/students/courses/921", (route) => {
        calls.push(route.request().method());
        if (calls.length === 2) return route.fulfill({ status: 503, json: {} });
        if (calls.length === 3)
          return route.fulfill({
            json: {
              id: 922,
              application_status: "rejected",
              is_enrolled: false,
            },
          });
        return route.fulfill({
          json: {
            id: 921,
            application_status: calls.length === 4 ? "pending" : "rejected",
            is_enrolled: false,
          },
        });
      });
      const apply = page.getByRole("button", {
        name: "Записаться",
        exact: true,
      });
      await apply.click();
      const retry = page.getByRole("button", { name: "Повторить проверку" });
      await expect(retry).toBeEnabled();
      await expect(apply).toHaveCount(0);
      await retry.click();
      await expect(retry).toBeEnabled();
      await expect(apply).toHaveCount(0);
      await retry.click();
      await expect(
        page.getByRole("button", { name: "Заявка отправлена" }),
      ).toBeDisabled();
      await page.getByRole("button", { name: "Проверить статус" }).click();
      await expect(apply).toBeEnabled();
      expect(calls).toEqual(["POST", "GET", "GET", "GET", "GET"]);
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
        schema_version: 1,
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

test("Снимок сохраняет вложенные поля и не подставляет значения по умолчанию", () => {
  const original = { course_id: 919, revision: 7, content: settingsSnapshot };
  expect(snapshot.parse(original)).toEqual(original);
  for (const missing of [
    "id",
    "schema_version",
    "transcript",
    "content_url",
    "text_content",
    "file_ids",
    "homework",
    "tests",
    "questions",
    "options",
    "rules",
    "max_attempts",
    "hint_text",
    "generated_by_nn",
    "time_limit_seconds",
    "code_config",
    "hidden",
  ]) {
    const partial = JSON.parse(
      JSON.stringify(original, (key, value) =>
        key === missing ? undefined : value,
      ),
    );
    expect(snapshot.safeParse(partial).success, missing).toBe(false);
  }
});

for (const missing of [
  "description",
  "img_url",
  "theme",
  "materials",
  "questions",
]) {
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
        const content = structuredClone(settingsSnapshot);
        if (missing === "materials")
          Reflect.deleteProperty(content.modules[0], missing);
        else if (missing === "questions")
          Reflect.deleteProperty(
            content.modules[0].materials[0].tests[0],
            missing,
          );
        else Reflect.deleteProperty(content, missing);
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
