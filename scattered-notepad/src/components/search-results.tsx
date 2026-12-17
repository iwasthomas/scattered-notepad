"use client";

import { useState } from "react";
import { MemoEditDialog } from "@/components/memo-edit-dialog";
import { MemoItem } from "@/components/memo-item";
import type { MemoListItem } from "@/lib/queries";

// 검색 결과(design-system/pages/search.md). 결과를 누르면 메모 수정 카드를 엽니다.
// 고치거나 옮기거나 보관하면 서버 액션이 /search를 갱신해 결과가 다시 그려집니다.
export function SearchResults({ items, limited }: { items: MemoListItem[]; limited: boolean }) {
  const [open, setOpen] = useState<MemoListItem | null>(null);

  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">찾는 메모가 없어요. 다른 검색어로 찾아 주세요.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <p id="search-count" className="text-sm text-muted-foreground">
        {items.length}건
      </p>
      <ul className="flex flex-col gap-2">
        {items.map((memo) => (
          <MemoItem key={memo.id} memo={memo} search onOpen={() => setOpen(memo)} />
        ))}
      </ul>
      {limited && (
        <p id="search-limited" className="text-sm text-muted-foreground">
          결과가 많아요. 검색어를 더 구체적으로 적으면 정확해져요.
        </p>
      )}
      {open && <MemoEditDialog key={open.id} memo={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
