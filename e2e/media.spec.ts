import { readFileSync } from "node:fs";
import { expect, mockSession, organization, test } from "./fixtures";
const lesson = "/catalog/courses/717/71/701";
const task_id = "12345678-1234-4567-8123-123456789012";
test("ученик читает готовые материалы и скачивает файлы без управления", async ({
  page,
}) => {
  await mockSession(page, 1);
  const writes: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST" || req.url().includes("/713/document"))
      writes.push(req.url());
  });
  await page.goto(lesson);
  const toggle = page.getByRole("button", { name: "Открыть · Расшифровка" });
  await toggle.press("Enter");
  await page.keyboard.press("Tab");
  const subtitles = page.getByRole("button", { name: "Скачать субтитры SRT" });
  await expect(subtitles).toBeFocused();
  await expect(subtitles).toHaveCSS("outline-style", "solid");
  await expect(
    page.getByText("Вода испаряется с поверхности океана."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Свернуть · Расшифровка" }),
  ).toHaveAttribute("aria-expanded", "true");
  const stamp = page.getByText("00:02", { exact: true });
  expect(
    await stamp.evaluate(
      (el) =>
        el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1,
    ),
  ).toBe(true);
  for (const [name, file] of [
    ["Скачать субтитры SRT", "transcription-711.srt"],
    ["Скачать субтитры VTT", "transcription-711.vtt"],
    ["Скачать PDF · Презентация в PDF", "presentation-712.pdf"],
  ]) {
    const event = page.waitForEvent("download");
    await page.getByRole("button", { name, exact: true }).click();
    const download = await event;
    expect(download.suggestedFilename()).toBe(file);
    if (file.endsWith(".vtt"))
      expect(readFileSync(await download.path(), "utf8")).toMatch(/^WEBVTT/);
  }
  await page.getByRole("button", { name: "Открыть · Конспект" }).click();
  await expect(page.getByText("Конденсация", { exact: true })).toBeVisible();
  await expect(page.getByText("Целостность файла")).toHaveCount(0);
  expect(writes).toEqual([]);
});
test("преподаватель повторяет задание, видит результат и проверяет файл", async ({
  page,
}) => {
  await mockSession(page, 2);
  await page.goto(lesson);
  const doc = page.getByRole("region", {
    name: "Текст документа",
    exact: true,
  });
  const focus = await doc.evaluateHandle((region) => {
    const names: string[] = [];
    region.addEventListener("focusin", ({ target }) => {
      if (target instanceof HTMLElement)
        names.push(target.textContent?.trim() ?? "");
    });
    return names;
  });
  await doc.getByRole("button", { name: /Повторить/ }).press("Enter");
  await expect(doc.getByRole("status")).toBeFocused();
  await expect(doc.getByRole("button", { name: /Открыть/ })).toBeFocused();
  expect(await focus.jsonValue()).toEqual([
    "Повторить",
    "В очереди",
    "Открыть",
  ]);
  await page.keyboard.press("Enter");
  await expect(
    doc.getByText("Выпишите виды облаков.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(doc.getByRole("button", { name: /Открыть/ })).toBeVisible();
  const check = page.getByRole("region", { name: "Целостность файла" }).first();
  await check.getByRole("button").click();
  await expect(check.getByText("В очереди")).toBeVisible();
  await page.reload();
  await expect(check.getByText("Готово")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("расшифровка, опрос и отдельный запуск конспекта", async ({ page }) => {
  await mockSession(page, 2);
  await page.route("**/api/organization", (r) =>
    r.fulfill({
      json: { ...organization, features: { lecture_summaries: true } },
    }),
  );
  let sawProcessing = false;
  const calls: string[] = [];
  for (const kind of ["transcription", "summary"]) {
    await page.route("**/api/files/714/" + kind, (r) => {
      const post = r.request().method() === "POST";
      if (post) calls.push(kind);
      return r.fulfill({
        status: post ? 202 : 200,
        json: {
          task_id,
          status:
            post || (!sawProcessing && calls.includes(kind))
              ? "processing"
              : calls.includes(kind)
                ? "done"
                : "not_requested",
        },
      });
    });
  }
  await page.goto("/catalog/courses/717/71/702");
  await page.getByRole("button", { name: /Расшифровать/ }).press("Enter");
  await expect(page.getByText("В обработке")).toBeVisible();
  sawProcessing = true;
  await page.getByRole("button", { name: /Создать конспект/ }).click();
  await expect(
    page.getByRole("button", { name: "Открыть · Конспект" }),
  ).toBeVisible();
  await expect(page.getByText("Прежний текст")).toHaveCount(0);
  expect(calls).toEqual(["transcription", "summary"]);
});
test("администратор восстанавливает потерянный PDF, отказ сервера виден", async ({
  page,
}) => {
  await mockSession(page, 3);
  await page.route("**/api/files/712/presentation", (r) =>
    r.request().method() === "POST"
      ? r.fulfill({ status: 403, json: { detail: "Forbidden" } })
      : r.fulfill({
          json: { status: "failed", task_id, error_code: "cache_missing" },
        }),
  );
  await page.goto(lesson);
  const pdf = page.getByRole("region", {
    name: "Презентация в PDF",
    exact: true,
  });
  await pdf.getByRole("button", { name: /Повторить/ }).click();
  await expect(pdf.getByRole("alert")).toContainText("Недостаточно прав");
});

test("старт извлечения отличается от отказа в доступе и других 404", async ({
  page,
}) => {
  await mockSession(page, 2);
  let requested = false;
  await page.route("**/api/files/713/document", (r) => {
    if (r.request().method() === "POST") requested = true;
    return requested
      ? r.fulfill({ status: 202, json: { status: "done", task_id } })
      : r.fulfill({
          status: 404,
          json: { detail: "Extraction has not been requested" },
        });
  });
  await page.route("**/api/files/713/document/result", (r) =>
    r.fulfill({ contentType: "text/plain", body: "<strong>Пример</strong>" }),
  );
  await page.route("**/api/files/712/presentation", (r) =>
    r.fulfill({ status: 404, json: { detail: "File not found" } }),
  );
  await page.route("**/api/files/711/summary", (r) =>
    r.fulfill({ json: { status: "not_requested" } }),
  );
  await page.goto(lesson);
  await expect(page.getByText("Недоступно на вашем тарифе")).toBeVisible();
  await expect(page.getByRole("button", { name: /Создать PDF/ })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: /Обновить · Презентация/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Извлечь текст/ }).click();
  await page.getByRole("button", { name: /Открыть · Текст документа/ }).click();
  await expect(page.getByText("<strong>Пример</strong>")).toBeVisible();
});

test("таймкод переводит плеер к фрагменту урока", async ({ page }) => {
  await mockSession(page, 1);
  const clip = readFileSync("stories/static/player-sample.mp4");
  await page.route("**/api/files/714/download", (r) =>
    r.fulfill({
      body: clip,
      contentType: "video/mp4",
      status: 206,
      headers: {
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes 0-${clip.length - 1}/${clip.length}`,
      },
    }),
  );
  await page.route("**/api/files/714/transcription/result", (r) =>
    r.fulfill({ json: { segments: [{ start: 2, text: "Облака" }] } }),
  );
  await page.goto("/catalog/courses/717/71/702");
  await expect
    .poll(() =>
      page.locator("video").evaluate((v: HTMLVideoElement) => v.readyState),
    )
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Открыть · Расшифровка" }).click();
  await page.getByText("Исходный текст урока").click();
  await expect(page.getByText("Прежний текст")).toBeVisible();
  await page.getByRole("button", { name: "Перейти к 00:02" }).click();
  await expect
    .poll(() =>
      page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime),
    )
    .toBeCloseTo(2);
});

test("при сбое чтения расшифровки остаётся прежний текст", async ({ page }) => {
  await mockSession(page, 1);
  await page.route("**/api/files/714/transcription/result", (r) =>
    r.fulfill({ status: 503, json: {} }),
  );
  await page.goto("/catalog/courses/717/71/702");
  await page
    .getByRole("button", { name: "Открыть · Расшифровка" })
    .press("Enter");
  await expect(page.getByText("Прежний текст", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Загрузить снова" }),
  ).toBeVisible();
});

test("ошибка потерянного ответа исчезает после подтверждения запуска", async ({
  page,
}) => {
  await mockSession(page, 2);
  let sent = false;
  await page.route("**/api/files/712/presentation", (r) => {
    if (r.request().method() === "POST") {
      sent = true;
      return r.abort();
    }
    return r.fulfill({ json: { status: sent ? "done" : "not_requested" } });
  });
  await page.goto(lesson);
  const pdf = page.getByRole("region", {
    name: "Презентация в PDF",
    exact: true,
  });
  await pdf.getByRole("button", { name: /Создать PDF/ }).click();
  await expect(pdf.getByText("Готово")).toBeVisible();
  await expect(pdf.getByRole("alert")).toHaveCount(0);
});

test("после утраты готового PDF статус перечитывается и доступна конвертация", async ({
  page,
}) => {
  await mockSession(page, 2);
  let lost = false;
  await page.route("**/api/files/712/presentation/pdf", (r) => {
    lost = true;
    return r.fulfill({
      status: 404,
      json: { detail: "PDF is not available; check presentation status" },
    });
  });
  await page.route("**/api/files/712/presentation", (r) => {
    if (r.request().method() === "POST") lost = false;
    return r.fulfill({
      json: lost
        ? { status: "failed", error_code: "cache_missing", task_id }
        : { status: "done", task_id },
    });
  });
  await page.goto(lesson);
  const pdf = page.getByRole("region", {
    name: "Презентация в PDF",
    exact: true,
  });
  await pdf.getByRole("button", { name: /Скачать PDF/ }).click();
  await pdf.getByRole("button", { name: /Повторить/ }).click();
  await expect(pdf.getByText("Готово")).toBeVisible();
  await expect(pdf.getByRole("alert")).toHaveCount(0);
  expect(lost).toBe(false);
});
