import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { getE2EDatabaseUrl } from "./e2e/database";

const python =
  process.env.E2E_PYTHON ?? path.resolve(process.cwd(), "../backend/.venv/Scripts/python.exe");
const e2eDatabaseUrl = getE2EDatabaseUrl();
const e2eApiPort = process.env.E2E_API_PORT ?? "8001";
const e2eWebPort = process.env.E2E_WEB_PORT ?? "5174";
const e2eApiUrl = `http://127.0.0.1:${e2eApiPort}`;
const e2eWebUrl = `http://127.0.0.1:${e2eWebPort}`;

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: e2eWebUrl,
    viewport: { width: 1440, height: 900 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      cwd: "../backend",
      url: `${e2eApiUrl}/api/health`,
      env: {
        ...process.env,
        DATABASE_URL: e2eDatabaseUrl,
        E2E_DATABASE_URL: e2eDatabaseUrl,
        APP_ENVIRONMENT: "test",
        CORS_ORIGINS: `${e2eWebUrl},http://localhost:${e2eWebPort}`,
      },
      command: `"${python}" -m uvicorn app.main:app --host 127.0.0.1 --port ${e2eApiPort}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${e2eWebPort}`,
      url: e2eWebUrl,
      env: { ...process.env, VITE_API_BASE: e2eApiUrl },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
  projects: [
    {
      name: "chromium",
      // 使用完整 Chromium 的新无头模式，避免依赖未提供的 headless shell 包
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],
});
