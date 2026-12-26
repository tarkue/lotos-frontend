import type { Locator } from "@playwright/test";
import { test, expect, mockSession, organization } from "./fixtures";

const root = "/catalog/courses/717/71/";
const video = root + "702";

test("плеер и текст остаются доступны на всех ширинах урока", async ({
  page,
}, info) => {
  await mockSession(page, 1);
  const long = "осадки".repeat(90);
  await page.route("**/api/files/714/transcription/result", (route) =>
    route.fulfill({
      json: { text: long, segments: [{ start: 2, text: long }] },
    }),
  );
  await page.goto(video);
  const player = page.locator("media-controller");
  const cc = player.getByRole("switch", { name: "Субтитры" });
  await expect(cc).toBeVisible();
  await page.getByRole("button", { name: "Открыть · Расшифровка" }).click();
  const widths =
    info.project.name === "mobile"
      ? [320, 390]
      : [768, 985, 1024, 1159, 1160, 1440];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByText(long)).toBeVisible();
    const controls = player.locator('[role="button"],[role="switch"]');
    await expect(controls).toHaveCount(5);
    expect(
      await controls.evaluateAll((nodes) =>
        nodes.every((n) => {
          const rect = n.getBoundingClientRect();
          const frame = n.closest("media-controller")!.getBoundingClientRect();
          return (
            rect.width >= 44 &&
            rect.height >= 44 &&
            rect.left >= frame.left &&
            rect.right <= frame.right + 1 &&
            rect.bottom <= frame.bottom + 1
          );
        }),
      ),
      String(width),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      String(width),
    ).toBe(true);
    const region = page.getByRole("region", { name: "Результат обработки" });
    expect(
      await region.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
  }
});

test("дорожка VTT авторизована, включается с клавиатуры и не требует скачивания", async ({
  page,
}) => {
  await mockSession(page, 1);
  const track = page.waitForRequest((r) =>
    r.url().endsWith("/transcription/subtitles.vtt"),
  );
  await page.goto(video);
  const cc = page.getByRole("switch", { name: "Субтитры" });
  await expect(cc).toBeVisible();
  expect((await track).headers().authorization).toBe(
    "Bearer access_token-test",
  );
  await cc.press("Enter");
  await expect(cc).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "Открыть · Расшифровка" }).click();
  const videoElement = page.locator("video");
  for (const [time, text] of [
    ["00:00", "Вода испаряется."],
    ["00:02", "Образуются облака."],
  ]) {
    await page
      .getByRole("button", { name: "Перейти к " + time })
      .press("Enter");
    await expect(
      page.getByRole("button", { name: "Воспроизвести" }),
    ).toBeFocused();
    await expect
      .poll(() =>
        videoElement.evaluate((el) => {
          const video = el as HTMLVideoElement;
          if (video.seeking) return [];
          return Array.from(
            video.textTracks[0].activeCues ?? [],
            (c) => (c as VTTCue).text,
          );
        }),
      )
      .toEqual([text]);
    await expect(cc).toHaveAttribute("aria-checked", "true");
  }
  await page.getByRole("button", { name: "Воспроизвести" }).press("Enter");
  await expect
    .poll(() =>
      videoElement.evaluate((v) => {
        const video = v as HTMLVideoElement;
        return video.currentTime > 3
          ? Array.from(
              video.textTracks[0].activeCues ?? [],
              (cue) => (cue as VTTCue).text,
            )
          : [];
      }),
    )
    .toEqual(["Образуются облака."]);
  await cc.press("Space");
  await expect(cc).toHaveAttribute("aria-checked", "false");
  await expect(page.getByRole("button", { name: "Пауза" })).toBeVisible();
  await page.getByRole("button", { name: "Пауза" }).press("Enter");
});

