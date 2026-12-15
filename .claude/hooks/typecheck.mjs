// PostToolUse(Edit|Write): scattered-notepad/src 아래 .ts/.tsx를 고친 뒤 타입 검사를 돌린다.
import { spawnSync } from "node:child_process";
import path from "node:path";
let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  const input = JSON.parse(raw || "{}");
  const p = String(input.tool_input?.file_path ?? "").replace(/\\/g, "/");
  if (!/scattered-notepad\/src\/.+\.tsx?$/.test(p)) process.exit(0);
  const cwd = path.join(input.cwd ?? process.cwd(), "scattered-notepad");
  const r = spawnSync("npm run typecheck --silent", { cwd, shell: true, encoding: "utf8" });
  if (r.status !== 0) {
    console.error(`타입 검사 실패:\n${(r.stdout + r.stderr).slice(0, 3000)}`);
    process.exit(2);
  }
});
