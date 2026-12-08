import { createClient } from "@supabase/supabase-js";

// Vercel cron 전용. Supabase Free의 7일 비활동 정지를 막으려고 하루 한 번 DB 함수를 부릅니다.
// keepalive()가 system_status.last_ok_at을 직접 기록하므로 여기서는 DB에 따로 쓰지 않습니다.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    // 빈 Bearer를 받아들이지 않도록, 설정이 빠졌으면 401이 아니라 500으로 알립니다.
    console.error("keepalive: CRON_SECRET is not configured");
    return Response.json({ error: "cron_secret_not_configured" }, { status: 500 });
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  // 쿠키 없는 anon 클라이언트. keepalive()는 anon 실행 권한이 있습니다.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data, error } = await supabase.rpc("keepalive");
  if (error) {
    console.error("keepalive: failed", error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }

  console.log("keepalive: ok", data);
  return Response.json({ last_ok_at: data });
}
