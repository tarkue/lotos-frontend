import type { Page } from "@playwright/test";

export async function openLessonCreator(page: Page) {
  await page.goto("/api/exam-teacher");
  const create = page.getByRole("button", { name: "Создать урок" });
  const management = page.getByRole("button", { name: "Управление модулем" });
  await create.or(management).first().waitFor();
  if (await management.isVisible()) await management.click();
  await create.click();
}
