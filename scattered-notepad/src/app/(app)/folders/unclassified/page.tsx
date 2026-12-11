import { Suspense } from "react";
import { cookies } from "next/headers";
import { BackToFolders } from "@/components/back-to-folders";
import { MemoList } from "@/components/memo-list";
import { SpaceScreen } from "@/components/space-screen";
import { PageTitle } from "@/components/ui/page-title";
import { unclassifiedMemos } from "@/lib/queries";
import { SPACE_COOKIE, toSpace, type Space } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";

// 미분류함. 현재 탭의 미분류 메모를 누르면 분류철 선택창이 바로 열립니다.
export default async function UnclassifiedPage() {
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);

  return (
    <>
      <BackToFolders />
      <PageTitle>미분류함</PageTitle>
      <SpaceScreen space={space}>
        <Suspense fallback={<p className="text-sm text-muted-foreground">불러오는 중…</p>}>
          <Unclassified space={space} />
        </Suspense>
      </SpaceScreen>
    </>
  );
}

async function Unclassified({ space }: { space: Space }) {
  let page;
  try {
    page = await unclassifiedMemos(await createClient(), space);
  } catch {
    return <p className="text-sm text-danger">미분류 메모를 불러오지 못했습니다. 새로고침해 보세요.</p>;
  }
  return (
    <MemoList key={space} first={page} source={{ kind: "unclassified", space }} pick empty="미분류 메모가 없습니다." />
  );
}
