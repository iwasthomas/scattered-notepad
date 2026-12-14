import { Suspense } from "react";
import { cookies } from "next/headers";
import { CaptureScreen } from "@/components/capture-screen";
import { RecentMemoList } from "@/components/recent-memo-list";
import { PageTitle } from "@/components/ui/page-title";
import { listFolders, recentMemos } from "@/lib/queries";
import { SPACE_COOKIE, toSpace, type Space } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";

// 입력 화면. 입력창을 먼저 그리고, 최근 메모는 아래에서 따로 불러옵니다(design-system/pages/capture.md).
export default async function CapturePage() {
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);

  return (
    <>
      <PageTitle>메모</PageTitle>
      <CaptureScreen space={space} folders={captureFolders(space)}>
        <Suspense fallback={<p className="text-sm text-muted-foreground">불러오는 중…</p>}>
          <RecentMemos space={space} />
        </Suspense>
      </CaptureScreen>
    </>
  );
}

// 칩 줄의 분류철. 최근 메모와 나란히 읽고 기다리지 않고 넘깁니다. 읽지 못하면 null.
async function captureFolders(space: Space) {
  try {
    const rows = await listFolders(await createClient(), space);
    return rows.filter((row) => !row.archived_at).map(({ id, name }) => ({ id, name }));
  } catch {
    return null;
  }
}

async function RecentMemos({ space }: { space: Space }) {
  let memos;
  try {
    memos = await recentMemos(await createClient(), space);
  } catch {
    return <p className="text-sm text-danger">최근 메모를 불러오지 못했습니다. 새로고침해 보세요.</p>;
  }
  return <RecentMemoList space={space} memos={memos} />;
}
