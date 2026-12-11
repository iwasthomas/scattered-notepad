// 서버 액션들이 함께 쓰는 실행 틀. "use server" 파일이 아니라서 브라우저에서 부를 수 없습니다.
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Result } from "@/lib/types";

type Client = Awaited<ReturnType<typeof createClient>>;

// 쓰기가 성공하면 메모와 분류철이 보이는 화면을 모두 갱신합니다. 던지지 않고 Result로 돌려줍니다.
export async function run(op: (client: Client) => Promise<Result>): Promise<Result> {
  try {
    const result = await op(await createClient());
    if (result.ok) {
      revalidatePath("/");
      revalidatePath("/archive");
      revalidatePath("/search");
      revalidatePath("/done");
      revalidatePath("/folders", "layout");
    }
    return result;
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}