test("возврат фокуса, соседний урок и курс доступны без вложенных кнопок", async ({
  page,
  isMobile,
}) => {
  await page.goto("/api/media-demo");
  const active = page
    .getByRole("complementary")
    .getByRole("link", { name: "Круговорот воды" });
  await expect(active).toHaveAttribute("aria-current", "page");
  const group = page.getByRole("region", {
    name: "Обработка файла Облака.pptx",
  });
  await expect(
    group.getByRole("button", { name: "Скачать оригинал Облака.pptx" }),
  ).toBeVisible();
  await expect(
    group.getByRole("button", { name: /Скачать PDF/ }),
  ).toBeVisible();
  if (isMobile) {
    const toggle = page.getByRole("button", { name: "Управление модулем" });
    await toggle.tap();
    const create = page.getByRole("button", { name: "Создать урок" });
    await expect(create).toBeVisible();
    await create.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(create).toBeHidden();
  }
  const open = page.getByRole("button", { name: "Открыть · Расшифровка" });
  await open.press("Enter");
  await page
    .getByRole("button", { name: "Скачать субтитры VTT" })
    .press("Escape");
  await expect(open).toBeFocused();
  await expect(page.locator("main a button")).toHaveCount(0);
  await open.click();
  await page.getByRole("link", { name: "Дальше" }).click();
  await expect(page).toHaveURL(video + "#lesson-heading");
  const heading = page.getByRole("heading", { name: "Видеоурок", exact: true });
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("switch", { name: "Субтитры" })).toBeVisible();
  await expect
    .poll(() => heading.evaluate((el) => el.getBoundingClientRect().top))
    .toBeGreaterThanOrEqual(72);
  await page.getByRole("link", { name: "Назад", exact: true }).press("Enter");
  await expect(page).toHaveURL(root + "701#lesson-heading");
  const previous = page.getByRole("heading", {
    name: "Круговорот воды",
    exact: true,
  });
  await expect(previous).toBeInViewport({ ratio: 1 });
  await expect
    .poll(() => previous.evaluate((el) => el.getBoundingClientRect().top))
    .toBeGreaterThanOrEqual(72);
  await page.getByRole("link", { name: "Вернуться к курсу" }).press("Enter");
  await expect(page.getByRole("heading", { name: "О курсе" })).toBeVisible();
  await page.getByRole("link", { name: "Видеоурок" }).click();
  await expect(page.getByRole("heading", { name: "Видеоурок" })).toBeVisible();
});

test("отказ в субтитрах допускает повтор и не мешает просмотру", async ({
  page,
}) => {
  await mockSession(page, 1);
  let denied = true;
  await page.route("**/api/files/714/transcription/subtitles.vtt", (route) =>
    denied
      ? route.fulfill({ status: 403, json: { detail: "Личные данные" } })
      : route.continue(),
  );
  await page.goto(video);
  await expect(page.getByText(/Не удалось загрузить субтитры/)).toBeVisible();
  await expect(page.getByText("Личные данные")).toHaveCount(0);
  await expect(page.locator("video")).toBeVisible();
  denied = false;
  await page
    .getByRole("button", { name: "Повторить загрузку субтитров" })
    .click();
  await expect(page.getByRole("switch", { name: "Субтитры" })).toBeVisible();
});

test("потеря текста после открытия позволяет заново запустить извлечение", async ({
  page,
}) => {
  await mockSession(page, 2);
  let lost = false;
  await page.route("**/api/files/713/document", (r) => {
    if (r.request().method() === "POST") lost = false;
    return r.fulfill({
      json: lost
        ? { status: "failed", error_code: "cache_missing" }
        : { status: "done" },
    });
  });
  await page.route("**/api/files/713/document/result", (r) => {
    lost = true;
    return r.fulfill({
      status: 409,
      json: { detail: "Document text unavailable" },
    });
  });
  await page.goto(root + "701");
  const doc = page.getByRole("region", {
    name: "Текст документа",
    exact: true,
  });
  await doc.getByRole("button", { name: /Открыть/ }).click();
  await doc.getByRole("button", { name: /Повторить/ }).click();
  await expect(doc.getByText("Готово")).toBeVisible();
  expect(lost).toBe(false);
});

