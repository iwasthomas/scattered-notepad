import { Suspense } from "react";
import { cookies } from "next/headers";
import { FolderOverview } from "@/components/folder-overview";
import { SpaceScreen } from "@/components/space-screen";
import { PageTitle } from "@/components/ui/page-title";
import { listFolders, unclassifiedSummary } from "@/lib/queries";
import { SPACE_COOKIE, toSpace, type Space } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";

// 분류철 목록(design-system/pages/folders.md). 현재 탭의 미분류함, 분류철, 보관된 분류철.
export default async function FoldersPage() {
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);

  return (
    <>
      <PageTitle>분류철</PageTitle>
      <SpaceScreen space={space}>
        <Suspense fallback={<p className="text-sm text-muted-foreground">불러오는 중…</p>}>
          <Folders space={space} />
        </Suspense>
      </SpaceScreen>
    </>
  );
}

async function Folders({ space }: { space: Space }) {
  let folders, unclassified;
  try {
    const client = await createClient();
    [folders, unclassified] = await Promise.all([listFolders(client, space), unclassifiedSummary(client, space)]);
  } catch {
    return <p className="text-sm text-danger">분류철을 불러오지 못했습니다. 새로고침해 보세요.</p>;
  }
  return <FolderOverview key={space} space={space} folders={folders} unclassified={unclassified} />;
}
