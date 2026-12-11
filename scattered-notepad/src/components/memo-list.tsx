"use client";

import { useState } from "react";
import { FolderPicker } from "@/components/folder-picker";
import { MemoEditDialog } from "@/components/memo-edit-dialog";
import { MemoItem } from "@/components/memo-item";
import { Button } from "@/components/ui/button";
import { moreMemos, type MemoSource } from "@/lib/actions/memos";
import type { MemoListItem, MemoPage } from "@/lib/queries";

// 분류철 안·미분류함의 메모 목록. 50건씩 "더 보기".
// 첫 쪽은 서버가 그리므로 메모를 옮기거나 보관하면 서버 갱신으로 바로 맞춰지고, 더 불러온 쪽만 여기서 들고 있습니다.
// pick: 메모를 누르면 수정 카드 대신 분류철 선택창을 바로 엽니다(미분류함).
export function MemoList({
  first,
  source,
  pick = false,
  empty,
}: {
  first: MemoPage;
  source: MemoSource;
  pick?: boolean;
  empty: string;
}) {
  const [extra, setExtra] = useState<MemoListItem[]>([]);
  const [next, setNext] = useState(first.next);
  const [open, setOpen] = useState<MemoListItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // 목록에서 빠진 메모(다른 분류철로 옮김, 보관). 더 불러온 쪽은 서버 갱신이 닿지 않으므로 여기서 뺍니다.
  const [gone, setGone] = useState<Set<string>>(new Set());

  const shown = new Set(first.items.map((m) => m.id));
  const items = [...first.items, ...extra.filter((m) => !shown.has(m.id))].filter((m) => !gone.has(m.id));

  async function more() {
    if (!next || loading) return;
    setLoading(true);
    setError("");
    try {
      const result = await moreMemos(source, next);
      if (!result.ok) return setError("더 불러오지 못했습니다. 다시 눌러 보세요.");
      setExtra((list) => [...list, ...result.data.items]);
      setNext(result.data.next);
    } catch {
      setError("더 불러오지 못했습니다. 다시 눌러 보세요.");
    } finally {
      setLoading(false);
    }
  }

  function leave(id: string, left: boolean) {
    setGone((set) => {
      const copy = new Set(set);
      if (left) copy.add(id);
      else copy.delete(id);
      return copy;
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {items.length === 0 && !next && <p className="text-sm text-muted-foreground">{empty}</p>}
      <ul className="flex flex-col gap-2">
        {items.map((memo) => (
          <MemoItem key={memo.id} memo={memo} onOpen={() => setOpen(memo)} />
        ))}
      </ul>
      {next && (
        <Button className="self-center" onClick={() => void more()}>
          {loading ? "불러오는 중…" : "더 보기"}
        </Button>
      )}
      {error && (
        <p id="list-error" role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {open && pick && (
        <FolderPicker key={open.id} memo={open} onClose={() => setOpen(null)} onMoved={() => leave(open.id, true)} />
      )}
      {open && !pick && (
        <MemoEditDialog
          key={open.id}
          memo={open}
          onClose={() => setOpen(null)}
          onLeave={(left) => leave(open.id, left)}
          onSaved={(body) => setExtra((list) => list.map((m) => (m.id === open.id ? { ...m, body } : m)))}
        />
      )}
    </div>
  );
}
