"use server";

import { revalidatePath } from "next/cache";
import { createMemo, deleteArchivedMemo, setArchived as setArchivedOp, updateMemoBody as updateMemoBodyOp } from "@/lib/memo-ops";
import { archivedMemos, type MemoPage } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { toSpace } from "@/lib/space";
import type { Result } from "@/lib/types";

// 메모가 보이는 화면들. 액션이 끝나면 함께 갱신합니다.
function revalidateMemoScreens() {
  revalidatePath("/");
  revalidatePath("/archive");
}

async function run(op: (client: Awaited<ReturnType<typeof createClient>>) => Promise<Result>): Promise<Result> {
  try {
    const result = await op(await createClient());
    if (result.ok) revalidateMemoScreens();
    return result;
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

// 전송 대기 목록의 flush()만 부릅니다.
export async function saveMemo(input: { id: string; space: string; body: string }): Promise<Result> {
  return run((client) => createMemo(client, { ...input, space: toSpace(input.space) }));
}

export async function updateMemoBody(id: string, body: string): Promise<Result> {
  return run((client) => updateMemoBodyOp(client, id, body));
}

export async function setArchived(id: string, archived: boolean): Promise<Result> {
  return run((client) => setArchivedOp(client, id, archived));
}

export async function deleteMemoPermanently(id: string): Promise<Result> {
  return run((client) => deleteArchivedMemo(client, id));
}

// 보관함의 "더 보기".
export async function moreArchivedMemos(
  space: string,
  cursor: { created_at: string; id: string },
): Promise<{ ok: true; page: MemoPage } | { ok: false; error: string }> {
  try {
    return { ok: true, page: await archivedMemos(await createClient(), toSpace(space), cursor) };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}
