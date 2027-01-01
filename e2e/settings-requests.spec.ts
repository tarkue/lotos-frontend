import { settingsSnapshot } from "./settings-response";
import { expect, openCourseSections, test } from "./fixtures";

test("Редактор видит ожидающие заявки и обновлённый список студентов", async ({
  page,
}) => {
  await page.goto("/api/theme-demo?mode=requests");
  await page.getByRole("link", { name: "Основные" }).click();
  await expect(page.getByText("Преподаватели", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Удалить курс" })).toHaveCount(
    0,
  );
  const approve = page.getByRole("button", { name: "Принять заявку" });
  await expect(approve).toHaveCount(2);
  const row = page.getByRole("row").filter({ hasText: "Лотова Анна" });
  await expect(row).toHaveCount(1);
  await row.getByRole("button", { name: "Принять заявку" }).click();
  await expect(page.getByText("Заявка принята")).toBeVisible();
  await expect(approve).toHaveCount(1);
  await expect(row).toHaveCount(1);
  await expect(row.getByRole("button")).toHaveCount(0);
  await page.getByRole("button", { name: "Отклонить заявку" }).click();
  await expect(approve).toHaveCount(0);
  await expect(row).toHaveCount(1);
});

test("Повторное чтение основных настроек после сохранения и очистки описания", async ({
  page,
}) => {
  await page.goto("/api/theme-demo?mode=requests");
  await page.getByRole("link", { name: "Основные" }).click();
  const title = page.getByLabel("Название курса", { exact: true });
  const description = page.getByLabel("Описание курса", { exact: true });
  await title.fill("  ");
  const save = page.getByRole("button", { name: "Изменить", exact: true });
  await expect(save).toBeDisabled();
  await title.fill("  Физика  ");
  await description.fill("");
  await save.click();
  await expect(page.getByText("Изменения применены")).toBeVisible();
  await page.reload();
  await expect(title).toHaveValue("Физика");
  await expect(description).toHaveValue("");
});

test("После отклонения ученик может подать заявку заново", async ({ page }) => {
  await page.goto("/api/theme-demo?role=student&start=catalog&mode=apply");
  await page.goto("/catalog/courses/921");
  await openCourseSections(page);
  const apply = page.getByRole("button", { name: "Записаться", exact: true });
  let calls = 0;
  await page.route("**/api/students/courses/921/apply", (route) => {
    expect(route.request().method()).toBe("POST");
    calls++;
    return calls === 1
      ? route.fulfill({ status: 403, json: {} })
      : route.continue();
  });
  await apply.click();
  await expect(
    page.getByText("Недостаточно прав для этого действия."),
  ).toBeVisible();
  await apply.click();
  await expect(
    page.getByText("Ожидайте подтверждение от учителя"),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Заявка отправлена" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Проверить статус" }),
  ).toBeEnabled();
  await page.reload();
  await openCourseSections(page);
  await expect(
    page.getByRole("button", { name: "Заявка отправлена" }),
  ).toBeDisabled();
  expect(calls).toBe(2);
});

for (const [detail, message] of [
  [
    "Student is already enrolled in this course",
    "Студент уже зачислен на курс.",
  ],
  ["Application status is already 'approved'", "Заявка уже обработана."],
]) {
  test("Ответ 400 при зачислении — " + message, async ({ page }) => {
    await page.goto("/api/theme-demo?mode=requests");
    await page.getByRole("link", { name: "Основные" }).click();
    await page.route("**/api/teacher/applications/72/approve", (route) =>
      route.fulfill({ status: 400, json: { detail } }),
    );
    await page.getByRole("button", { name: "Принять заявку" }).first().click();
    await expect(page.getByText(message)).toBeVisible();
  });
}

test("Версионный курс сохраняет тему только после подтверждения, сохраняя модули", async ({
  page,
}) => {
  await page.goto("/api/theme-demo");
  const color = page.getByLabel("Акцент", { exact: true });
  await color.fill("#123456");
  await page.route("**/api/courses/919/theme", (route) =>
    route.fulfill({
      status: 409,
      json: { detail: "Edit the course draft and request publication" },
    }),
  );
  const content = {
    ...settingsSnapshot,
    theme: {
      schema_version: 1,
      palette: { primary: "#223344", background: "#FFFFFF", accent: "#123455" },
      logo_file_id: 81,
    },
  };
  let writes = 0;
  await page.route("**/api/courses/919/draft", (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({ json: { course_id: 919, revision: 7, content } });
    const body = route.request().postDataJSON();
    expect(body.expected_revision).toBe(7);
    expect(body.content).toEqual({
      ...content,
      theme: expect.objectContaining({
        logo_file_id: 81,
        palette: expect.objectContaining({
          primary: "#223344",
          accent: "#123456",
        }),
      }),
    });
    writes++;
    if (writes === 2)
      return route.fulfill({
        json: { course_id: 919, revision: 8, content: body.content },
      });
    return route.fulfill({
      status: 409,
      json: { detail: "The draft changed; reload before saving or publishing" },
    });
  });
  await page.getByRole("button", { name: "Сохранить оформление" }).click();
  const confirm = page.getByRole("button", { name: /Сохранить в черновик/ });
  await expect(confirm).toBeVisible();
  expect(writes).toBe(0);
  await confirm.click();
  await expect(page.getByText(/Черновик изменился/)).toBeVisible();
  await expect(color).toHaveValue("#123456");
  expect(writes).toBe(1);
  await page.getByRole("button", { name: "Сохранить оформление" }).click();
  await confirm.click();
  await expect(
    page.getByText(/Оформление сохранено в черновике/),
  ).toBeVisible();
  expect(writes).toBe(2);
});
