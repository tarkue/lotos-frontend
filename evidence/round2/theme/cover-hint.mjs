import { chromium } from "@playwright/test";
for (const classic of [true, false]) {
  const b = await chromium.launch(
    classic
      ? {
          ignoreDefaultArgs: ["--hide-scrollbars"],
          args: ["--disable-features=OverlayScrollbar"],
        }
      : {},
  );
  try {
    for (const port of process.argv.slice(2))
      for (const standard of [32, 16]) {
        const page = await b.newPage({
          viewport: { width: 320, height: 640 },
          baseURL: "http://127.0.0.1:" + port,
          isMobile: !classic,
          hasTouch: !classic,
        });
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Page.setFontSizes", { fontSizes: { standard } });
        const issues = [],
          missing = [];
        page.on("pageerror", (e) => issues.push(e.message.slice(0, 120)));
        page.on("response", (r) => {
          if (r.status() >= 400)
            missing.push([r.status(), new URL(r.url()).pathname]);
        });
        page.on("console", (m) => {
          if (
            m.type() === "error" &&
            !m.text().includes("Failed to load resource")
          )
            issues.push(m.text().slice(0, 120));
        });
        await page.goto("/api/theme-demo");
        const result = [];
        for (const kind of ["cold", "reload"]) {
          if (kind === "cold")
            await page.goto("/catalog/courses/919/settings/about");
          else await page.reload();
          await page.evaluate(() => document.fonts.ready);
          await page
            .getByRole("link", { name: "Настройки курса", exact: true })
            .press("Tab");
          await page.screenshot({ animations: "disabled" });
          await page
            .getByText("Доступно 12", { exact: false })
            .first()
            .waitFor({ timeout: 7000 });
          const file = page.getByRole("button", { name: "Выбрать файл" });
          const hint = () =>
            file.evaluate((el) =>
              Boolean(
                document
                  .getElementById(el.getAttribute("aria-describedby"))
                  ?.innerText.includes("JPEG"),
              ),
            );
          const start = await hint();
          await file
            .locator("input")
            .setInputFiles({
              name: "test.txt",
              mimeType: "text/plain",
              buffer: Buffer.from("test"),
            });
          await page
            .getByText("Проверьте формат и размер файлов.")
            .waitFor({ timeout: 5000 });
          result.push([kind, start, await hint()]);
        }
        console.log({
          port,
          classic,
          standard,
          result,
          issues,
          missing: [...new Set(missing.map((a) => a.join(" ")))],
        });
        await page.close();
      }
  } finally {
    await b.close();
  }
}
