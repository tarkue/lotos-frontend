import type { Locator } from "@playwright/test";

export async function chooseOption(field: Locator, label: string | RegExp) {
  await field.press("ArrowDown");
  await field.page().getByRole("option", { name: label, exact: true }).click();
}
