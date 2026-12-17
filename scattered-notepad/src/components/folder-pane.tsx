import { cookies } from "next/headers";
import { FolderPaneView } from "@/components/folder-pane-view";
import { daysSince } from "@/lib/format";
import { listFolders, unclassifiedSummary } from "@/lib/queries";
import { SPACE_COOKIE, toSpace } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";

// PC 왼쪽 분류철 칸(MASTER 4절). 공통 레이아웃이 Suspense 안에 두므로 이 읽기가 화면을 막지 않습니다.
// 전체 개수 = 미분류 + 모든 분류철(보관한 분류철 포함)의 보관하지 않은 메모.
export async function FolderPane() {
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);
  let folders, unclassified;
  try {
    const client = await createClient();
    [folders, unclassified] = await Promise.all([listFolders(client, space), unclassifiedSummary(client, space)]);
  } catch {
    return <FolderPaneView rows={null} />;
  }
  const total = unclassified.count + folders.reduce((sum, folder) => sum + folder.count, 0);
  const days = unclassified.oldest ? daysSince(unclassified.oldest) : null;
  const rows = [
    { key: "all", name: "전체", count: total },
    // 방치 일수는 가장 오래된 미분류 메모부터. 오늘 저장한 것뿐이면(0일) 붙이지 않습니다.
    { key: "unclassified", name: days ? `미분류 (${days}일째)` : "미분류", count: unclassified.count },
    ...folders.filter((f) => !f.archived_at).map((f) => ({ key: f.id, name: f.name, count: f.count })),
  ];
  return <FolderPaneView rows={rows} />;
}
