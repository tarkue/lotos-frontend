import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

async function composition(page: Page) {
  const mark = page
    .locator('header a[href="/catalog/all"]')
    .getByAltText("Логотип курса");
  await expect(mark).toHaveJSProperty("naturalWidth", 96);
  await expect(mark).toBeVisible();
  await expect(
    page.getByRole("main").getByAltText("Логотип курса"),
  ).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  return mark.evaluate((el) => {
    const box = el.closest("header")!.getBoundingClientRect();
    const logo = el.getBoundingClientRect();
    return {
      logo: [logo.left - box.left, logo.top - box.top, logo.width, logo.height],
      overflow: Math.max(
        0,
        logo.bottom - box.bottom,
        box.top - logo.top,
        document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    };
  });
}

for (const standard of [16, 32]) {
  test(`Предпросмотр и курс ученика — один логотип в шапке при ${standard} px`, async ({
    page,
    browser,
    hasTouch,
    baseURL,
  }) => {
    const student = await browser.newPage({
      baseURL,
      isMobile: hasTouch,
      hasTouch,
    });
    try {
      for (const current of [page, student]) {
        const cdp = await current.context().newCDPSession(current);
        await cdp.send("Page.setFontSizes", { fontSizes: { standard } });
        await current.setViewportSize({ width: 320, height: 640 });
      }
      await page.goto("/api/theme-demo");
      await page.getByLabel("Основной", { exact: true }).fill("#0D5B53");
      const png = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 96;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#0D5B53";
        ctx.fillRect(0, 0, 96, 96);
        ctx.fillStyle = "#FFEAB5";
        ctx.translate(48, 48);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-22, -22, 44, 44);
        return canvas.toDataURL().split(",")[1];
      });
      await page.getByLabel("Выбрать логотип").setInputFiles({
        name: "course.png",
        mimeType: "image/png",
        buffer: Buffer.from(png, "base64"),
      });
      const preview = await composition(page);
      if (process.env.EVIDENCE)
        await page.screenshot({
          path: process.env.EVIDENCE + "/preview-320.png",
        });
      await page.getByRole("button", { name: "Сохранить оформление" }).click();
      await expect(page.getByText("Оформление сохранено.")).toBeFocused();
      // Separate identities share only the mock course, never authentication.
      await student.goto("/api/theme-demo?role=student&start=catalog");
      await student
        .context()
        .addCookies(
          (await page.context().cookies()).filter(
            (c) => c.name === "theme_demo",
          ),
        );
      await student.getByRole("link", { name: /Основы композиции/ }).click();
      await expect(student.getByText("Работа с формой и цветом")).toBeVisible();
      await expect(
        student
          .getByRole("main")
          .getByRole("heading", { name: "Основы композиции" }),
      ).toHaveCSS("color", "rgb(42, 42, 42)");
      for (const width of hasTouch ? [320, 390] : [320, 390, 768, 1440]) {
        const size = { width, height: width >= 768 ? 900 : 640 };
        await page.setViewportSize(size);
        await student.setViewportSize(size);
        const form = await composition(page);
        const published = await composition(student);
        if (process.env.EVIDENCE && (width === 320 || width === 1440))
          await student.screenshot({
            path: process.env.EVIDENCE + "/student-" + width + ".png",
          });
        const key = [hasTouch ? "touch" : "desktop", width, standard].join("-");
        if (width === 320)
          expect.soft(form, "до и после сохранения").toEqual(preview);
        expect.soft(published, key).toEqual(form);
        expect.soft(published.overflow).toBe(0);
        if (process.env.PREVIEW_EVIDENCE) {
          console.log(key, JSON.stringify({ form, published }));
          if (hasTouch || width === 1440) {
            for (const current of [page, student]) {
              const side = current === page ? "editor" : "student";
              if (standard === 32) {
                await current
                  .getByAltText("Логотип курса")
                  .evaluate((el) =>
                    el.parentElement!.scrollIntoView({ block: "center" }),
                  );
              } else await current.evaluate(() => window.scrollTo(0, 0));
              await current.screenshot({
                path:
                  "evidence/round2/theme/" +
                  process.env.PREVIEW_EVIDENCE +
                  "-" +
                  key +
                  "-" +
                  side +
                  ".png",
                animations: "disabled",
              });
            }
          }
        }
      }
    } finally {
      await student.close();
    }
  });
}
