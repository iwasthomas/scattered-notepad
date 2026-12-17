import { Suspense } from "react";
import { cookies } from "next/headers";
import { CaptureScreen } from "@/components/capture-screen";
import { MemoColumn } from "@/components/memo-column";
import type { MemoSource } from "@/lib/actions/memos";
import { folderMemos, listFolders, searchMemos, spaceMemos, unclassifiedMemos } from "@/lib/queries";
import { SPACE_COOKIE, toSpace, type Space } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";

// 입력 화면(design-system/pages/capture.md). 쓰기 칸을 먼저 그리고, 목록 칸(PC)은 따로 불러옵니다.
// `?folder=`(all·unclassified·분류철 id)는 왼쪽 분류철 칸에서 고른 범위, `?q=`는 목록 칸의 검색어입니다.
export default async function CapturePage({ searchParams }: PageProps<"/">) {
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);
  const params = await searchParams;
  const filter = typeof params.folder === "string" ? params.folder : "all";
  const query = typeof params.q === "string" ? params.q.trim() : "";

  return (
    <CaptureScreen space={space} query={query} folders={captureFolders(space)}>
      <Suspense key={`${space}:${filter}:${query}`} fallback={<ColumnFallback />}>
        <Column space={space} filter={filter} query={query} />
      </Suspense>
    </CaptureScreen>
  );
}

// 세그먼트 줄의 분류철. 목록과 나란히 읽고 기다리지 않고 넘깁니다. 읽지 못하면 null.
async function captureFolders(space: Space) {
  try {
    const rows = await listFolders(await createClient(), space);
    return rows.filter((row) => !row.archived_at).map(({ id, name }) => ({ id, name }));
  } catch {
    return null;
  }
}

function ColumnFallback() {
  return (
    <p className="px-4 py-3 text-sm text-muted-foreground">불러오는 중…</p>
  );
}

async function Column({ space, filter, query }: { space: Space; filter: string; query: string }) {
  const source: MemoSource =
    filter === "all"
      ? { kind: "all", space }
      : filter === "unclassified"
        ? { kind: "unclassified", space }
        : { kind: "folder", folderId: filter };
  let loaded;
  try {
    loaded = await readColumn(space, source, query);
  } catch {
    return (
      <p className="px-4 py-3 text-sm text-danger">메모를 불러오지 못했습니다. 새로고침해 보세요.</p>
    );
  }
  return (
    <MemoColumn
      space={space}
      filter={filter}
      query={query}
      source={query ? undefined : source}
      first={loaded.first}
      limited={loaded.limited}
    />
  );
}

// 검색어가 있으면 그 탭에서 찾은 결과(보관 제외, 더 보기 없음), 없으면 고른 범위의 첫 쪽.
async function readColumn(space: Space, source: MemoSource, query: string) {
  const client = await createClient();
  if (query) {
    const { items, limited } = await searchMemos(client, query, space, false);
    return { first: { items, next: null }, limited };
  }
  const first =
    source.kind === "folder"
      ? await folderMemos(client, source.folderId)
      : source.kind === "unclassified"
        ? await unclassifiedMemos(client, space)
        : await spaceMemos(client, space);
  return { first, limited: false };
}
