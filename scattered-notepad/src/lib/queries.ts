// 읽기 함수. memo-ops.ts와 같이 클라이언트를 인자로 받습니다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { Space } from "./space";

type Client = SupabaseClient<Database>;

export type MemoListItem = {
  id: string;
  body: string;
  created_at: string;
  written_at: string | null;
  archived_at: string | null;
  folder: { name: string } | null;
};

// 보관하지 않은 최근 메모. 전송 대기 중인 메모는 화면(recent-memo-list.tsx)이 위에 얹습니다.
export async function recentMemos(client: Client, space: Space, limit = 10): Promise<MemoListItem[]> {
  const { data, error } = await client
    .from("memos")
    .select("id, body, created_at, written_at, archived_at, folder:folders(name)")
    .eq("space", space)
    .is("archived_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data;
}

export type MemoCursor = { created_at: string; id: string };
export type MemoPage = { items: MemoListItem[]; next: MemoCursor | null };

const PAGE = 50;

// 보관한 메모, 최신순 50건씩. 다음 쪽은 (created_at, id) 기준으로 이어 읽습니다(설계 J6).
export async function archivedMemos(client: Client, space: Space, cursor?: MemoCursor): Promise<MemoPage> {
  let query = client
    .from("memos")
    .select("id, body, created_at, written_at, archived_at, folder:folders(name)")
    .eq("space", space)
    .not("archived_at", "is", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE + 1);
  if (cursor) {
    const at = `"${cursor.created_at}"`;
    query = query.or(`created_at.lt.${at},and(created_at.eq.${at},id.lt.${cursor.id})`);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const items = data.slice(0, PAGE);
  const last = items.at(-1);
  return { items, next: data.length > PAGE && last ? { created_at: last.created_at, id: last.id } : null };
}
