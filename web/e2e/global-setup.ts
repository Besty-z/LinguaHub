import { execFileSync } from "node:child_process";
import path from "node:path";

const PYTHON =
  process.env.E2E_PYTHON ?? path.resolve(process.cwd(), "../backend/.venv/Scripts/python.exe");

/** 每次端到端实测前重置演示数据，保证收藏、错题与测评状态可重复。 */
export default function globalSetup() {
  const backend = path.resolve(process.cwd(), "../backend");
  execFileSync(PYTHON, ["-m", "app.seed", "--reset"], {
    cwd: backend,
    stdio: "inherit",
  });
}
