import { Suspense } from "react";
import { cookies } from "next/headers";
import { ArchiveList } from "@/components/archive-list";
import { SpaceScreen } from "@/components/space-screen";
import { PageTitle } from "@/components/ui/page-title";
import { archivedMemos } from "@/lib/queries";
import { SPACE_COOKIE, toSpace, type Space } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";

// 보관함(design-system/pages/archive.md). 현재 탭의 보관한 메모만 보여 줍니다.
export default async function ArchivePage() {
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);

  return (
    <>
      <PageTitle>보관함</PageTitle>
      <SpaceScreen space={space}>
        <Suspense fallback={<p className="text-sm text-muted-foreground">불러오는 중…</p>}>
          <Archived space={space} />
        </Suspense>
      </SpaceScreen>
    </>
  );
}

async function Archived({ space }: { space: Space }) {
  let page;
  try {
    page = await archivedMemos(await createClient(), space);
  } catch {
    return <p className="text-sm text-danger">보관한 메모를 불러오지 못했습니다. 새로고침해 보세요.</p>;
  }
  return <ArchiveList key={space} space={space} first={page} />;
}
