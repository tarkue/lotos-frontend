import { test, expect, mockSession, organization } from "./fixtures";
const video = "/catalog/courses/717/71/702";

test("возврат из урока работает по краю области и с клавиатуры", async ({
  page,
  isMobile,
}) => {
  await page.goto("/api/media-student");
  const back = page.getByRole("link", { name: "Вернуться к курсу" });
  await expect(back).toHaveAttribute("href", "/catalog/courses/717");
  await back.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(back).toBeFocused();
  await expect(back).toHaveCSS("outline-style", "solid");
  const bounds = await back.boundingBox();
  expect(bounds!.width).toBeGreaterThanOrEqual(44);
  expect(bounds!.height).toBeGreaterThanOrEqual(44);
  if (isMobile) await back.tap({ position: { x: 4, y: 4 } });
  else await back.press("Enter");
  await expect(page.getByRole("heading", { name: "О курсе" })).toBeVisible();
});

test("отзыв доступа скрывает загруженное видео и резервный текст до обновления", async ({
  page,
}) => {
  await mockSession(page, 1);
  let denied = false;
  await page.route("**/api/files/714/transcription", (r) =>
    denied ? r.fulfill({ status: 403, json: {} }) : r.continue(),
  );
  await page.goto(video);
  const download = page.getByRole("link", { name: "Скачать оригинал" });
  await expect(download).toBeVisible();
  await page.getByRole("button", { name: "Открыть · Расшифровка" }).click();
  await expect(
    page.getByRole("button", { name: "Перейти к 00:02" }),
  ).toBeVisible();
  const toggle = page.getByRole("button", { name: "Исходный текст урока" });
  const legacy = page.getByText("Прежний текст", { exact: true });
  const panel = legacy.locator("..");
  await expect(panel).toHaveAttribute("hidden", "until-found");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  // Chromium uses the same native beforematch path for fragment navigation and Find.
  await legacy.evaluate((paragraph) => {
    paragraph.id = "legacy-transcript";
    location.hash = paragraph.id;
  });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(legacy).toBeVisible();
  await toggle.press("Space");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toHaveAttribute("hidden", "until-found");
  denied = true;
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  const refresh = page.getByRole("button", { name: "Обновить · Расшифровка" });
  await expect(refresh).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
  await expect(download).toHaveCount(0);
  await expect(page.getByText("Прежний текст")).toHaveCount(0);
  await expect(toggle).toHaveCount(0);
  await expect(page.locator("#legacy-transcript")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Результат обработки" }),
  ).toHaveCount(0);
  denied = false;
  await refresh.click();
  await expect(download).toBeVisible();
  await expect(page.getByRole("switch", { name: "Субтитры" })).toBeVisible();
});

test("новый результат той же задачи заменяет повреждённый без повторного POST", async ({
  page,
}) => {
  await mockSession(page, 2);
  let repaired = false,
    writes = 0;
  await page.route("**/api/files/714/transcription", (r) => {
    if (r.request().method() === "POST") writes++;
    return r.fulfill({
      json: {
        status: "done",
        task_id: "same-job",
        result: {
          artifact_id: repaired ? "recovered" : "damaged",
          language: "ru",
          segment_count: 2,
        },
      },
    });
  });
  await page.route("**/api/files/714/transcription/result", (r) =>
    repaired ? r.continue() : r.fulfill({ status: 409, json: {} }),
  );
  await page.goto(video);
  const row = page.getByRole("region", { name: "Расшифровка", exact: true });
  await row.getByRole("button", { name: /Открыть/ }).click();
  await expect(row.getByRole("button", { name: /Повторить/ })).toBeVisible();
  repaired = true;
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(row.getByText("Готово")).toBeVisible();
  const open = row.getByRole("button", { name: /Открыть/ });
  if (await open.isVisible()) await open.click();
  await expect(
    row.getByRole("region", { name: "Результат обработки" }),
  ).toBeVisible();
  expect(writes).toBe(0);
});

test("нет запуска конспекта, когда в расшифровке нет речи", async ({
  page,
}) => {
  await mockSession(page, 2);
  await page.route("**/api/organization", (route) =>
    route.fulfill({
      json: { ...organization, features: { lecture_summaries: true } },
    }),
  );
  await page.route("**/api/files/714/transcription", (r) =>
    r.fulfill({ json: { status: "done", result: { segment_count: 0 } } }),
  );
  await page.route("**/api/files/714/transcription/result", (r) =>
    r.fulfill({ json: { text: "", segments: [] } }),
  );
  await page.route("**/api/files/714/summary", (r) =>
    r.fulfill({ json: { status: "not_requested" } }),
  );
  await page.goto(video);
  await page.getByRole("button", { name: "Открыть · Расшифровка" }).click();
  await expect(page.getByText("Речь не обнаружена")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Создать конспект/ }),
  ).toHaveCount(0);
  await expect(page.getByRole("switch", { name: "Субтитры" })).toHaveCount(0);
});
test("у ученика пропавший конспект сохраняет сообщение без команды запуска", async ({
  page,
}) => {
  await mockSession(page, 1);
  let stale = false;
  await page.route("**/api/files/714/summary", (r) =>
    r.fulfill({
      json: stale
        ? { status: "failed", error_code: "cache_missing" }
        : { status: "done" },
    }),
  );
  await page.route("**/api/files/714/summary/result", (r) => {
    stale = true;
    return r.fulfill({ status: 404, json: {} });
  });
  await page.goto(video);
  const row = page.getByRole("region", { name: "Конспект", exact: true });
  await row.getByRole("button", { name: /Открыть/ }).click();
  await expect(row.getByText("Результат недоступен")).toBeVisible();
  await expect(
    row.getByRole("button", { name: /Повторить|Создать конспект/ }),
  ).toHaveCount(0);
  await expect(row.getByText(/Запустите обработку/)).toHaveCount(0);
  stale = false;
  await row.getByRole("button", { name: /Обновить/ }).click();
  await expect(row.getByText("Готово")).toBeVisible();
});

test("перемотка сообщает позицию в секундах и то же время, что видит ученик", async ({
  page,
}) => {
  await page.goto("/api/media-student");
  const seek = page.getByRole("slider", { name: "Перемотка" });
  const clock = page.getByRole("timer");
  const check = async (second: number) => {
    const phrase = "0:0" + second + " из 0:05";
    await expect(seek).toHaveAttribute("aria-valuetext", phrase);
    await expect(seek).toHaveAccessibleDescription(phrase);
    await expect(clock).toHaveAccessibleName(phrase);
    await expect(clock).toHaveText("0:0" + second + " / 0:05");
    await expect
      .poll(async () => Number(await seek.inputValue()))
      .toBeCloseTo(second, 2);
  };
  await check(0);
  await seek.press("End");
  await check(5);
  await expect(seek).toBeFocused();
  await seek.press("Home");
  await check(0);
  await seek.press("ArrowRight");
  await check(1);
  await page.getByRole("button", { name: "Открыть · Расшифровка" }).click();
  await page.getByRole("button", { name: "Перейти к 00:02" }).click();
  await check(2);
});
