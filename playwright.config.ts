import { defineConfig } from "@playwright/test";

const port = Number(process.env.PORT || 3411);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60000,
  expect: { timeout: 15000 },
  workers: 2,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 320, height: 640 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: "npm run dev:e2e",
    url: baseURL + "/login",
    env: { PORT: String(port) },
    reuseExistingServer: process.env.REUSE_SERVER === "1",
    timeout: 120000,
  },
});
