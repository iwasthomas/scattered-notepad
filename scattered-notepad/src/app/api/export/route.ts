import { exportChunks } from "@/lib/export";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

// 전체 내보내기(JSON, 스트리밍). proxy는 /api/*를 보내지 않으므로 로그인 확인은 여기서 합니다.
export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return Response.json({ error: "unauthorized" }, { status: 401 });

  const now = new Date();
  const chunks = exportChunks(supabase, now);
  let first: IteratorResult<string>;
  try {
    first = await chunks.next();
  } catch (error) {
    console.error("export: failed", (error as Error).message);
    return Response.json({ error: "export_failed" }, { status: 500 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      if (!first.done) controller.enqueue(encoder.encode(first.value));
    },
    async pull(controller) {
      try {
        const next = await chunks.next();
        if (next.done) controller.close();
        else controller.enqueue(encoder.encode(next.value));
      } catch (error) {
        // 연결을 끊어 JSON이 닫히지 않게 합니다. 변환 스크립트가 읽기에서 실패합니다.
        console.error("export: failed mid-stream", (error as Error).message);
        controller.error(error);
      }
    },
  });

  const day = formatDateTime(now.toISOString()).slice(0, 10).replaceAll("-", "");
  return new Response(stream, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="scattered-notepad-${day}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
