import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

// Select the expected contract from the test runner, independently of the page.
export const production = process.env.E2E_PRODUCTION === "1";

export function trackCodeRequests(page: Page) {
  const requests: string[] = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (/\/code\/(run|submit)\/?$/.test(path)) requests.push(path);
  });
  return requests;
}

export async function expectCodeLocked(page: Page, requests: string[]) {
  const editor = page.getByRole("textbox", { name: "Код решения" });
  await expect(editor).toBeVisible();
  await expect(editor).toHaveJSProperty("readOnly", true);
  await expect(
    page
      .getByRole("region", { name: "Домашнее задание", exact: true })
      .getByText("Запуск и отправка кода отключены.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: /^(Запустить|Отправить решение)$/,
      includeHidden: true,
    }),
  ).toHaveCount(0);
  const source = await editor.inputValue();
  expect(source).not.toBe("");
  await editor.press("End");
  await editor.press("x");
  await expect(editor).toHaveValue(source);
  expect(requests).toEqual([]);
}
