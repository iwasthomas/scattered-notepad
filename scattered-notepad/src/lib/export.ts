// 전체 내보내기 JSON을 조각으로 만듭니다(설계 "내보내기"). RLS가 걸린 클라이언트를 인자로 받습니다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

type Table = "folders" | "memos" | "classification_events";
const TABLES: Table[] = ["folders", "memos", "classification_events"];

// DB가 한 번에 돌려주는 최대 행 수(PostgREST max_rows)에 맞춥니다.
const PAGE = 1000;

async function count(client: SupabaseClient<Database>, table: Table): Promise<number> {
  const { count, error } = await client.from(table).select("*", { count: "exact", head: true });
  if (error || count === null) throw new Error(error?.message ?? `${table} 건수를 세지 못했습니다`);
  return count;
}

// id 순서로 마지막 id 뒤부터 이어 읽습니다. 빈 쪽이 오면 끝입니다.
async function* pages(client: SupabaseClient<Database>, table: Table) {
  let last: string | null = null;
  for (;;) {
    let query = client.from(table).select("*").order("id").limit(PAGE);
    if (last) query = query.gt("id", last);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    if (data.length === 0) return;
    last = data[data.length - 1].id;
    yield data as object[];
  }
}

// 첫 조각은 건수를 센 뒤에 나옵니다. 그 전의 DB 오류는 호출한 쪽에서 500으로 답할 수 있습니다.
export async function* exportChunks(client: SupabaseClient<Database>, now: Date = new Date()) {
  const counts = {
    folders: await count(client, "folders"),
    memos: await count(client, "memos"),
    classification_events: await count(client, "classification_events"),
  };
  yield `{"format_version":1,"exported_at":${JSON.stringify(now.toISOString())}`;

  for (const table of TABLES) {
    yield `,"${table}":[`;
    let separator = "";
    for await (const rows of pages(client, table)) {
      // body_norm은 body에서 다시 계산되므로 넣지 않습니다(JSON.stringify는 undefined를 뺍니다).
      yield separator + rows.map((row) => JSON.stringify({ ...row, body_norm: undefined })).join(",");
      separator = ",";
    }
    yield "]";
  }

  yield `,"counts":${JSON.stringify(counts)}}`;
}
