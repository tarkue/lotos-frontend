// Reproduce the navigations in settings-404.spec.ts without HMR or saved cookies.
import { chromium, expect } from "@playwright/test";
import path from "node:path";

const browser = await chromium.launch();
try {
  for (const port of process.argv.slice(2)) {
    for (const js of [false, true]) {
      const mode = js ? "js" : "nojs";
      for (let round = 1; round <= 3; round++) {
        const page = await browser.newPage({
          baseURL: "http://127.0.0.1:" + port,
          viewport: { width: 1440, height: 900 },
          javaScriptEnabled: js,
        });
        const errors = [];
        const requests = [];
        page.on("pageerror", (error) => errors.push(error.message.slice(0, 120)));
        page.on("response", (response) => {
          const request = response.request();
          if (new URL(response.url()).pathname !== "/catalog/all") return;
          if (request.isNavigationRequest()) requests.push("document " + response.status());
          else if (request.headers().rsc) requests.push("RSC " + response.status());
        });
        const catalog = async (source) => {
          await expect(page).toHaveURL(/\/catalog\/all(?:\?.*)?$/);
          const heading = page.getByRole("heading", { name: "Каталог курсов" });
          const search = page.getByRole("searchbox");
          await expect(heading).toBeInViewport({ ratio: 1, timeout: 15000 });
          await expect(search).toBeInViewport({ ratio: 1 });
          console.log(
            port, mode, round, source, requests.join(", ") || "client cache",
            "heading + search visible", "page errors", errors.length,
          );
          if (round === 1 && ["missing", "direct"].includes(source)) {
            await page.screenshot({
              path: path.join(import.meta.dirname, [port, mode, source].join("-") + ".png"),
              animations: "disabled",
            });
          }
          expect(errors).toHaveLength(0);
          expect(requests.every((entry) => entry.endsWith(" 200"))).toBe(true);
        };
        try {
          for (const [name, url] of [
            ["foreign", "/api/theme-demo?role=foreign"],
            ["about", "/catalog/courses/919/settings/about"],
            ["missing", "/missing-settings-test"],
          ]) {
            requests.length = 0;
            const first = await page.goto(url);
            const reload = await page.reload();
            console.log(port, mode, round, name, first.status(), reload.status());
            expect([first.status(), reload.status()]).toEqual([404, 404]);
            if (js && name !== "missing")
              await expect(page.locator("html#__next_error__")).toHaveCount(0, { timeout: 15000 });
            const exit = page.getByRole("link", { name: "В каталог курсов" });
            await expect(exit).toHaveCount(1);
            await exit.click();
            await catalog(name);
          }
          requests.length = 0;
          await page.goto("/api/theme-demo?start=catalog");
          await catalog("direct");
          requests.length = 0;
          await page.reload();
          await catalog("reload");
        } catch (error) {
          console.error(port, mode, round, requests, errors);
          await page.screenshot({
            path: path.join(import.meta.dirname, [port, mode, round, "error"].join("-") + ".png"),
          });
          throw error;
        } finally {
          await page.close();
        }
      }
    }
  }
} finally {
  await browser.close();
}
