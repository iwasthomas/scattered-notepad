import { Suspense } from "react";
import { ExportRow, LogoutRow, PendingRow, SettingsRow } from "@/components/settings-rows";
import { PageTitle } from "@/components/ui/page-title";
import { formatDateTime } from "@/lib/format";
import { keepaliveStatus } from "@/lib/keepalive-status";
import { createClient } from "@/lib/supabase/server";

// 설정(design-system/pages/settings.md): 내보내기, 접속 유지 상태, 전송 대기, 로그아웃.
export default function SettingsPage() {
  return (
    <>
      <PageTitle>설정</PageTitle>
      <ul className="flex flex-col">
        <ExportRow />
        <Suspense fallback={<SettingsRow title="접속 유지 상태" description="불러오는 중…" />}>
          <Keepalive />
        </Suspense>
        <PendingRow />
        <LogoutRow />
      </ul>
    </>
  );
}

async function Keepalive() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("system_status")
    .select("last_ok_at")
    .eq("key", "keepalive")
    .maybeSingle();
  if (error) return <SettingsRow title="접속 유지 상태" description="상태를 불러오지 못했습니다." warn />;

  const lastOkAt = data?.last_ok_at ?? null;
  const status = keepaliveStatus(lastOkAt);
  return (
    <SettingsRow
      title="접속 유지 상태"
      description={lastOkAt ? `마지막 성공 ${formatDateTime(lastOkAt)}` : "마지막 성공 시각이 없습니다."}
      warn={status.warn}
    >
      <span className={status.warn ? "font-medium" : "font-medium text-success"}>{status.message}</span>
    </SettingsRow>
  );
}
