// 내보내기 조각: 1,000건을 넘어도 빠짐없이 읽고, 이어 붙인 결과가 JSON이어야 합니다.
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "../../src/lib/database.types";
import { exportChunks } from "../../src/lib/export";

// exportChunks가 쓰는 만큼만 흉내 냅니다(count head 조회, id 순 keyset 조회).
function fakeClient(tables: Record<string, { id: string }[]>, failing?: string) {
  const from = (table: string) => ({
    select: (_columns: string, options?: { head: boolean }) => {
      const error = table === failing ? { message: "boom" } : null;
      if (options?.head) return Promise.resolve({ count: tables[table].length, error });
      let rows = [...tables[table]].sort((a, b) => a.id.localeCompare(b.id));
      const query = {
        order: () => query,
        limit: (n: number) => {
          const page = {
            gt: (_key: string, last: string) => {
              rows = rows.filter((r) => r.id > last);
              return page;
            },
            then: (resolve: (value: unknown) => void) => resolve({ data: rows.slice(0, n), error }),
          };
          return page;
        },
      };
      return query;
    },
  });
  return { from } as unknown as SupabaseClient<Database>;
}

async function collect(client: SupabaseClient<Database>) {
  let text = "";
  for await (const chunk of exportChunks(client, new Date("2026-12-13T00:00:00Z"))) text += chunk;
  return JSON.parse(text);
}

describe("exportChunks", () => {
  it("1,000건을 넘는 표를 모두 담고 body_norm은 뺀다", async () => {
    const memos = Array.from({ length: 2001 }, (_, i) => ({
      id: String(i).padStart(5, "0"),
      body: `메모 "${i}"\n둘째 줄`,
      body_norm: "x",
    }));
    const data = await collect(fakeClient({ folders: [], memos, classification_events: [{ id: "a" }] }));

    expect(data.format_version).toBe(1);
    expect(data.exported_at).toBe("2026-12-13T00:00:00.000Z");
    expect(data.folders).toEqual([]);
    expect(data.memos).toHaveLength(2001);
    expect(data.memos[2000]).toEqual({ id: "02000", body: '메모 "2000"\n둘째 줄' });
    expect(data.counts).toEqual({ folders: 0, memos: 2001, classification_events: 1 });
  });

  it("건수를 세다 실패하면 첫 조각이 나오기 전에 던진다", async () => {
    const client = fakeClient({ folders: [], memos: [], classification_events: [] }, "memos");
    await expect(exportChunks(client).next()).rejects.toThrow("boom");
  });
});
