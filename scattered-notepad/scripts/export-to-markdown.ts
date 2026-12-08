// 내보낸 JSON(/api/export)을 메모마다 Markdown 파일 하나로 바꿉니다. 앱 밖에서 돌고 DB에 접속하지 않습니다.
// 사용법: npm run export:md -- <내보낸 JSON> <출력 폴더>
// 끝나면 counts·배열 길이·파일 수·본문 해시를 대조하고, 하나라도 다르면 0이 아닌 종료 코드로 끝납니다.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { ExportFile } from "../src/lib/types";

type ExportMemo = ExportFile["memos"][number];

const SPACE_DIR: Record<string, string> = { company: "회사", personal: "개인" };
const FRONT_MATTER_KEYS = [
  "id",
  "created_at",
  "written_at",
  "written_at_source",
  "completed_at",
  "archived_at",
] as const;

const md5 = (text: string) => createHash("md5").update(text, "utf8").digest("hex");

// SQL과 같은 값: select md5(coalesce(string_agg(md5(body), '' order by id), '')) from public.memos
export function bodyHash(memos: { id: string; body: string }[]): string {
  const sorted = [...memos].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return md5(sorted.map((m) => md5(m.body)).join(""));
}

// 파일 시스템에서 쓸 수 없는 문자와 제어 문자는 _로, 앞뒤 공백·마침표는 지웁니다.
export function safeName(text: string): string {
  const cleaned = text
    .replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, "_")
    .replace(/^[\s.]+|[\s.]+$/g, "");
  return cleaned || "untitled";
}

// 작성일(없으면 생성일)을 KST 날짜로.
function kstDate(memo: ExportMemo): string {
  const time = new Date(memo.written_at ?? memo.created_at).getTime() + 9 * 60 * 60 * 1000;
  return new Date(time).toISOString().slice(0, 10);
}

function toMarkdown(memo: ExportMemo): string {
  const lines = FRONT_MATTER_KEYS.map((key) => `${key}: ${JSON.stringify(memo[key])}`);
  return `---\n${lines.join("\n")}\n---\n${memo.body}`;
}

// front matter를 닫는 --- 줄 바로 다음부터 파일 끝까지가 본문입니다.
function bodyOf(markdown: string): string {
  const end = markdown.indexOf("\n---\n", 4);
  if (!markdown.startsWith("---\n") || end < 0) throw new Error("front matter가 없습니다");
  return markdown.slice(end + "\n---\n".length);
}

function parseExport(jsonPath: string): ExportFile {
  const data = JSON.parse(readFileSync(jsonPath, "utf8"));
  if (data?.format_version !== 1) {
    throw new Error(`format_version이 1이 아닙니다: ${JSON.stringify(data?.format_version)}`);
  }
  for (const key of ["folders", "memos", "classification_events"] as const) {
    if (!Array.isArray(data[key])) throw new Error(`${key} 배열이 없습니다`);
  }
  if (typeof data.counts !== "object" || data.counts === null) throw new Error("counts가 없습니다");
  return data as ExportFile;
}

export function run(jsonPath: string, outDir: string, log = console.log): number {
  let data: ExportFile;
  try {
    data = parseExport(jsonPath);
  } catch (error) {
    // 내려받기가 중간에 끊긴 JSON도 여기서 실패합니다.
    log(`읽기 실패: ${(error as Error).message}`);
    return 1;
  }
  if (existsSync(outDir) && readdirSync(outDir).length > 0) {
    log(`출력 폴더가 비어 있지 않습니다: ${outDir}`);
    return 1;
  }

  const folderNames = new Map(data.folders.map((f) => [f.id, safeName(f.name)]));
  const used = new Set<string>();
  const written: { id: string; path: string }[] = [];

  for (const memo of data.memos) {
    const folder = memo.folder_id === null ? "미분류" : folderNames.get(memo.folder_id);
    if (folder === undefined) {
      log(`메모 ${memo.id}의 분류철 ${memo.folder_id}이 JSON에 없습니다`);
      return 1;
    }
    const dir = join(
      outDir,
      ...(memo.archived_at ? ["보관"] : []),
      SPACE_DIR[memo.space] ?? safeName(memo.space),
      folder,
    );
    const firstLine = memo.body.split(/\r?\n/, 1)[0].slice(0, 40);
    let path = join(dir, `${kstDate(memo)}_${safeName(firstLine)}.md`);
    // Windows는 대소문자를 구분하지 않으므로 소문자로 겹침을 봅니다.
    if (used.has(path.toLowerCase())) path = path.replace(/\.md$/, `_${memo.id.slice(0, 8)}.md`);
    used.add(path.toLowerCase());

    mkdirSync(dir, { recursive: true });
    writeFileSync(path, toMarkdown(memo), "utf8");
    written.push({ id: memo.id, path });
  }

  // 대조는 메모리의 값이 아니라 생성한 파일을 다시 읽어서 합니다.
  const fromFiles = written.map(({ id, path }) => ({ id, body: bodyOf(readFileSync(path, "utf8")) }));
  const checks: [string, number | string, number | string][] = [
    ["counts.folders = folders 길이", data.counts.folders, data.folders.length],
    ["counts.memos = memos 길이", data.counts.memos, data.memos.length],
    [
      "counts.classification_events = classification_events 길이",
      data.counts.classification_events,
      data.classification_events.length,
    ],
    ["memos 길이 = 생성한 파일 수", data.memos.length, fromFiles.length],
    ["JSON 본문 해시 = 파일 본문 해시", bodyHash(data.memos), bodyHash(fromFiles)],
  ];

  let ok = true;
  for (const [name, expected, actual] of checks) {
    const same = expected === actual;
    ok &&= same;
    log(`${same ? "일치" : "불일치"}  ${name}: ${expected} / ${actual}`);
  }
  log(`메모 파일 수: ${fromFiles.length}`);
  log(`본문 해시: ${bodyHash(fromFiles)}`);
  return ok ? 0 : 1;
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/export-to-markdown.ts")) {
  const [jsonPath, outDir] = process.argv.slice(2);
  if (!jsonPath || !outDir) {
    console.error("사용법: npm run export:md -- <내보낸 JSON> <출력 폴더>");
    process.exit(2);
  }
  process.exit(run(jsonPath, outDir));
}
