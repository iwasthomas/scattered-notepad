"use client";

import { useSyncExternalStore } from "react";
import { MemoItem } from "@/components/memo-item";
import { pendingItems, type PendingMemo } from "@/lib/pending-queue";
import type { MemoListItem } from "@/lib/queries";
import type { Space } from "@/lib/space";

const none: PendingMemo[] = [];

// 서버의 최근 메모 위에, 아직 서버에 닿지 않은 메모(전송 대기)를 얹어 보여 줍니다.
// 저장을 누르는 즉시 목록에 나타나고, 서버가 받으면 표시만 사라집니다.
export function RecentMemoList({ space, memos }: { space: Space; memos: MemoListItem[] }) {
  const pending = useSyncExternalStore(pendingItems.subscribe, pendingItems.get, () => none);
  const saved = new Set(memos.map((memo) => memo.id));
  const waiting = pending
    .filter((item) => item.space === space && !saved.has(item.id))
    .reverse()
    .map((item) => ({
      id: item.id,
      body: item.body,
      created_at: item.createdAt,
      written_at: null,
      archived_at: null,
      folder: null,
    }));

  if (waiting.length === 0 && memos.length === 0) {
    return <p className="text-sm text-muted-foreground">아직 저장된 메모가 없습니다.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {waiting.map((memo) => (
        <MemoItem key={memo.id} memo={memo} waiting />
      ))}
      {memos.map((memo) => (
        <MemoItem key={memo.id} memo={memo} />
      ))}
    </ul>
  );
}
