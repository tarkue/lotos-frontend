import { expect, test } from "./fixtures";

test.use({
  launchOptions: {
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: ["--disable-features=OverlayScrollbar"],
  },
});

for (const standard of [16, 32]) {
  test(`Переход к палитре на 320 px — все подписи при ${standard} px`, async ({
    page,
    hasTouch,
  }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Page.setFontSizes", { fontSizes: { standard } });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/api/theme-demo");
    const capture = async (name: string) => {
      if (!process.env.REFLOW_EVIDENCE) return;
      const key = [
        process.env.REFLOW_EVIDENCE,
        hasTouch ? "touch" : "classic",
        standard,
        name,
      ].join("-");
      await page.screenshot({
        path: "evidence/round2/theme/" + key + ".png",
        animations: "disabled",
      });
    };
    const checkPage = async () => {
      await page.evaluate(() => document.fonts.ready);
      const width = await page.evaluate(() => ({
        client: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
      }));
      expect(width.client).toBe(hasTouch ? 320 : 305);
      expect.soft(width.scroll).toBe(width.client);
    };
    await page.goto("/catalog/courses/919/settings/about");
    const link = page.getByRole("link", { name: "Оформление" });
    await expect(link).toBeVisible();
    // Wait for the course sidebar to mount before measuring keyboard focus.
    await expect(
      page
        .getByRole("button", { name: /^Разделы курса,/ })
        .or(page.getByRole("link", { name: "Настройки курса", exact: true })),
    ).toBeVisible();
    await checkPage();
    await page
      .getByRole("link", { name: "Основные", exact: true })
      .press("Tab");
    await expect(link).toBeFocused();
    await expect(link).toHaveCSS("font-size", standard + "px");
    await capture("settings");
    const lines = await link.evaluate((el) => {
      const card = el.parentElement!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      const header = document.querySelector("header")!.getBoundingClientRect();
      const bounds = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const ring =
        parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      return {
        textFits:
          !el.textContent?.includes("→") &&
          Array.from(range.getClientRects()).every(
            (r) =>
              r.left >= card.left &&
              r.right <= card.right &&
              r.top >= header.bottom &&
              r.bottom <= window.innerHeight,
          ),
        ring:
          ring > 0 &&
          bounds.left - ring >= card.left &&
          bounds.right + ring <= card.right &&
          bounds.top - ring >= header.bottom &&
          bounds.bottom + ring <= window.innerHeight,
      };
    });
    expect.soft(lines).toEqual({ textFits: true, ring: true });
    const labels = page
      .locator("form label")
      .filter({ hasText: /Название курса|Описание курса/ });
    await expect(labels).toHaveCount(2);
    for (const label of await labels.all())
      expect
        .soft(await label.evaluate((el) => el.scrollWidth <= el.clientWidth))
        .toBe(true);
    const form = page.locator("form").filter({ hasText: "Изображение курса" });
    const overflowing = await form.evaluate((el) =>
      Array.from(el.querySelectorAll("label, button, p, span"))
        .filter(
          (node) => node.clientWidth && node.scrollWidth > node.clientWidth,
        )
        .map((node) => node.textContent),
    );
    expect.soft(overflowing).toEqual([]);
    if (hasTouch) await link.tap();
    else await link.click();
    const inputs = ["Основной", "Фон", "Акцент"];
    await expect(
      page.getByRole("textbox", { name: inputs[0], exact: true }),
    ).toBeVisible();
    await checkPage();
    for (const name of inputs) {
      const field = page.getByRole("textbox", { name, exact: true });
      await field.evaluate((el) => el.scrollIntoView({ block: "center" }));
      for (const state of ["rest", "focus"]) {
        if (state === "focus") await field.focus();
        await expect(field).toHaveValue(/^#[\dA-F]{6}$/);
        await expect(field).toHaveCSS("font-size", standard + "px");
        if (name === "Основной") await capture(state);
        const clipped = await field.evaluate((el) => {
          const label = (el as HTMLInputElement).labels![0];
          return {
            label: label.scrollWidth > label.clientWidth,
            hex: el.scrollWidth > el.clientWidth,
          };
        });
        expect
          .soft(clipped, name + " " + state)
          .toEqual({ label: false, hex: false });
      }
    }
  });
}
