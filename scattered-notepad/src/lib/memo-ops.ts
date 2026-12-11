// 메모 쓰기 함수. Supabase 클라이언트를 인자로 받아, 서버(쿠키 세션)와 브라우저 어느 쪽 클라이언트로도
// 부를 수 있게 둡니다(2026-12-08 게이트 변경 조건). 서버 액션은 클라이언트를 만들어 이 함수를 부르기만 합니다.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { Space } from "./space";
import type { Result } from "./types";

type Client = SupabaseClient<Database>;

async function userId(client: Client): Promise<string | null> {
  const { data } = await client.auth.getClaims();
  return data?.claims.sub ?? null;
}

// 생성 전용. 같은 id가 이미 있으면 바꾸지 않고 성공으로 봅니다(재전송이 와도 분류철을 되돌리지 않음).
// 새 메모는 항상 미분류입니다.
export async function createMemo(
  client: Client,
  input: { id: string; space: Space; body: string },
): Promise<Result> {
  if (input.body.trim() === "") return { ok: false, error: "메모가 비어 있습니다" };
  const uid = await userId(client);
  if (!uid) return { ok: false, error: "unauthorized" };

  const { error } = await client
    .from("memos")
    .upsert(
      { id: input.id, user_id: uid, space: input.space, body: input.body },
      { onConflict: "id", ignoreDuplicates: true },
    );
  return error ? { ok: false, error: error.message } : { ok: true };
}

// 본문 수정. 수정 이력은 남기지 않습니다(updated_at은 트리거가 갱신).
export async function updateMemoBody(client: Client, id: string, body: string): Promise<Result> {
  if (body.trim() === "") return { ok: false, error: "본문이 비어 있어 저장할 수 없습니다." };
  const { error } = await client.from("memos").update({ body }).eq("id", id);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function setArchived(client: Client, id: string, archived: boolean): Promise<Result> {
  const { error } = await client
    .from("memos")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id);
  return error ? { ok: false, error: error.message } : { ok: true };
}

// 영구 삭제는 보관한 메모만. 보관 여부 검사와 삭제를 한 문장으로 해서, 사이에 보관이 풀려도 지우지 않습니다.
export async function deleteArchivedMemo(client: Client, id: string): Promise<Result> {
  const { data, error } = await client
    .from("memos")
    .delete()
    .eq("id", id)
    .not("archived_at", "is", null)
    .select("id");
  if (error) return { ok: false, error: error.message };
  return data.length === 1 ? { ok: true } : { ok: false, error: "보관한 메모만 영구 삭제할 수 있습니다." };
}

// 분류철 옮기기. folderId가 null이면 미분류. 분류 이력은 DB 트리거가 남기고,
// 다른 탭의 분류철로는 외래 키가 거부합니다.
export async function moveMemo(client: Client, id: string, folderId: string | null): Promise<Result> {
  const { error } = await client.from("memos").update({ folder_id: folderId }).eq("id", id);
  return error ? { ok: false, error: error.message } : { ok: true };
}
