import { settingsResponse } from "./settings-response";
import { expect, test } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await page.goto("/api/theme-demo");
  await expect(page.getByLabel("Основной", { exact: true })).toBeVisible();
});

test("Основные — отмена, ошибка сохранения и повтор перед переходом", async ({
  page,
}) => {
  const theme = page.getByRole("link", { name: "Оформление" });
  const dialog = page.getByRole("alertdialog");
  await page.getByRole("link", { name: "Основные" }).click();
  const title = page.getByLabel("Название курса", { exact: true });
  await title.fill("Новый заголовок");
  await theme.press("Enter");
  await dialog.getByText("Отмена").click();
  await expect(theme).toBeFocused();
  await expect(title).toHaveValue("Новый заголовок");
  const writes: string[] = [];
  await page.route("**/api/teacher/courses/919", (route) => {
    if (route.request().method() !== "PUT")
      return settingsResponse("Новый заголовок")(route);
    writes.push(route.request().postDataJSON().title);
    return route.fulfill({ status: writes.length === 1 ? 400 : 200, json: {} });
  });
  await theme.click();
  await dialog.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(
    page.getByText("Некорректные данные", { exact: true }),
  ).toBeVisible();
  await expect(title).toHaveValue("Новый заголовок");
  await theme.click();
  await dialog.getByRole("button", { name: "Сохранить", exact: true }).click();
  await expect(page.getByLabel("Основной", { exact: true })).toBeVisible();
  expect(writes).toEqual(["Новый заголовок", "Новый заголовок"]);
});

for (const tab of ["Основные", "Оформление"]) {
  test(
    tab + " — выбор черновика требует подтверждения и возвращает фокус",
    async ({ page }) => {
      const about = tab === "Основные";
      if (about) await page.getByRole("link", { name: tab }).click();
      const field = page.getByLabel(about ? "Описание курса" : "Основной", {
        exact: true,
      });
      const value = about ? "Новый текст" : "#123456";
      await field.fill(value);
      const picker = page.getByRole("combobox", {
        name: "Версия курса",
        exact: true,
      });
      const choose = async () => {
        await picker.press("ArrowDown");
        await page
          .getByRole("option", { name: "Черновик", exact: true })
          .click();
      };
      await choose();
      const dialog = page.getByRole("alertdialog");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(picker).toBeFocused();
      const control = page.getByText("Текущий курс", { exact: true });
      await expect(control).toBeInViewport({ ratio: 1 });
      expect(
        await control.evaluate(
          (el) =>
            el.getBoundingClientRect().top >=
            document.querySelector("header")!.getBoundingClientRect().bottom,
        ),
      ).toBe(true);
      await expect(field).toHaveValue(value);
      await choose();
      if (about) {
        await dialog.getByText("Не сохранять").click();
      } else {
        const write = page.waitForRequest(
          (r) => r.method() === "PUT" && r.url().endsWith("/919/theme"),
        );
        await dialog
          .getByRole("button", { name: "Сохранить", exact: true })
          .click();
        expect((await write).postDataJSON().palette.primary).toBe(value);
      }
      await expect(page).toHaveURL(
        "/catalog/courses/919/settings/" +
          (about ? "about" : "theme") +
          "?version=draft",
      );
    },
  );
}

test("Неполный HEX не сбрасывает соседние поля и их образцы", async ({
  page,
}) => {
  const primary = page.getByLabel("Основной", { exact: true });
  const background = page.getByLabel("Фон", { exact: true });
  await primary.fill("#123456");
  await background.fill("#12");
  await expect(primary).toHaveValue("#123456");
  await expect(page.getByLabel("Основной — выбрать цвет")).toHaveValue(
    "#123456",
  );
  await expect(background).toHaveAccessibleDescription(/HEX/);
  await expect(
    page.getByRole("button", { name: "Сохранить оформление" }),
  ).toBeDisabled();
  await expect
    .poll(() =>
      primary.evaluate((el) => {
        const label = (el as HTMLInputElement).labels![0];
        const style = getComputedStyle(label);
        return parseFloat(style.fontSize) * new DOMMatrix(style.transform).a;
      }),
    )
    .toBe(16);
});

test("Обычное сохранение обновляет исходные значения формы", async ({
  page,
}) => {
  await page.getByRole("link", { name: "Основные" }).click();
  const title = page.getByLabel("Название курса", { exact: true });
  await title.fill("Новый заголовок");
  await page.route(
    "**/api/teacher/courses/919",
    settingsResponse("Новый заголовок"),
  );
  await page.getByRole("button", { name: "Изменить", exact: true }).click();
  await expect(
    page.getByText("Изменения применены", { exact: true }),
  ).toBeVisible();
  await title.fill("Другое название");
  await title.fill("Новый заголовок");
  await page.getByRole("link", { name: "Оформление" }).click();
  await expect(page.getByLabel("Основной", { exact: true })).toBeVisible();
});
