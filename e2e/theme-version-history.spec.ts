import { type Page } from "@playwright/test";
import { test, expect, organization } from "./fixtures";

const root = "/api/courses/919";
const history = (page: Page) =>
  page.getByRole("region", { name: "История оформления" });
function countReads(page: Page) {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "GET" &&
      request.url().endsWith(root + "/versions")
    )
      requests.push(request.url());
  });
  return requests;
}
async function checkPicker(page: Page) {
  const picker = page.getByRole("combobox", {
    name: "Версия курса",
    exact: true,
  });
  await picker.press("ArrowDown");
  await expect(page.getByRole("option", { name: /Версия 2/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(picker).toHaveAttribute("aria-expanded", "false");
}

test("Оформление и переключатель используют один список публикаций", async ({
  page,
}) => {
  const reads = countReads(page);
  await page.goto("/api/theme-demo");
  await expect(history(page).getByRole("combobox")).toBeVisible();
  expect(reads).toHaveLength(1);
  await checkPicker(page);
  expect(reads).toHaveLength(1);
});

test("Отключённая история темы не читает версии и не использует список из меню", async ({
  page,
}) => {
  const reads = countReads(page);
  await page.route("**/api/organization", (route) =>
    route.fulfill({ json: organization }),
  );
  await page.goto("/api/theme-demo");
  const denied = history(page).getByText(/недоступно на вашем тарифе/);
  await expect(denied).toBeVisible();
  expect(reads).toHaveLength(0);
  await checkPicker(page);
  expect(reads).toHaveLength(1);
  await expect(denied).toBeVisible();
  await expect(history(page).getByRole("combobox")).toHaveCount(0);
});

test("Открытие первого черновика из оформления обновляет общий список", async ({
  page,
}) => {
  const reads = countReads(page);
  await page.route("**/api/courses/919/draft", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({
          status: 404,
          json: { detail: "Open a course draft first" },
        })
      : route.fulfill({ json: { revision: 1 } }),
  );
  await page.goto("/api/theme-demo");
  const section = history(page);
  await section.getByRole("combobox").press("ArrowDown");
  await page.getByRole("option", { name: /Версия 2/ }).click();
  await section.getByRole("button", { name: "Проверить черновик" }).click();
  await section.getByRole("button", { name: "Открыть черновик" }).click();
  await expect(
    section.getByRole("button", { name: "Восстановить в черновик" }),
  ).toBeVisible();
  await expect.poll(() => reads.length).toBe(2);
  await checkPicker(page);
  expect(reads).toHaveLength(2);
});
