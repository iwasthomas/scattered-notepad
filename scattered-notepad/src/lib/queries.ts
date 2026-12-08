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
