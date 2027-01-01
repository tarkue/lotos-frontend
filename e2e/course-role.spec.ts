import { expect, mockSession, test, openCourseSections } from "./fixtures";

for (const role of [0, 1, 2, 3]) {
  test("Доступ к добавлению модуля, роль " + role, async ({ page }, info) => {
    if (role)
      await mockSession(
        page,
        role,
        ["", "access_token-test", "documents-teacher", "documents-admin"][role],
      );
    await page.goto("/catalog/courses/42");
    const add = page.getByRole("button", { name: "Добавить модуль" });
    await expect(page.getByRole("heading", { name: "О курсе" })).toBeVisible();
    if (role)
      await expect(
        page.getByRole("link", { name: "Мой профиль" }),
      ).toBeVisible();
    if (process.env.MODULE_PROOF)
      await page.screenshot({
        path:
          "evidence/round2/foundation/" +
          process.env.MODULE_PROOF +
          "-course-" +
          role +
          "-" +
          info.project.name +
          ".png",
        fullPage: true,
      });
    if (role < 2) {
      await expect(add).toHaveCount(0, { timeout: 2500 });
      return;
    }
    await add.press("Enter");
    await expect(
      page.getByRole("button", { name: "Создать", exact: true }),
    ).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event("lotos:logout")));
    await expect(add).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Создать", exact: true }),
    ).toHaveCount(0);
  });
}

test("Публичная карточка не даёт преподавателю право редактирования", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  await page.goto("/catalog/courses/43");
  await expect(page.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "О курсе" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Добавить модуль" }),
  ).toHaveCount(0);
});

test("Действие скрыто до загрузки профиля и при смене роли", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/users/profile",
    async (r) => {
      await gate;
      await r.fallback();
    },
    { times: 1 },
  );
  await page.goto("/catalog/courses/42");
  const add = page.getByRole("button", { name: "Добавить модуль" });
  await expect(page.getByRole("heading", { name: "О курсе" })).toBeVisible();
  await expect(add).toHaveCount(0);
  release();
  await expect(add).toBeVisible();
  await mockSession(page, 1);
  await page.reload();
  await expect(page.getByRole("link", { name: "Мой профиль" })).toBeVisible();
  await expect(add).toHaveCount(0);
});

test("Отзыв прав при создании оставляет ввод и не открывает модуль", async ({
  page,
}) => {
  await mockSession(page, 2, "documents-teacher");
  let attempts = 0;
  await page.route("**/api/teacher/courses/42/modules", (r) => {
    attempts++;
    expect(r.request().method()).toBe("POST");
    expect(r.request().postDataJSON()).toEqual({
      title: "Новая тема",
      position: 1,
    });
    return r.fulfill({ status: 403, json: { detail: "Доступ закрыт" } });
  });
  await page.goto("/catalog/courses/42");
  await page.getByRole("button", { name: "Добавить модуль" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Создать модуль" });
  const input = dialog.getByRole("textbox", { name: "Название модуля" });
  const submit = dialog.getByRole("button", { name: "Создать", exact: true });
  await expect(submit).toBeDisabled();
  await input.fill("Новая тема");
  await submit.press("Enter");
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(input).toHaveValue("Новая тема");
  await expect(page).toHaveURL(/\/catalog\/courses\/42$/);
  expect(attempts).toBe(1);
});

test("Escape возвращает фокус на добавление модуля после Tab", async ({
  page,
}, info) => {
  await mockSession(page, 2, "documents-teacher");
  await page.goto("/catalog/courses/42");
  const add = page.getByRole("button", { name: "Добавить модуль" });
  await expect(add).toBeVisible();
  await openCourseSections(page);
  await page.getByRole("link", { name: "Настройки курса" }).focus();
  await page.keyboard.press("Tab");
  await expect(add).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  const close = page
    .getByRole("dialog")
    .getByRole("button", { name: "Закрыть", exact: true });
  await expect(close).toBeVisible();
  if (process.env.MODAL_PROOF)
    await page.screenshot({
      path:
        "evidence/round2/foundation/" +
        process.env.MODAL_PROOF +
        "-modal-" +
        info.project.name +
        ".png",
    });
  const bounds = await close.boundingBox();
  await page.keyboard.press("Escape");
  await expect(add).toBeFocused();
  expect(bounds).toMatchObject({ width: 44, height: 44 });
});
