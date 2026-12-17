"use client";

import { useState } from "react";
import { MemoItem } from "@/components/memo-item";
import { Button } from "@/components/ui/button";
import { deleteMemoPermanently, moreMemos, setArchived } from "@/lib/actions/memos";
import type { MemoPage } from "@/lib/queries";
import type { Space } from "@/lib/space";

const FAILED = "처리하지 못했어요. 연결을 확인하고 다시 해 주세요.";

// 보관한 메모 목록(design-system/pages/archive.md). 항목마다 "보관 해제"와 "영구 삭제".
// 영구 삭제는 그 항목 아래에 확인 문구를 펼쳐 한 번 더 묻고, 한 번에 한 항목만 펼칩니다.
export function ArchiveList({ space, first }: { space: Space; first: MemoPage }) {
  const [items, setItems] = useState(first.items);
  const [next, setNext] = useState(first.next);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);

  async function act(id: string, call: () => Promise<{ ok: boolean }>) {
    if (busy) return;
    setBusy(id);
    setError(null);
    try {
      const result = await call();
      if (!result.ok) return setError({ id, text: FAILED });
      setItems((list) => list.filter((memo) => memo.id !== id));
      setConfirming(null);
    } catch {
      setError({ id, text: FAILED });
    } finally {
      setBusy(null);
    }
  }

  async function more() {
    if (!next || busy) return;
    setBusy("more");
    setError(null);
    try {
      const result = await moreMemos({ kind: "archived", space }, next);
      if (!result.ok) return setError({ id: "more", text: FAILED });
      setItems((list) => [...list, ...result.data.items.filter((m) => !list.some((x) => x.id === m.id))]);
      setNext(result.data.next);
    } catch {
      setError({ id: "more", text: FAILED });
    } finally {
      setBusy(null);
    }
  }

  if (items.length === 0 && !next) {
    return <p className="text-sm text-muted-foreground">보관한 메모가 없어요.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {items.map((memo) => (
          <MemoItem key={memo.id} memo={memo}>
            <div className="flex justify-end gap-2 px-3 pb-3">
              <Button onClick={() => void act(memo.id, () => setArchived(memo.id, false))}>
                {busy === memo.id && confirming !== memo.id ? "해제 중…" : "보관 해제"}
              </Button>
              <Button
                variant="danger"
                aria-expanded={confirming === memo.id}
                onClick={() => setConfirming(confirming === memo.id ? null : memo.id)}
              >
                영구 삭제
              </Button>
            </div>
            {confirming === memo.id && (
              <div className="rounded-b-[var(--radius-card)] bg-danger-surface p-3">
                <p className="text-sm text-danger">이 메모를 영구 삭제할까요? 삭제하면 되돌릴 수 없어요.</p>
                <div className="mt-2 flex justify-end gap-2">
                  <Button onClick={() => setConfirming(null)}>닫기</Button>
                  <Button variant="danger" onClick={() => void act(memo.id, () => deleteMemoPermanently(memo.id))}>
                    {busy === memo.id ? "삭제 중…" : "삭제"}
                  </Button>
                </div>
              </div>
            )}
            {error?.id === memo.id && (
              <p id={`archive-error-${memo.id}`} role="alert" className="px-3 pb-3 text-sm text-danger">
                {error.text}
              </p>
            )}
          </MemoItem>
        ))}
      </ul>
      {next && (
        <Button className="self-center" onClick={() => void more()}>
          {busy === "more" ? "불러오는 중…" : "더 보기"}
        </Button>
      )}
      {error?.id === "more" && (
        <p id="archive-error-more" role="alert" className="text-sm text-danger">
          {error.text}
        </p>
      )}
    </div>
  );
}
