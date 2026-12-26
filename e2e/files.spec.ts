import { test, expect, mockSession } from "./fixtures";
import type { Page } from "@playwright/test";
import { createHash } from "node:crypto";

const file = {
  name: "Обложка.png",
  mimeType: "image/png",
  buffer: Buffer.from("abcdefgh"),
};
const path = "/api/uploads/00000000-0000-4000-8000-000000000001";
async function open(page: Page) {
  await mockSession(page, 2);
  await page.route("**/api/files/storage", (route) =>
    route.fulfill({
      json: {
        limit_bytes: 12582912,
        available_bytes: 10485760,
        used_bytes: 0,
        reserved_bytes: 2097152,
        over_quota: false,
      },
    }),
  );
  await page.goto("/catalog/all");
  await page
    .getByRole("button", { name: "Создать", exact: true })
    .first()
    .click();
  await expect(page.getByText(/Доступно 10 МиБ/)).toBeVisible();
  return page.locator("input[type=file]");
}

test("Потерянный ответ PATCH, продолжение по подтверждённому смещению", async ({
  page,
}) => {
  const input = await open(page);
  const offsets: number[] = [];
  let bytes = 0,
    created = 0;
  await page.route("**/api/uploads**", async (route) => {
    const request = route.request(),
      headers = request.headers();
    expect(headers.authorization).toBe("Bearer access_token-test");
    if (request.url().endsWith("/uploads")) {
      created++;
      expect(headers["tus-resumable"]).toBe("1.0.0");
      expect(headers["upload-metadata"]).toContain(
        Buffer.from(
          createHash("sha256").update(file.buffer).digest("hex"),
        ).toString("base64"),
      );
      return route.fulfill({ status: 201, headers: { Location: path } });
    }
    if (request.url().endsWith("/status"))
      return route.fulfill({
        json: {
          uploaded_bytes: bytes,
          total_bytes: 8,
          max_chunk_size: 4,
          status: "uploading",
        },
      });
    if (request.method() === "PATCH") {
      offsets.push(Number(headers["upload-offset"]));
      expect(headers["content-type"]).toBe("application/offset+octet-stream");
      expect(request.postDataBuffer()).toEqual(
        file.buffer.subarray(bytes, bytes + 4),
      );
      bytes += 4;
      if (bytes === 4) return route.abort();
      return route.fulfill({ status: 204, headers: { "Upload-Offset": "8" } });
    }
    expect(request.url()).toContain(path + "/complete");
    return route.fulfill({
      json: { id: 42, file_url: "/api/files/42/download" },
    });
  });
  await input.setInputFiles(file);
  await page.getByRole("button", { name: "Повторить" }).click();
  await expect(page.getByText("Загружено · " + file.name)).toBeVisible();
  expect(offsets).toEqual([0, 4]);
  expect(created).toBe(1);
});

