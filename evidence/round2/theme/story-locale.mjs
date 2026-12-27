import { chromium, expect } from "@playwright/test";
import path from "node:path";
const [port, prefix, expected = "ru", explicit] = process.argv.slice(2);
const baseURL = "http://127.0.0.1:" + port;
const id = "паттерны-оформление-курса--";
const screenshot = (name) => ({
  path: path.join(import.meta.dirname, prefix + "-" + name + ".png"),
  animations: "disabled",
});
const browser = await chromium.launch();
try {
  const mobile = await browser.newPage({
    baseURL,
    viewport: { width: 320, height: 640 },
    hasTouch: true,
    isMobile: true,
  });
  const cdp = await mobile.context().newCDPSession(mobile);
  await cdp.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
  const response = await mobile.goto(
    "/iframe.html?viewMode=story&id=" + id + "reset",
  );
  expect(await response.text()).toContain('<html lang="' + expected + '">');
  await expect(mobile.locator("html")).toHaveAttribute("lang", expected);
  const dialog = mobile.getByRole("dialog", { name: "Сбросить тему?" });
  await expect(dialog).toBeVisible({ timeout: 20000 });
  await mobile.evaluate(() => document.fonts.ready);
  const heading = dialog.getByRole("heading");
  await expect(heading).toHaveCSS("font-size", "36px");
  const warning = dialog.getByText(/Ученики сразу увидят/);
  await expect(warning).toHaveCSS("font-size", "32px");
  const lines = await heading.evaluate((el) => {
    const text = el.firstChild,
      range = document.createRange(),
      rows = new Map();
    for (let i = 0; i < text.length; i++) {
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const y = range.getBoundingClientRect().top;
      rows.set(y, (rows.get(y) || "") + text.data[i]);
    }
    return [...rows.values()];
  });
  console.log("Reset", expected, "320×640, 32 px", JSON.stringify(lines));
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(
    0,
  );
  await mobile.screenshot(screenshot("320-start"));
  await mobile.keyboard.press("End");
  await expect(
    dialog.getByRole("button", { name: "Сбросить", exact: true }),
  ).toBeInViewport({ ratio: 1 });
  await mobile.screenshot(screenshot("320-end"));
  await mobile.close();
  const manager = await browser.newPage({
    baseURL,
    viewport: { width: 1440, height: 900 },
  });
  manager.on("pageerror", error=>console.log(error.message.slice(0,120)));
  const start = await manager.goto("/?path=/story/" + id + "reset");
  expect(await start.text()).toContain('<html lang="en">');
  await manager.getByText("Reset", { exact: true }).first().waitFor({timeout: 20000});
  const frame = manager.frameLocator("#storybook-preview-iframe");
  const root = frame.locator("#storybook-root");
  const steps = [
    "Reset",
    "Editor",
    ...(explicit ? ["Explicit English"] : []),
    "Reset",
  ];
  for (const [step, label] of steps.entries()) {
    if (step > 0)
      await manager.getByText(label, { exact: true }).first().click();
    if (label === "Reset")
      await expect(
        frame.getByRole("dialog", { name: "Сбросить тему?" }),
      ).toBeVisible({ timeout: 25000 });
    if (label === "Editor") {
      await expect(
        root.getByRole("button", { name: "Сохранить оформление" }),
      ).toBeVisible({ timeout: 15000 });
      await expect(frame.locator("dialog")).toHaveCount(0);
    }
    const special = label === "Explicit English";
    if (special) await expect(root.getByText("Deutsch")).toBeVisible();
    await expect(manager.locator("html")).toHaveAttribute("lang", "en");
    await expect(frame.locator("html")).toHaveAttribute("lang", expected);
    const state = await root.evaluate((el) => ({
      language: el.getAttribute("lang"),
      inherited: el.matches(":lang(ru)"),
      inner: el.querySelector("[lang=de]")?.lang ?? null,
    }));
    expect(state).toEqual({
      language: special ? "en-GB" : null,
      inherited: !special && expected === "ru",
      inner: special ? "de" : null,
    });
    console.log(
      "Manager en",
      step,
      label,
      "document",
      expected,
      "root",
      JSON.stringify(state),
    );
    await root.evaluate(() => document.fonts.ready);
    await manager.screenshot(screenshot("switch-" + step));
  }
} finally {
  await browser.close();
}
