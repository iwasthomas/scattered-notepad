"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { MemoList } from "@/components/memo-list";
import type { MemoSource } from "@/lib/actions/memos";
import { listedItems, type PendingMemo } from "@/lib/pending-queue";
import type { MemoListItem, MemoPage } from "@/lib/queries";
import type { Space } from "@/lib/space";

const none: PendingMemo[] = [];

// PC 입력 화면 목록 칸의 메모(MASTER 4절, pages/capture.md). 칸(section)과 검색 줄은 capture-screen.tsx.
// 검색어(query)가 있으면 그 탭에서 찾은 결과이고, 없으면 분류철 칸에서 고른 범위(filter: "all" | "unclassified" | 분류철 id)의
// 메모입니다. 아직 서버에 닿지 않은 그 범위의 메모(전송 대기)를 맨 위에 얹습니다. 방금 보낸 메모도 서버 목록에
// 나타날 때까지 "전송 대기"로 남겨 두어, 행이 사라졌다 다시 나타나지 않습니다(pending-queue.ts listedItems).
export function MemoColumn({
  space,
  filter,
  query,
  source,
  first,
  limited = false,
}: {
  space: Space;
  filter: string;
  query: string;
  source?: MemoSource;
  first: MemoPage;
  limited?: boolean;
}) {
  const router = useRouter();
  const pending = useSyncExternalStore(listedItems.subscribe, listedItems.get, () => none);

  const saved = new Set(first.items.map((memo) => memo.id));
  const inFilter = (item: PendingMemo) =>
    filter === "all" || (filter === "unclassified" ? !item.folderId : item.folderId === filter);
  const waiting: MemoListItem[] = query
    ? []
    : pending
        .filter((item) => item.space === space && inFilter(item) && !saved.has(item.id))
        .reverse()
        .map((item) => ({
          id: item.id,
          space: item.space,
          body: item.body,
          created_at: item.createdAt,
          written_at: null,
          archived_at: null,
          completed_at: null,
          folder_id: item.folderId ?? null,
          folder: null,
        }));

  return (
    <>
      {query && (
        <p className="flex items-center justify-between gap-2 border-b border-border px-4 py-2 text-[13px] text-muted-foreground">
          <span>
            검색 결과 {first.items.length}건{limited && " · 더 구체적으로 적으면 정확해져요"}
          </span>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="min-h-9 cursor-pointer underline-offset-4 hover:text-foreground hover:underline"
          >
            검색 지우기
          </button>
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto max-md:px-4 max-md:pt-3">
        <MemoList
          row
          first={first}
          source={source}
          waiting={waiting}
          fresh={new Set(pending.map((item) => item.id))}
          empty={query ? "찾은 메모가 없어요." : "아직 저장한 메모가 없어요."}
        />
      </div>
    </>
  );
}
