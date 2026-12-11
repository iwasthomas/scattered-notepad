import { Suspense } from "react";
import { BackToFolders } from "@/components/back-to-folders";
import { FolderHeader } from "@/components/folder-header";
import { MemoList } from "@/components/memo-list";
import { folderMemos, getFolder } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

// 분류철 안. 이름 바꾸기·보관과 메모 목록.
export default async function FolderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <>
      <BackToFolders />
      <Suspense fallback={<p className="mt-4 text-sm text-muted-foreground">불러오는 중…</p>}>
        <FolderContent id={id} />
      </Suspense>
    </>
  );
}

async function FolderContent({ id }: { id: string }) {
  let folder, page;
  try {
    const client = await createClient();
    [folder, page] = await Promise.all([getFolder(client, id), folderMemos(client, id)]);
  } catch {
    return <p className="mt-4 text-sm text-danger">분류철을 불러오지 못했습니다. 새로고침해 보세요.</p>;
  }
  if (!folder) return <p className="mt-4 text-sm text-muted-foreground">없는 분류철입니다.</p>;
  return (
    <>
      <FolderHeader folder={folder} />
      <MemoList
        first={page}
        source={{ kind: "folder", folderId: id }}
        todo={folder.is_todo}
        empty="이 분류철에는 메모가 없습니다."
      />
    </>
  );
}
