// 분류철 쓰기 함수. memo-ops.ts와 같이 클라이언트를 인자로 받습니다.
// 규칙(이름 중복, 할일 분류철 하나, 할일 보관 금지, 메모가 든 분류철 삭제 금지)은 DB가 판정하고, 여기서는 이유 문구로 바꿉니다.
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { Space } from "./space";
import type { Result } from "./types";

type Client = SupabaseClient<Database>;

function reason(error: PostgrestError): string {
  if (error.code === "23505" && error.message.includes("folders_one_todo_per_space"))
    return "이 탭에는 이미 할일 분류철이 있습니다.";
  if (error.code === "23505") return "같은 이름의 분류철이 이미 있습니다.";
  if (error.code === "23514" && error.message.includes("name")) return "분류철 이름을 적으세요.";
  if (error.code === "23514") return "할일 분류철은 보관할 수 없습니다.";
  if (error.code === "23503") return "안에 메모가 있습니다(보관한 메모 포함). 메모를 먼저 옮기세요.";
  return error.message;
}

const done = (error: PostgrestError | null): Result => (error ? { ok: false, error: reason(error) } : { ok: true });

export async function createFolder(client: Client, space: Space, name: string, isTodo: boolean): Promise<Result> {
  if (name.trim() === "") return { ok: false, error: "분류철 이름을 적으세요." };
  const { data } = await client.auth.getClaims();
  const uid = data?.claims.sub;
  if (!uid) return { ok: false, error: "unauthorized" };
  const { error } = await client
    .from("folders")
    .insert({ user_id: uid, space, name: name.trim(), is_todo: isTodo });
  return done(error);
}

export async function renameFolder(client: Client, id: string, name: string): Promise<Result> {
  if (name.trim() === "") return { ok: false, error: "분류철 이름을 적으세요." };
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

export async function deleteFolderPermanently(client: Client, id: string): Promise<Result> {
  const { error } = await client.from("folders").delete().eq("id", id);
  return done(error);
}
