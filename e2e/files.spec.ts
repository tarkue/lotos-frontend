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
  await expect(page.getByText(/Доступно 9 МиБ/)).toBeVisible();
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
    .getByRole("button", { name: "Скачать Облака.pptx", exact: true })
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
        await page.getByRole("button", { name: "Убрать обложку" }).click();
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
