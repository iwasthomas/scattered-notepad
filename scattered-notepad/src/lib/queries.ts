// 읽기 함수. memo-ops.ts와 같이 클라이언트를 인자로 받습니다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { DoneState } from "./period";
import { SEARCH_LIMIT } from "./search";
import type { Space } from "./space";

type Client = SupabaseClient<Database>;

export type MemoListItem = {
  id: string;
  space: string;
  body: string;
  created_at: string;
  written_at: string | null;
  archived_at: string | null;
  completed_at: string | null;
  folder_id: string | null;
  folder: { name: string } | null;
};

const MEMO_FIELDS = "id, space, body, created_at, written_at, archived_at, completed_at, folder_id";
const MEMO_COLUMNS = `${MEMO_FIELDS}, folder:folders(name)`;

// 보관하지 않은 최근 메모. 전송 대기 중인 메모는 화면(recent-memo-list.tsx)이 위에 얹습니다.
export async function recentMemos(client: Client, space: Space, limit = 10): Promise<MemoListItem[]> {
  const { data, error } = await client
    .from("memos")
    .select(MEMO_COLUMNS)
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

// 메모 목록 한 쪽(최신순 50건). 다음 쪽은 (created_at, id) 기준으로 이어 읽습니다(설계 J6).
type MemoQuery = ReturnType<ReturnType<Client["from"]>["select"]>;
async function memoPage(
  client: Client,
  filter: (query: MemoQuery) => MemoQuery,
  cursor?: MemoCursor,
): Promise<MemoPage> {
  let query = filter(client.from("memos").select(MEMO_COLUMNS) as unknown as MemoQuery)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE + 1);
  if (cursor) {
    const at = `"${cursor.created_at}"`;
    query = query.or(`created_at.lt.${at},and(created_at.eq.${at},id.lt.${cursor.id})`);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const rows = data as unknown as MemoListItem[];
  const items = rows.slice(0, PAGE);
  const last = items.at(-1);
  return { items, next: rows.length > PAGE && last ? { created_at: last.created_at, id: last.id } : null };
}

// 보관한 메모.
export function archivedMemos(client: Client, space: Space, cursor?: MemoCursor) {
  return memoPage(client, (q) => q.eq("space", space).not("archived_at", "is", null), cursor);
}

// 분류철 안의 메모(보관한 메모 제외).
export function folderMemos(client: Client, folderId: string, cursor?: MemoCursor) {
  return memoPage(client, (q) => q.eq("folder_id", folderId).is("archived_at", null), cursor);
}

// 미분류 메모(보관한 메모 제외).
export function unclassifiedMemos(client: Client, space: Space, cursor?: MemoCursor) {
  return memoPage(client, (q) => q.eq("space", space).is("folder_id", null).is("archived_at", null), cursor);
}

// 검색. 정규화와 이스케이프는 DB 함수 search_memos가 맡습니다(설계 "검색"). space가 null이면 두 탭 모두.
// 최대 SEARCH_LIMIT건이고, limited가 true면 결과가 잘렸을 수 있습니다.
export async function searchMemos(
  client: Client,
  query: string,
  space: Space | null,
  includeArchived: boolean,
): Promise<{ items: MemoListItem[]; limited: boolean }> {
  const { data, error } = await client
    .rpc("search_memos", { p_query: query, p_space: space ?? undefined, p_include_archived: includeArchived })
    .select(MEMO_COLUMNS);
  if (error) throw new Error(error.message);
  const items = data as unknown as MemoListItem[];
  return { items, limited: items.length >= SEARCH_LIMIT };
}

// 완료 목록의 항목. 취소할 수 있는지(할일 분류철 안인지) 알려고 분류철의 is_todo를 함께 읽습니다.
export type DoneItem = Omit<MemoListItem, "completed_at" | "folder"> & {
  completed_at: string;
  folder: { name: string; is_todo: boolean } | null;
};
export type DoneCursor = { completed_at: string; id: string };
export type DonePage = { items: DoneItem[]; next: DoneCursor | null };

// 완료 목록 한 쪽. 기간 계산(KST, 월요일 시작)은 DB 함수 completed_memos가 맡고,
// 50건씩 (completed_at, id) 기준으로 이어 읽습니다(설계 J6). 보관한 메모도 들어갑니다.
export async function completedMemos(
  client: Client,
  { period, anchor }: DoneState,
  space: Space,
  cursor?: DoneCursor,
): Promise<DonePage> {
  let query = client
    .rpc("completed_memos", { p_period: period, p_anchor: anchor, p_space: space })
    .select(`${MEMO_FIELDS}, folder:folders(name, is_todo)`);
  if (cursor) {
    const at = `"${cursor.completed_at}"`;
    query = query.or(`completed_at.lt.${at},and(completed_at.eq.${at},id.lt.${cursor.id})`);
  }
  const { data, error } = await query
    .order("completed_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(PAGE + 1);
  if (error) throw new Error(error.message);
  const rows = data as unknown as DoneItem[];
  const items = rows.slice(0, PAGE);
  const last = items.at(-1);
  return { items, next: rows.length > PAGE && last ? { completed_at: last.completed_at, id: last.id } : null };
}

export type FolderListItem = {
  id: string;
  name: string;
  is_todo: boolean;
  archived_at: string | null;
  count: number; // 보관하지 않은 메모 수
};

// 현재 탭의 분류철. 할일 분류철을 먼저, 나머지는 이름순(design-system/pages/folder-picker.md).
export async function listFolders(client: Client, space: Space): Promise<FolderListItem[]> {
  const { data, error } = await client
    .from("folders")
    .select("id, name, is_todo, archived_at, memos(count)")
    .eq("space", space)
    .is("memos.archived_at", null)
    .order("is_todo", { ascending: false })
    .order("name");
  if (error) throw new Error(error.message);
  return data.map(({ memos, ...folder }) => ({ ...folder, count: memos[0]?.count ?? 0 }));
}

export async function getFolder(client: Client, id: string) {
  const { data, error } = await client
    .from("folders")
    .select("id, space, name, is_todo, archived_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

// 미분류함 카드: 개수와 가장 오래된 미분류 메모의 저장 시각(방치 일수 계산용).
export async function unclassifiedSummary(client: Client, space: Space) {
  const { data, count, error } = await client
    .from("memos")
    .select("created_at", { count: "exact" })
    .eq("space", space)
    .is("folder_id", null)
    .is("archived_at", null)
    .order("created_at")
    .limit(1);
  if (error) throw new Error(error.message);
  return { count: count ?? 0, oldest: data[0]?.created_at ?? null };
}
