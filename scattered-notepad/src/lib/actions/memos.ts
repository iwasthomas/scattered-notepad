"use server";

import { revalidatePath } from "next/cache";
import { createMemo } from "@/lib/memo-ops";
import { createClient } from "@/lib/supabase/server";
import { toSpace } from "@/lib/space";
import type { Result } from "@/lib/types";

// 전송 대기 목록의 flush()만 부릅니다.
export async function saveMemo(input: { id: string; space: string; body: string }): Promise<Result> {
  try {
    const supabase = await createClient();
    const result = await createMemo(supabase, { ...input, space: toSpace(input.space) });
    if (result.ok) revalidatePath("/");
    return result;
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}
