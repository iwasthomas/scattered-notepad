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
