import { test, expect } from "./fixtures";
import {
  expectCodeLocked,
  production,
  trackCodeRequests,
} from "./homework-code-helpers";
const codeSubmission = production
  ? "Начальный код доступен только для чтения без запуска и сдачи"
  : "Решение, отказ и повторная отправка";
test(codeSubmission, async ({ page }) => {
  const requests = trackCodeRequests(page);
  await page.goto("/api/homework-demo");
  const editor = page.getByRole("textbox", { name: "Код решения" });
  if (production) {
    await expectCodeLocked(page, requests);
    await expect(editor).toHaveValue("a, b = map(int, input().split())");
    return;
  }
  await expect(editor).toBeEditable();
  await editor.fill("print(5)");
  const run = page.getByRole("button", { name: "Запустить" });
  await editor.press("Tab");
  await expect(run).toBeFocused();
  await expect(run).toHaveCSS("outline-style", "solid");
  await run.press("Enter");
  await expect(
    page.getByRole("alert").filter({ hasText: "Недостаточно прав" }),
  ).toContainText("Недостаточно прав");
  await expect(editor).toHaveValue("print(5)");
  await expect(run).toBeFocused();
  const submit = page.getByRole("button", { name: "Отправить решение" });
  const denied = page.waitForResponse(
    (response) =>
      response.url().endsWith("/code/submit") && response.status() === 403,
  );
  await submit.press("Enter");
  await denied;
  await expect(submit).toBeFocused();
  await expect(editor).toHaveValue("print(5)");
  const path =
    "**/students/my-courses/912/modules/91/materials/901/homework/92/code/";
  const calls: string[] = [];
  for (const action of ["run", "submit"]) {
    await page.route(path + action, async (route) => {
      calls.push(action);
      expect(route.request().method()).toBe("POST");
      expect(route.request().postDataJSON()).toEqual({ source: "print(5)" });
      const json =
        action === "run"
          ? [
              { hidden: false, status: "passed" },
              { hidden: false, status: "wrong_answer", stdout: "5" },
            ]
          : [
              { hidden: false, status: "passed" },
              { hidden: false, status: "wrong_answer", stdout: "5" },
              { hidden: true, status: "runtime_error", diagnostic: "SECRET" },
            ];
      await route.fulfill({ json });
    });
  }
  await run.click();
  await expect(page.getByText("Неверный ответ")).toBeVisible();
  await expect(page.getByText("Скрытый пример 3")).toHaveCount(0);
  await page.getByRole("button", { name: "Отправить решение" }).click();
  await expect(page.getByText("Скрытый пример 3")).toBeVisible();
  await expect(page.getByText("SECRET")).toHaveCount(0);
  expect(calls).toEqual(["run", "submit"]);
  await expect(editor).not.toBeEditable();
  await expect(
    page.getByText("Решение отправлено преподавателю."),
  ).toBeVisible();
});
test("Преподаватель видит примеры без формы ученика", async ({ page }) => {
  await page.goto("/api/homework-teacher");
  await expect(
    page.getByRole("main").getByText("Python · 3.12 · default"),
  ).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Код решения" })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "Запустить" })).toHaveCount(0);
});
test("Создание задания с открытыми и скрытыми примерами", async ({
  page,
  isMobile,
}) => {
  await page.goto("/api/homework-teacher");
  if (isMobile)
    await page.getByRole("button", { name: "Управление модулем" }).click();
  await page.getByRole("button", { name: "Создать урок" }).click();
  await page.getByPlaceholder("Название урока").fill("Сумма");
  await page
    .getByRole("dialog")
    .getByText("Домашнее задание", { exact: true })
    .click();
  await page.getByRole("button", { name: "Далее" }).click();
  await page.getByRole("button", { name: "Код", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "H5P", exact: true }),
  ).toHaveCount(0);
  for (const id of ["language", "version"]) {
    const select = page.locator("#code-" + id);
    await select.press("ArrowDown");
    await select.press("Enter");
  }
  await page.getByLabel("Стартовый код").fill("print(5)");
  await page.getByLabel("Ввод (stdin)").fill("1 2");
  await page.getByLabel("Ожидаемый вывод (stdout)").fill("3");
  await page
    .getByRole("group", { name: "Скрытые примеры" })
    .getByText("Добавить пример")
    .click();
  await page.getByLabel("Ввод (stdin)").last().fill("2 3");
  await page.getByLabel("Ожидаемый вывод (stdout)").last().fill("5");
  await page.locator('input[type="datetime-local"]').fill("2027-01-12T12:00");
  await page.getByRole("button", { name: "Добавить блок" }).click();
  await page
    .locator('[aria-label="Описание задания"]')
    .locator("textarea,[contenteditable=true]")
    .first()
    .fill("Сложите числа");
  await page.getByRole("button", { name: "Пакет H5P" }).click();
  const packageId = page.getByLabel("Идентификатор пакета");
  await packageId.fill("https://example.com");
  const insert = page.getByRole("button", { name: "Вставить упражнение" });
  await expect(insert).toBeDisabled();
  await packageId.fill("fractions");
  await insert.click();
  await expect(page.getByText("fractions", { exact: true })).toBeVisible();
  await page.route("**/teacher/courses/912/modules/91/code-homework", (route) =>
    route.fulfill({ status: 201, json: { material_id: 902 } }),
  );
  const request = page.waitForRequest(
    "**/teacher/courses/912/modules/91/code-homework",
  );
  const reload = page.waitForEvent("load");
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await reload;
  await expect(
    page.getByRole("main").getByText("Python · 3.12 · default"),
  ).toBeVisible();
  expect((await request).method()).toBe("POST");
  expect((await request).postDataJSON()).toMatchObject({
    description: expect.stringContaining("```h5p\nfractions\n```"),
    title: "Сумма",
    allowed_formats: ["code"],
    code_config: {
      runtime: { language: "Python", version: "3.12", profile: "default" },
      public: [{ stdin: "1 2", stdout: "3" }],
      starter: "print(5)",
      hidden: [{ stdin: "2 3", stdout: "5" }],
    },
  });
});
test("Сохранённое решение и изолированный проигрыватель H5P", async ({
  page,
}) => {
  await page.route("https://h5p.example.test/**", (route) => route.abort());
  await page.goto("/api/homework-saved");
  const editor = page.getByRole("textbox", { name: "Код решения" });
  await expect(editor).toHaveValue("print(42)");
  await editor.press("Tab");
  await expect(editor).not.toBeFocused();
  await expect(editor).not.toBeEditable();
  await expect(
    page.getByRole("main").getByText("Пройдено 0 из 2"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Отправить решение" }),
  ).toHaveCount(0);
  const frame = page
    .getByRole("main")
    .locator('iframe[title="Упражнение H5P — fractions"]');
  await expect(frame).toHaveAttribute(
    "src",
    /^https:\/\/h5p\.example\.test\/\?id=fractions#parentOrigin=/,
  );
  await expect(frame).toHaveAttribute(
    "sandbox",
    "allow-scripts allow-same-origin",
  );
});
