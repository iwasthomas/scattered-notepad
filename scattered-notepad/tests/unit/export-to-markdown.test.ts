// 파일 23의 변환 스크립트와 추가 ⑮(실패하면 0이 아닌 종료 코드).
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bodyHash, run, safeName } from "../../scripts/export-to-markdown";
import type { ExportFile } from "../../src/lib/types";

const FOLDER = "11111111-0000-0000-0000-000000000000";

function memo(id: string, body: string, extra: Partial<ExportFile["memos"][number]> = {}) {
  return {
    id,
    user_id: "u",
    space: "company",
    folder_id: null,
    body,
    written_at: null,
    written_at_source: "none",
    completed_at: null,
    archived_at: null,
    created_at: "2026-12-07T15:30:00+00:00", // KST 2026-12-08 00:30
    updated_at: "2026-12-07T15:30:00+00:00",
    ...extra,
  };
}

function sample(): ExportFile {
  const memos = [
    memo("bbbbbbbb-0000-0000-0000-000000000000", "회의 메모\r\n둘째 줄\n"),
    memo("aaaaaaaa-0000-0000-0000-000000000000", "회의 메모", { folder_id: FOLDER }),
    memo("cccccccc-0000-0000-0000-000000000000", "a/b:c?", {
      space: "personal",
      archived_at: "2026-12-01T00:00:00+00:00",
      written_at: "2026-11-30T15:00:00+00:00",
      written_at_source: "original",
    }),
    // 같은 날짜·같은 첫 줄이라 파일 이름이 겹침
    memo("dddddddd-0000-0000-0000-000000000000", "회의 메모\r\n다른 본문"),
  ];
  return {
    format_version: 1,
    exported_at: "2026-12-08T00:00:00+00:00",
    folders: [
      {
        id: FOLDER,
        user_id: "u",
        space: "company",
        name: " 보고서. ",
        is_todo: false,
        sort_order: 0,
        archived_at: null,
        created_at: "2026-12-01T00:00:00+00:00",
        updated_at: "2026-12-01T00:00:00+00:00",
      },
    ],
    memos,
    classification_events: [],
    counts: { folders: 1, memos: memos.length, classification_events: 0 },
  };
}

let dir = "";
let logs: string[] = [];
const log = (line: string) => logs.push(line);

function convert(content: string | ExportFile) {
  const jsonPath = join(dir, "export.json");
  writeFileSync(jsonPath, typeof content === "string" ? content : JSON.stringify(content));
  return run(jsonPath, join(dir, "out"), log);
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "export-md-"));
  logs = [];
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("export-to-markdown", () => {
  it("메모마다 파일을 만들고 모든 대조가 일치하면 0", () => {
    const data = sample();
    expect(convert(data)).toBe(0);

    const out = join(dir, "out");
    expect(readdirSync(join(out, "회사", "미분류")).sort()).toEqual([
      "2026-12-08_회의 메모.md",
      "2026-12-08_회의 메모_dddddddd.md",
    ]);
    expect(readdirSync(join(out, "회사", "보고서"))).toEqual(["2026-12-08_회의 메모.md"]);
    expect(readdirSync(join(out, "보관", "개인", "미분류"))).toEqual(["2026-12-01_a_b_c_.md"]);

    // 본문은 front matter를 닫는 줄 다음부터 그대로(줄바꿈을 바꾸지 않음)
    const file = readFileSync(join(out, "회사", "미분류", "2026-12-08_회의 메모.md"), "utf8");
    expect(file).toBe(
      [
        "---",
        'id: "bbbbbbbb-0000-0000-0000-000000000000"',
        'created_at: "2026-12-07T15:30:00+00:00"',
        "written_at: null",
        'written_at_source: "none"',
        "completed_at: null",
        "archived_at: null",
        "---",
        "회의 메모\r\n둘째 줄\n",
      ].join("\n"),
    );

    expect(logs).toContain(`본문 해시: ${bodyHash(data.memos)}`);
    expect(logs).toContain("메모 파일 수: 4");
    expect(logs.some((l) => l.startsWith("불일치"))).toBe(false);
  });

  it("counts가 배열 길이와 다르면 0이 아님", () => {
    const data = sample();
    data.counts.memos += 1;
    expect(convert(data)).not.toBe(0);
    expect(logs.some((l) => l.startsWith("불일치  counts.memos"))).toBe(true);
  });

  it("format_version이 2면 거부", () => {
    const data = { ...sample(), format_version: 2 };
    expect(convert(JSON.stringify(data))).not.toBe(0);
  });

  it("잘린 JSON이면 0이 아님", () => {
    const text = JSON.stringify(sample());
    expect(convert(text.slice(0, text.length / 2))).not.toBe(0);
  });

  it("비어 있지 않은 출력 폴더에는 쓰지 않음", () => {
    expect(convert(sample())).toBe(0);
    expect(convert(sample())).not.toBe(0);
  });
});

describe("safeName", () => {
  it("쓸 수 없는 문자를 바꾸고 앞뒤 공백·마침표를 지움", () => {
    expect(safeName(' a\\b/c:d*e?f"g<h>i|j\tk ')).toBe("a_b_c_d_e_f_g_h_i_j_k");
    expect(safeName(" ... ")).toBe("untitled");
  });
});

describe("bodyHash", () => {
  it("Verification Plan의 SQL과 같은 값", () => {
    // 기대값은 Supabase에서 같은 입력으로 실행해 얻음(2026-12-08):
    // select md5(coalesce(string_agg(md5(body), '' order by id), ''))
    //   from (values ('2','b'),('1','a'),('3','회의 메모'||chr(13)||chr(10)||'둘째 줄')) v(id, body);
    const memos = [
      { id: "2", body: "b" },
      { id: "1", body: "a" },
      { id: "3", body: "회의 메모\r\n둘째 줄" },
    ];
    expect(bodyHash(memos)).toBe("a83172e98fd29955abeb7a8b633022be");
    expect(bodyHash([])).toBe("d41d8cd98f00b204e9800998ecf8427e"); // md5('')
  });
});