for (const status of [403, 413]) {
  test("Отказ при создании " + status, async ({ page }) => {
    const input = await open(page);
    await page.route("**/api/uploads", (r) => r.fulfill({ status, json: {} }));
    await input.setInputFiles(file);
    await expect(
      page.getByRole("alert").filter({
        hasText: status === 403 ? "Нет прав" : "Недостаточно места",
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Выбрать заново" }).click();
    await expect(
      page.getByRole("button", { name: "Выбрать файл" }),
    ).toBeFocused();
  });
}

test("Закрытая обложка — один запрос с Bearer, без токена в URL", async ({
  page,
}) => {
  await mockSession(page, 1);
  const urls: string[] = [];
  await page.route("**/api/files/41/download*", (r) => {
    urls.push(r.request().url());
    expect(r.request().headers().authorization).toBe(
      "Bearer access_token-test",
    );
    return r.fulfill({ status: 403, json: {} });
  });
  await page.goto("/catalog/all?q=files-demo");
  await expect(page.getByText("Закрытая обложка")).toBeVisible();
  await expect.poll(() => urls.length).toBe(1);
  await page.waitForLoadState("networkidle");
  expect(urls).toEqual([new URL("/api/files/41/download", page.url()).href]);
  await expect(page.getByAltText("Закрытая обложка")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Создать", exact: true }),
  ).toHaveCount(0);
});

test("Пауза, продолжение и освобождение резерва", async ({ page }) => {
  await page.goto("/api/files-demo");
  await page
    .getByRole("button", { name: "Создать", exact: true })
    .first()
    .click();
  await page.locator("input[type=file]").setInputFiles(file);
  await page.getByRole("button", { name: "Пауза" }).click();
  await expect(page.getByText(/Доступно 9,99 МиБ/)).toBeVisible();
  await page.getByRole("button", { name: "Продолжить" }).click();
  await expect(page.getByRole("progressbar")).not.toHaveAttribute(
    "aria-valuenow",
    "0",
  );
  const deleted = page.waitForResponse(
    (r) => r.request().method() === "DELETE" && r.status() === 204,
  );
  await page.getByRole("button", { name: "Отменить" }).click();
  await deleted;
  await expect(page.getByText(/Доступно 10 МиБ/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Выбрать файл" }),
  ).toBeVisible();
});

test("Исходная презентация скачивается с авторизацией", async ({ page }) => {
  await mockSession(page, 1);
  await page.route("**/api/files/712/download", (route) => {
    expect(route.request().headers().authorization).toBe(
      "Bearer access_token-test",
    );
    return route.fulfill({
      body: "pptx-data",
      contentType: "application/octet-stream",
    });
  });
  await page.goto("/catalog/courses/717/71/701");
  const event = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Скачать оригинал Облака.pptx", exact: true })
    .click();
  const download = await event;
  expect(download.suggestedFilename()).toBe("Облака.pptx");
  expect(await download.failure()).toBeNull();
});

test("Повторный выбор после перезагрузки продолжает ту же сессию", async ({
  page,
}) => {
  let created = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/uploads")) created++;
  });
  await page.goto("/api/files-demo");
  const pick = async () => {
    await page
      .getByRole("button", { name: "Создать", exact: true })
      .first()
      .click();
    await page.locator("input[type=file]").setInputFiles(file);
  };
  await pick();
  await expect(page.getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "12",
  );
  await page.getByRole("button", { name: "Пауза" }).click();
  await page.reload();
  await pick();
  await expect(page.getByText("Загружено · " + file.name)).toBeVisible();
  expect(created).toBe(1);
});

for (const removed of [true, false]) {
  test(
    "Завершённая сессия не блокирует форму, файл " +
      (removed ? "удалён" : "сохранён"),
    async ({ page }) => {
      const input = await open(page);
      let completed = removed;
      const saved = { id: 42, file_url: "/api/files/42/download" };
      await page.route("**/api/uploads**", (route) => {
        const request = route.request();
        if (request.url().endsWith("/uploads"))
          return route.fulfill({ status: 201, headers: { Location: path } });
        if (request.url().endsWith("/status"))
          return route.fulfill({
            json: {
              status: completed ? "completed" : "uploaded",
              file: completed && !removed ? saved : null,
              total_bytes: 8,
              uploaded_bytes: 8,
              max_chunk_size: 4,
            },
          });
        if (request.method() === "DELETE")
          return route.fulfill({ status: 409, json: {} });
        completed = true;
        return route.abort();
      });
      await input.setInputFiles(file);
      if (removed) {
        await expect(page.getByText(/Файл удалён/)).toBeVisible();
        await page.getByRole("button", { name: "Выбрать заново" }).click();
      } else {
        await page
          .getByRole("button", { name: "Отменить", exact: true })
          .click();
        await expect(page.getByText("Загружено · " + file.name)).toBeVisible();
        await page
          .getByRole("button", { name: "Убрать обложку" })
          .press("Enter");
        await expect(
          page.getByRole("button", { name: "Выбрать файл" }),
        ).toBeFocused();
        await expect(page.getByText("Загружено · " + file.name)).toHaveCount(0);
      }
      await expect(
        page.getByRole("button", { name: "Выбрать файл" }),
      ).toBeVisible();
    },
  );
}

test("Ученик видит обложку при разрешённом доступе", async ({ page }) => {
  await mockSession(page, 1);
  await page.route("**/api/files/41/download", (route) => {
    expect(route.request().headers().authorization).toBe(
      "Bearer access_token-test",
    );
    return route.fulfill({
      path: "public/logo.svg",
      contentType: "image/svg+xml",
    });
  });
  await page.goto("/catalog/all?q=files-demo");
  const image = page.getByAltText("Закрытая обложка");
  await expect(image).toHaveAttribute("src", /^blob:/);
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
});

for (const status of [403, 404]) {
  test("Нет скачивания при отказе " + status, async ({ page }) => {
    await mockSession(page, 1);
    const downloads: string[] = [];
    page.on("download", (event) => downloads.push(event.suggestedFilename()));
    await page.route("**/api/files/712/download", (route) =>
      route.fulfill({ status, json: { detail: "Закрытые сведения" } }),
    );
    await page.goto("/catalog/courses/717/71/701");
    await page
      .getByRole("button", { name: "Скачать оригинал Облака.pptx", exact: true })
      .press("Enter");
    await expect(
      page.getByText("Не удалось скачать файл").first(),
    ).toBeVisible();
    await expect(page.getByText("Закрытые сведения")).toHaveCount(0);
    expect(downloads).toEqual([]);
  });
}

test("Неподдерживаемое видео можно скачать", async ({ page }) => {
  await mockSession(page, 1);
  await page.route("**/api/files/714/download", (r) =>
    r.fulfill({ body: "unplayable", contentType: "video/mp4" }),
  );
  await page.goto("/catalog/courses/717/71/702");
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Скачать оригинал" }).click();
  expect((await download).suggestedFilename()).toBe("Осадки.mp4");
});

test("Закрытие формы освобождает резерв после подтверждения", async ({
  page,
}) => {
  await page.goto("/api/files-demo");
  await page
    .getByRole("button", { name: "Создать", exact: true })
    .first()
    .click();
  await page.locator("input[type=file]").setInputFiles(file);
  await page.getByRole("button", { name: "Пауза" }).click();
  await page
    .getByRole("button", { name: "Закрыть", exact: true })
    .last()
    .click();
  const deleted = page.waitForResponse(
    (r) => r.request().method() === "DELETE" && r.status() === 204,
  );
  await page.getByText("Не сохранять", { exact: true }).click();
  await deleted;
});

test("Редактирование презентации не дублирует файл и не отвязывает до сохранения", async ({
  page,
}) => {
  await mockSession(page, 2);
  const writes: string[] = [];
  await page.route(
    "**/api/teacher/courses/717/modules/71/materials/701/files**",
    (route) => {
      writes.push(route.request().method());
      return route.fulfill({ json: [] });
    },
  );
  await page.route("**/api/uploads**", (route) => {
    if (route.request().url().endsWith("/uploads"))
      return route.fulfill({ status: 201, headers: { Location: path } });
    return route.fulfill({
      json: {
        status: "completed",
        file: { id: 712, original_filename: "Облака.pptx" },
      },
    });
  });
  await page.goto("/catalog/courses/717/71/701");
  await page.getByRole("button", { name: "Редактировать материал" }).click();
  await page
    .locator("input[type=file]")
    .setInputFiles({ ...file, name: "Дубликат.pptx" });
  await expect(
    page.getByRole("button", { name: "Выбрать файл" }),
  ).toBeVisible();
  await expect(page.getByText(/Дубликат.pptx/)).toHaveCount(0);
  await page.getByRole("button", { name: "Удалить Облака.pptx" }).click();
  await page.getByRole("button", { name: "Отмена", exact: true }).click();
  await page.getByText("Не сохранять", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Редактировать материал" }),
  ).toBeVisible();
  expect(writes).toEqual([]);
});

test("Устаревшие ссылки не открываются напрямую, повреждённая обложка не ломает карточку", async ({
  page,
}) => {
  await mockSession(page, 1);
  const requests: string[] = [];
  await page.route("https://cdn.example/files/photo.png", (route) => {
    expect(route.request().headers().authorization).toBeUndefined();
    return route.fulfill({
      path: "public/logo.svg",
      contentType: "image/svg+xml",
    });
  });
  await page.route("**/api/files/**", async (route) => {
    const request = route.request();
    requests.push(request.url().replace(new URL(page.url()).origin, ""));
    if (request.url().endsWith("/44/download"))
      return route.fulfill({ body: "broken", contentType: "image/png" });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/catalog/all?q=files-broken");
  await expect(page.getByText("Курс 3")).toBeVisible();
  await expect(page.getByAltText("Курс 4")).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(requests.sort()).toEqual([
    "/api/files/43/download",
    "/api/files/44/download",
  ]);
  for (let i = 0; i < 4; i++) {
    const link = page.getByRole("link", { name: "Курс " + i });
    await expect(link).toBeVisible();
    await expect(link.locator("img")).toHaveCount(0);
  }
});

test("При постоянном 503 квоты фокус остаётся на передаче", async ({
  page,
}) => {
  await page.goto("/api/files-demo");
  await page.route("**/api/files/storage", (r) =>
    r.fulfill({ status: 503, json: {} }),
  );
  await page
    .getByRole("button", { name: "Создать", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Обновить квоту" }),
  ).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Выбрать файл" }).press("Enter");
  await (await chooser).setFiles(file);
  await expect(page.getByRole("button", { name: "Пауза" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Продолжить" })).toBeFocused();
  await page
    .getByRole("button", { name: "Отменить", exact: true })
    .press("Enter");
  await expect(
    page.getByRole("button", { name: "Выбрать файл" }),
  ).toBeFocused();
});

test("Клавиатура, неверный формат и восстановление квоты", async ({ page }) => {
  await page.goto("/api/files-demo");
  let unavailable = true;
  await page.route("**/api/files/storage", (route) =>
    unavailable ? route.fulfill({ status: 503, json: {} }) : route.continue(),
  );
  const create = page
    .getByRole("button", { name: "Создать", exact: true })
    .first();
  await create.press("Enter");
  await expect(
    page.getByRole("button", { name: "Обновить квоту" }),
  ).toBeVisible();
  unavailable = false;
  await page.getByRole("button", { name: "Обновить квоту" }).press("Enter");
  await expect(page.getByText(/Доступно 10 МиБ/)).toBeVisible();
  const pick = page.getByRole("button", { name: "Выбрать файл" });
  for (const key of ["Space", "Enter"]) {
    const chooser = page.waitForEvent("filechooser");
    await pick.press(key);
    await (
      await chooser
    ).setFiles(
      key === "Space"
        ? { ...file, name: "ошибка.txt", mimeType: "text/plain" }
        : file,
    );
    if (key === "Space")
      await expect(
        page.getByRole("alert").filter({ hasText: /формат/ }),
      ).toBeVisible();
  }
  const pause = page.getByRole("button", { name: "Пауза" });
  await expect(pause).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Продолжить" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByText("Загружено · " + file.name)).toBeVisible();
});

test("Escape и кнопка закрытия возвращают фокус из формы обложки в каталог", async ({
  page,
}) => {
  await page.goto("/api/files-demo");
  const create = page
    .getByRole("button", { name: "Создать", exact: true })
    .first();
  await create.press("Enter");
  await page.getByRole("button", { name: "Выбрать файл" }).focus();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(create).toBeFocused();
  await create.press("Enter");
  const close = page
    .getByRole("dialog")
    .getByRole("button", { name: "Закрыть", exact: true });
  await expect(close).toBeVisible();
  const bounds = await close.boundingBox();
  expect(bounds?.width).toBeGreaterThanOrEqual(44);
  expect(bounds?.height).toBeGreaterThanOrEqual(44);
  await close.click();
  await expect(create).toBeFocused();
});

test("Отказ по обложке не закрывает сам курс и возврат к поиску", async ({
  page,
}) => {
  const denied = page.waitForResponse(
    (r) => r.url().endsWith("/api/files/41/download") && r.status() === 403,
  );
  await page.goto("/api/files-demo");
  await denied;
  const card = page.getByRole("link", { name: "Закрытая обложка" });
  await card.press("Enter");
  await expect(page).toHaveURL(/\/catalog\/courses\/41$/, { timeout: 45000 });
  await expect(
    page.getByText("Закрытая обложка", { exact: true }).first(),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/catalog\/all\?q=files-demo$/);
  await expect(card).toBeVisible();
  await expect(card.locator("img")).toHaveCount(0);
});

test("Длинная квота сохраняет числа и единицы на одной строке", async ({
  page,
}) => {
  await page.goto("/api/files-demo");
  await page.route("**/api/files/storage", (route) =>
    route.fulfill({
      json: {
        available_bytes: 123456789 * 1048576,
        limit_bytes: 987654321 * 1048576,
        reserved_bytes: 12345678 * 1048576,
        used_bytes: 851851854 * 1048576,
        over_quota: false,
      },
    }),
  );
  await page
    .getByRole("button", { name: "Создать", exact: true })
    .first()
    .click();
  const quota = page.getByRole("status").filter({ hasText: "123456789 МиБ" });
  await expect(quota).toBeVisible();
  for (const text of ["123456789 МиБ", "987654321 МиБ", "12345678 МиБ"]) {
    expect(
      await quota
        .getByText(text, { exact: true })
        .evaluate(
          (el) =>
            new Set(Array.from(el.getClientRects(), (rect) => rect.top)).size,
        ),
    ).toBe(1);
  }
  await expect(
    page.getByRole("button", { name: "Выбрать файл" }),
  ).toBeInViewport({ ratio: 1 });
});

test("Загруженная первой обложка защищена до сохранения и остаётся в настройках", async ({
  page,
}) => {
  await page.goto("/api/files-demo");
  await page
    .getByRole("button", { name: "Создать", exact: true })
    .first()
    .click();
  await page.locator("input[type=file]").setInputFiles({
    ...file,
    buffer: Buffer.concat([
      await page.screenshot({ clip: { x: 0, y: 0, width: 8, height: 8 } }),
      Buffer.alloc(18786),
    ]),
  });
  await expect(page.getByText("Загружено · " + file.name)).toBeVisible();
  await expect(page.getByText(/Доступно 9,98 МиБ/)).toBeVisible();
  const dialog = page.getByRole("dialog");
  for (const method of ["Escape", "close"]) {
    if (method === "Escape") await page.keyboard.press("Escape");
    else
      await dialog
        .getByRole("button", { name: "Закрыть", exact: true })
        .click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Отмена" })
      .click();
    await expect(page.getByText("Загружено · " + file.name)).toBeVisible();
  }
  await page
    .locator("input[type=file]")
    .setInputFiles({
      ...file,
      name: "не-обложка.pdf",
      mimeType: "application/pdf",
    });
  await expect(
    dialog.getByText("Проверьте формат и размер файлов."),
  ).toBeVisible();
  await expect(dialog.getByText("Загружено · " + file.name)).toBeVisible();
  const title = dialog.getByRole("textbox", { name: "Название курса" });
  const description = dialog.getByRole("textbox", { name: "Описание курса" });
  await description.fill("Описание с обложкой");
  for (const invalid of ["", "   "]) {
    await title.fill(invalid);
    await dialog.getByRole("button", { name: "Создать", exact: true }).click();
    await expect(title).toBeFocused();
    await expect(title).toHaveAccessibleDescription("Введите название курса");
    await expect(description).toHaveValue("Описание с обложкой");
    await expect(dialog.getByText("Загружено · " + file.name)).toBeVisible();
  }
  await title.fill("Новый курс с обложкой");
  const request = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().endsWith("/api/teacher/courses"),
  );
  await page.keyboard.press("Escape");
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Сохранить", exact: true })
    .click();
  expect((await request).postDataJSON().img_url).toBe("/api/files/42/download");
  await expect(page).toHaveURL(/\/catalog\/courses\/\d+$/, { timeout: 45000 });
  await page.goto(page.url() + "/settings/about");
  const preview = page.getByAltText("Обложка курса");
  await expect(preview).toHaveAttribute("src", /^blob:/);
  await expect
    .poll(() => preview.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(8);
  await page
    .locator("input[type=file]")
    .setInputFiles({ ...file, buffer: Buffer.alloc(10485760) });
  await expect(
    page.getByText(/Недостаточно места или превышен лимит/),
  ).toBeVisible();
  await expect(page.getByText(/Доступно 9,98 МиБ/)).toBeVisible();
  await expect(page.getByPlaceholder("Название курса")).toHaveValue(
    "Новый курс с обложкой",
  );
});

test("Форма обложки на границах сетки", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await open(page);
  for (const width of [320, 390, 768, 1024, 1159, 1160, 1440]) {
    await page.setViewportSize({ width, height: width === 320 ? 640 : 900 });
    const target = page.getByRole("button", { name: "Выбрать файл" });
    await expect(target).toBeInViewport({ ratio: 1 });
    expect(
      await target.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      page.getByRole("button", { name: "Создать", exact: true }).last(),
    ).toBeInViewport({ ratio: 1 });
  }
});

test("Настройки курса показывают отказ, читаемые списки и доступное редактирование", async ({
  page,
}) => {
  await page.goto("/api/files-demo");
  await page.goto("/catalog/courses/41/settings/about");
  await expect(page.getByText("Обложка курса · недоступно")).toBeVisible();
  const edit = page.getByRole("button", {
    name: "Изменить преподавательский состав",
  });
  await expect(edit).toBeVisible();
  const cells = page.getByRole("cell", { name: "Нет данных" });
  await expect(cells).toHaveCount(3);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const ratios = await cells.evaluateAll((list) =>
      list.map((cell) => {
        function luminance(color: string) {
          const [r, g, b] = color
            .match(/\d+/g)!
            .slice(0, 3)
            .map((n) => Number(n) / 255)
            .map((n) =>
              n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4,
            );
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        }
        let parent: Element = cell;
        while (
          getComputedStyle(parent).backgroundColor === "rgba(0, 0, 0, 0)" &&
          parent.parentElement
        )
          parent = parent.parentElement;
        const a = luminance(getComputedStyle(cell).color),
          b = luminance(getComputedStyle(parent).backgroundColor);
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      }),
    );
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(4.5);
  }
});
