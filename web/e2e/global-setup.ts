import { execFileSync } from "node:child_process";
import path from "node:path";
import { getE2EDatabaseUrl } from "./database";

const PYTHON =
  process.env.E2E_PYTHON ?? path.resolve(process.cwd(), "../backend/.venv/Scripts/python.exe");

/** 每次端到端实测只重建专用 E2E 数据库，不触碰本地开发数据库或学习者账号。 */
export default function globalSetup() {
  if (process.env.E2E_SKIP_SEED === "1") return;
  const backend = path.resolve(process.cwd(), "../backend");
  const testDatabaseUrl = getE2EDatabaseUrl();
  execFileSync(PYTHON, ["-m", "app.e2e_seed"], {
    cwd: backend,
    env: { ...process.env, E2E_DATABASE_URL: testDatabaseUrl },
    stdio: "inherit",
  });
}
