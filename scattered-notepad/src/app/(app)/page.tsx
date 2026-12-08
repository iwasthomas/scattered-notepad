import { Suspense } from "react";
import { cookies } from "next/headers";
import { CaptureForm } from "@/components/capture-form";
import { MemoItem } from "@/components/memo-item";
import { SpaceTabs } from "@/components/space-tabs";
import { PageTitle } from "@/components/ui/page-title";
import { recentMemos } from "@/lib/queries";
import { SPACE_COOKIE, toSpace, type Space } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";

// 입력 화면. 입력창을 먼저 그리고, 최근 메모는 아래에서 따로 불러옵니다(design-system/pages/capture.md).
export default async function CapturePage() {
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);

  return (
    <>
      <PageTitle>메모</PageTitle>
      <div className="flex flex-col gap-4">
        <SpaceTabs space={space} />
        <CaptureForm key={space} space={space} />
        <section aria-labelledby="recent-title" className="mt-4">
          <h2 id="recent-title" className="mb-2 text-sm text-muted-foreground">
            최근 메모
          </h2>
          <Suspense fallback={<p className="text-sm text-muted-foreground">불러오는 중…</p>}>
            <RecentMemos space={space} />
          </Suspense>
        </section>
      </div>
    </>
  );
}

async function RecentMemos({ space }: { space: Space }) {
  let memos;
  try {
    memos = await recentMemos(await createClient(), space);
  } catch {
    return <p className="text-sm text-danger">최근 메모를 불러오지 못했습니다. 새로고침해 보세요.</p>;
  }
  if (memos.length === 0) {
    return <p className="text-sm text-muted-foreground">아직 저장된 메모가 없습니다.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {memos.map((memo) => (
        <MemoItem key={memo.id} memo={memo} />
      ))}
    </ul>
  );
}
