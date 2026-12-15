// PreToolUse(Edit|Write): 비밀 키 파일과 gen:types가 덮어쓰는 생성 파일 편집을 막는다.
let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  const input = JSON.parse(raw || "{}");
  const p = String(input.tool_input?.file_path ?? "").replace(/\\/g, "/");
  const name = p.split("/").pop() ?? "";
  if (name.startsWith(".env")) {
    console.error(`${name}: 비밀 키 파일은 직접 고치지 않습니다. 사용자가 직접 편집해야 합니다.`);
    process.exit(2);
  }
  if (p.endsWith("src/lib/database.types.ts")) {
    console.error("database.types.ts는 생성 파일입니다. `npm run gen:types`로 다시 만드세요.");
    process.exit(2);
  }
});
