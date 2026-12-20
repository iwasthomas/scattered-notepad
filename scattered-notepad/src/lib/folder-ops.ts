// 분류철 쓰기 함수. memo-ops.ts와 같이 클라이언트를 인자로 받습니다.
// 규칙(이름 중복, 할일 분류철 하나, 할일 보관 금지, 메모가 든 분류철 삭제 금지)은 DB가 판정하고, 여기서는 이유 문구로 바꿉니다.
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { Space } from "./space";
import type { CreatedFolder, Result } from "./types";

type Client = SupabaseClient<Database>;

// 분류철 바로 만들기 창(new-folder-inline.tsx)은 이 문구일 때 좁은 창에 맞춘 짧은 문구를 보여 줍니다.
export const DUPLICATE_FOLDER_NAME = "같은 이름의 분류철이 있어요. 다른 이름을 적어 주세요.";

function reason(error: PostgrestError): string {
  if (error.code === "23505" && error.message.includes("folders_one_todo_per_space"))
    return "이 탭에는 이미 할일 분류철이 있어요.";
  if (error.code === "23505") return DUPLICATE_FOLDER_NAME;
  if (error.code === "23514" && error.message.includes("name")) return "분류철 이름을 적어 주세요.";
  if (error.code === "23514") return "할일 분류철은 보관할 수 없어요.";
  if (error.code === "23503") return "안에 메모가 있어요(보관한 메모 포함). 메모를 옮기면 삭제할 수 있어요.";
  return error.message;
}

const done = (error: PostgrestError | null): Result => (error ? { ok: false, error: reason(error) } : { ok: true });

export async function createFolder(client: Client, space: Space, name: string, isTodo: boolean): Promise<CreatedFolder> {
  if (name.trim() === "") return { ok: false, error: "분류철 이름을 적어 주세요." };
  const { data } = await client.auth.getClaims();
  const uid = data?.claims.sub;
  if (!uid) return { ok: false, error: "unauthorized" };
  const { data: row, error } = await client
    .from("folders")
    .insert({ user_id: uid, space, name: name.trim(), is_todo: isTodo })
    .select("id, name")
    .single();
  if (error) return { ok: false, error: reason(error) };
  return { ok: true, folder: row };
}

export async function renameFolder(client: Client, id: string, name: string): Promise<Result> {
  if (name.trim() === "") return { ok: false, error: "분류철 이름을 적어 주세요." };
  const { error } = await client.from("folders").update({ name: name.trim() }).eq("id", id);
  return done(error);
}

export async function setFolderArchived(client: Client, id: string, archived: boolean): Promise<Result> {
  const { error } = await client
    .from("folders")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id);
  return done(error);
}

// 안의 메모(보관한 것 포함)를 미분류로 옮기고 분류철을 지웁니다(2026-12-20 사용자 결정). 옮김 이력은 트리거가 남깁니다.
// 두 요청 사이에 실패해도 메모는 미분류에 남고 분류철만 그대로라, 다시 누르면 됩니다.
export async function deleteFolderMovingMemos(client: Client, id: string): Promise<Result> {
  const moved = await client.from("memos").update({ folder_id: null }).eq("folder_id", id);
  if (moved.error) return done(moved.error);
  return deleteFolderPermanently(client, id);
}

export async function countFolderMemos(client: Client, id: string): Promise<number> {
  const { count, error } = await client.from("memos").select("id", { count: "exact", head: true }).eq("folder_id", id);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function deleteFolderPermanently(client: Client, id: string): Promise<Result> {
  const { error } = await client.from("folders").delete().eq("id", id);
  return done(error);
}
