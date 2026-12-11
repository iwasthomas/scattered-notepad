"use client";

import { useState, useSyncExternalStore } from "react";
import { MemoEditDialog } from "@/components/memo-edit-dialog";
import { MemoItem } from "@/components/memo-item";
import { pendingItems, type PendingMemo } from "@/lib/pending-queue";
import type { MemoListItem } from "@/lib/queries";
import type { Space } from "@/lib/space";

const none: PendingMemo[] = [];

// 서버의 최근 메모 위에, 아직 서버에 닿지 않은 메모(전송 대기)를 얹어 보여 줍니다.
// 저장을 누르는 즉시 목록에 나타나고, 서버가 받으면 표시만 사라집니다. 서버에 있는 메모를 누르면 수정 카드가 열립니다.
export function RecentMemoList({ space, memos }: { space: Space; memos: MemoListItem[] }) {
  const [editing, setEditing] = useState<MemoListItem | null>(null);
  const pending = useSyncExternalStore(pendingItems.subscribe, pendingItems.get, () => none);
  const saved = new Set(memos.map((memo) => memo.id));
  const waiting = pending
    .filter((item) => item.space === space && !saved.has(item.id))
    .reverse()
    .map((item) => ({
      id: item.id,
      space: item.space,
      body: item.body,
      created_at: item.createdAt,
      written_at: null,
      archived_at: null,
      completed_at: null,
      folder_id: null,
      folder: null,
    }));

  if (waiting.length === 0 && memos.length === 0) {
    return <p className="text-sm text-muted-foreground">아직 저장된 메모가 없습니다.</p>;
  }
  return (
    <>
      <ul className="flex flex-col gap-2">
        {waiting.map((memo) => (
          <MemoItem key={memo.id} memo={memo} waiting />
        ))}
        {memos.map((memo) => (
          <MemoItem key={memo.id} memo={memo} onOpen={() => setEditing(memo)} />
        ))}
      </ul>
      {editing && <MemoEditDialog key={editing.id} memo={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