test("пустой урок, длинные имена и отказ не ломают урок и навигацию", async ({
  page,
}) => {
  await page.goto("/api/media-student?state=empty");
  await expect(
    page.getByRole("main").getByText("В уроке пока нет файлов."),
  ).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
  for (const role of ["student", "demo"]) {
    await page.goto("/api/media-" + role + "?state=long");
    await expect(
      page.getByRole("heading", { name: /практикумпрактикум/ }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Открыть · Расшифровка" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  await page.goto("/api/media-student?state=denied");
  await expect(page.getByText("Видео недоступно.")).toBeVisible();
  await expect(page.getByText("Статус недоступен")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Скачать оригинал" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Проверить|Расшифровать|Повторить ·/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Вернуться к курсу" }),
  ).toBeVisible();
});

test("ученик возвращается в курс с отметкой только у изученного урока", async ({
  page,
}) => {
  await page.goto("/api/media-student?start=courses");
  await page.getByText("География", { exact: true }).first().click();
  await page.getByRole("link", { name: "Видеоурок" }).click();
  await page.getByRole("button", { name: "Отметить изученным" }).click();
  const done = page.getByRole("button", { name: "Изучено", exact: true });
  await expect(done).toBeDisabled();
  await page.reload();
  await expect(done).toBeDisabled();
  await page.getByRole("link", { name: "Вернуться к курсу" }).click();
  const completed = page.getByRole("link", { name: "Видеоурок Изучено" });
  const checkCourse = async () => {
    const mark = completed.getByRole("img", { name: "Изучено" });
    await expect(mark).toBeVisible();
    await expect(mark).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await expect(
      page.getByRole("link", { name: "Круговорот воды", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("img", { name: "Изучено" })).toHaveCount(1);
  };
  await checkCourse();
  await page.reload();
  await checkCourse();
  await completed.click();
  await expect(done).toBeDisabled();
  await page.getByRole("link", { name: "Назад", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Отметить изученным" }),
  ).toBeEnabled();
});

test("длинные уроки открываются с начала заголовка под шапкой", async ({
  page,
}) => {
  for (const role of ["demo", "student"]) {
    await page.goto("/api/media-" + role + "?state=long");
    const next = { name: "Дальше", title: /^Видеоурок/ };
    const back = { name: "Назад", title: /^Круговорот воды/ };
    for (const { name, title } of role === "demo"
      ? [next, back]
      : [back, next]) {
      await page.getByRole("link", { name, exact: true }).click();
      const h1 = page.getByRole("heading", { level: 1, name: title });
      await expect(h1).toBeVisible();
      await expect
        .poll(() =>
          h1.evaluate((h) => {
            const bounds = h.getBoundingClientRect();
            const header = document
              .querySelector("header")!
              .getBoundingClientRect();
            return (
              bounds.top >= header.bottom - 1 && bounds.top < innerHeight / 2
            );
          }),
        )
        .toBe(true);
    }
  }
});
test("доступ к проверке целостности может быть отозван", async ({ page }) => {
  await page.goto("/api/media-demo?state=denied");
  const inspect = page
    .getByRole("region", { name: "Целостность файла" })
    .first();
  await inspect.getByRole("button", { name: /Проверить/ }).click();
  await expect(inspect.getByRole("alert")).toContainText("Недостаточно прав");
  await expect(inspect.getByText("Готово")).toHaveCount(0);
});

for (const kind of ["transcription", "summary", "subtitles"]) {
  test(
    "восстановление при 409 и готовом статусе · " + kind,
    async ({ page }) => {
      await mockSession(page, 2);
      await page.route("**/api/organization", (route) =>
        route.fulfill({
          json: { ...organization, features: { lecture_summaries: true } },
        }),
      );
      const operation = kind === "summary" ? "summary" : "transcription";
      const title = kind === "summary" ? "Конспект" : "Расшифровка";
      const path = "**/api/files/714/" + operation;
      let writes = 0;
      await page.route(path, (route) => {
        if (route.request().method() !== "POST") return route.continue();
        writes++;
        return route.fulfill({ status: 202, json: { status: "pending" } });
      });
      await page.route(
        path + (kind === "subtitles" ? "/subtitles.vtt" : "/result"),
        (route) =>
          writes
            ? route.continue()
            : route.fulfill({
                status: 409,
                json: { detail: "Cached result invalid" },
              }),
      );
      await page.goto(video);
      const row = page.getByRole("region", { name: title, exact: true });
      const open = row.getByRole("button", { name: /Открыть/ });
      if (kind !== "subtitles") await open.click();
      const retry = row.getByRole("button", { name: /Повторить/ });
      await expect(retry).toBeVisible();
      expect(writes).toBe(0);
      await retry.click();
      await expect(row.getByText("В очереди")).toBeVisible();
      await open.click();
      await expect(
        row.getByRole("region", { name: "Результат обработки" }),
      ).toBeVisible();
      await expect(
        page.getByRole("switch", { name: "Субтитры" }),
      ).toBeVisible();
      expect(writes).toBe(1);
    },
  );
}

test("битая дорожка допускает повтор, сбой видео выключает переходы по времени", async ({
  page,
}) => {
  await mockSession(page, 1);
  let bad = true;
  await page.route("**/api/files/714/transcription/subtitles.vtt", (r) =>
    bad
      ? r.fulfill({ contentType: "text/vtt", body: "broken-webvtt" })
      : r.continue(),
  );
  await page.goto(video);
  const cc = page.getByRole("switch", { name: "Субтитры" });
  await cc.click();
  await expect(page.getByText(/Не удалось загрузить субтитры/)).toBeVisible();
  bad = false;
  await page
    .getByRole("button", { name: "Повторить загрузку субтитров" })
    .click();
  await expect(cc).toBeVisible();
  await page.getByRole("button", { name: "Открыть · Расшифровка" }).click();
  const jump = page.getByRole("button", { name: "Перейти к 00:02" });
  await expect(jump).toBeVisible();
  await page.locator("video").evaluate((el) => {
    (el as HTMLVideoElement).src = "data:video/mp4,broken";
  });
  await expect(page.getByText("Не удалось воспроизвести видео.")).toBeVisible();
  await expect(jump).toHaveCount(0);
  await page.getByRole("button", { name: "Повторить загрузку видео" }).click();
  await expect(jump).toBeVisible();
});

test("после возврата на вкладку 503 статуса сохраняет активные субтитры", async ({
  page,
}) => {
  await mockSession(page, 1);
  let offline = false;
  await page.route("**/api/files/714/transcription", (r) =>
    offline ? r.fulfill({ status: 503, json: {} }) : r.continue(),
  );
  await page.goto(video);
  const cc = page.getByRole("switch", { name: "Субтитры" });
  await cc.click();
  await expect(cc).toHaveAttribute("aria-checked", "true");
  const track = await page.locator("track").getAttribute("src");
  offline = true;
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  const retry = page.getByRole("button", { name: "Обновить статус" });
  await expect(retry).toBeVisible();
  await expect(cc).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("track")).toHaveAttribute("src", track!);
  offline = false;
  await retry.click();
  await expect(retry).toHaveCount(0);
  await expect(cc).toHaveAttribute("aria-checked", "true");
});

test("урок с тестом без вложений не сообщает об отсутствии файлов", async ({
  page,
}) => {
  await page.goto("/api/media-student?state=test");
  await expect(
    page.getByRole("button", { name: "Открыть тест" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByText("В уроке пока нет файлов."),
  ).toHaveCount(0);
});

test("повреждённый конспект не разрешает запуск ученику и преподавателю без тарифа", async ({
  page,
}) => {
  let writes = 0;
  await page.route("**/api/files/714/summary/result", (r) =>
    r.fulfill({ status: 409, json: { detail: "Cached summary is invalid" } }),
  );
  page.on("request", (r) => {
    if (r.url().includes("/files/714/summary") && r.method() === "POST")
      writes++;
  });
  for (const role of [1, 2]) {
    await mockSession(page, role);
    await page.goto(video);
    const summary = page.getByRole("region", { name: "Конспект", exact: true });
    await summary.getByRole("button", { name: /Открыть/ }).click();
    if (role === 1)
      await expect(
        summary.getByRole("button", { name: "Загрузить снова" }),
      ).toBeVisible();
    else
      await expect(
        summary.getByText("Недоступно на вашем тарифе"),
      ).toBeVisible();
    await expect(summary.getByText(/Запустите обработку/)).toHaveCount(0);
    await expect(
      summary.getByRole("button", { name: /Повторить|Создать конспект/ }),
    ).toHaveCount(0);
  }
  expect(writes).toBe(0);
});

test("длинные названия не оттесняют видео и сохраняют доступ к полному имени", async ({
  page,
  isMobile,
}) => {
  const widths = isMobile ? [320, 390] : [1440];
  const root = page.getByRole("main");
  const title = root.getByRole("heading", { level: 1 });
  const expandTitle = root.getByRole("button", {
    name: "Показать полное название урока",
  });
  const reveal = async (control: Locator) => {
    await expect(control).toHaveAttribute("aria-expanded", "false");
    const box = await control.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    if (isMobile) await control.tap();
    else await control.press("Enter");
  };
  const fits = async () =>
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  for (const role of ["demo", "student"]) {
    await page.goto("/api/media-" + role + "?state=long");
    for (const width of widths) {
      await page.setViewportSize({ width, height: isMobile ? 800 : 900 });
      await expect(expandTitle).toBeVisible();
      await expect(title).toHaveAccessibleName(/осадкиосадки/);
      await expect
        .poll(async () => (await title.boundingBox())!.height)
        .toBeLessThanOrEqual(72);
      await fits();
      if (role === "student") {
        const play = root.getByRole("button", { name: "Воспроизвести" });
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(play).toBeInViewport({ ratio: 1 });
        if (isMobile) await play.tap();
        else await play.press("Enter");
        await root.getByRole("button", { name: "Пауза" }).click();
      }
      await reveal(expandTitle);
      await expect(
        root.getByRole("button", { name: "Свернуть название урока" }),
      ).toHaveAttribute("aria-expanded", "true");
      await expect
        .poll(async () => (await title.boundingBox())!.height)
        .toBeGreaterThan(72);
      await fits();
      await page.keyboard.press("Escape");
      await expect(expandTitle).toBeFocused();
      const suffixes =
        role === "student" ? ["Осадки.mp4"] : ["Облака.pptx", "Практикум.pdf"];
      for (const suffix of suffixes) {
        const name = "практикум".repeat(24) + suffix;
        const section = root.getByRole("region", {
          name: "Обработка файла " + name,
          exact: true,
        });
        const heading = section.getByRole("heading", {
          level: 2,
          name,
          exact: true,
        });
        const show = section.getByRole("button", {
          name: "Показать полное имя файла",
        });
        await expect(show).toBeVisible();
        expect((await heading.boundingBox())!.height).toBeLessThanOrEqual(48);
        await expect(show).toHaveAccessibleDescription(name);
        await reveal(show);
        await expect(heading).toHaveText(name);
        await expect
          .poll(async () => (await heading.boundingBox())!.height)
          .toBeGreaterThan(48);
        await fits();
        await section
          .getByRole("button", { name: "Свернуть имя файла" })
          .click();
        await expect(show).toHaveAttribute("aria-expanded", "false");
      }
    }
  }
});
