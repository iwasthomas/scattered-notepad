"use client";

import { useState } from "react";
import { MemoItem } from "@/components/memo-item";
import { Button } from "@/components/ui/button";
import { CheckBox } from "@/components/ui/check-box";
import { moreDone, setCompleted } from "@/lib/actions/memos";
import { formatMonthDay } from "@/lib/format";
import { TODO_ONLY_UNDO } from "@/lib/memo-ops";
import type { DoneState } from "@/lib/period";
import type { DonePage } from "@/lib/queries";
import type { Space } from "@/lib/space";

const FAILED = "처리하지 못했습니다. 연결을 확인하고 다시 해 보세요.";

// 완료 목록(design-system/pages/done.md). 읽기 전용이고 메모를 눌러도 열리지 않습니다.
// 체크 상자는 할일 분류철 안의 메모만 풀 수 있고(취소하면 목록에서 빠짐), 할일 밖으로 옮긴 메모는 이유만 보여 줍니다.
export function DoneList({ state, space, first }: { state: DoneState; space: Space; first: DonePage }) {
  const [items, setItems] = useState(first.items);
  const [next, setNext] = useState(first.next);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ id: string; text: string } | null>(null);

  async function undo(id: string, todo: boolean) {
    if (!todo) return setMessage({ id, text: TODO_ONLY_UNDO });
    if (busy) return;
    setBusy(id);
    setMessage(null);
    try {
      const result = await setCompleted(id, false);
      if (!result.ok) return setMessage({ id, text: result.error });
      setItems((list) => list.filter((memo) => memo.id !== id));
    } catch {
      setMessage({ id, text: FAILED });
    } finally {
      setBusy(null);
    }
  }

  async function more() {
    if (!next || busy) return;
    setBusy("more");
    setMessage(null);
    try {
      const result = await moreDone(state, space, next);
      if (!result.ok) return setMessage({ id: "more", text: FAILED });
      setItems((list) => [...list, ...result.data.items.filter((m) => !list.some((x) => x.id === m.id))]);
      setNext(result.data.next);
    } catch {
      setMessage({ id: "more", text: FAILED });
    } finally {
      setBusy(null);
    }
  }

  if (items.length === 0 && !next) {
    return <p className="text-sm text-muted-foreground">이 기간에 완료한 메모가 없습니다.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {items.map((memo) => {
          const reasonId = `done-reason-${memo.id}`;
          return (
            <MemoItem
              key={memo.id}
              memo={memo}
              check={
                <CheckBox
                  checked={busy !== memo.id}
                  label={`완료 취소: ${memo.body.slice(0, 40)}`}
                  describedBy={message?.id === memo.id ? reasonId : undefined}
                  onClick={() => void undo(memo.id, memo.folder?.is_todo === true)}
                />
              }
              meta={
                <>
                  {formatMonthDay(memo.completed_at)} 완료 · {memo.folder?.name ?? "미분류"}
                  {memo.archived_at && " · 보관"}
                </>
              }
            >
              {message?.id === memo.id && (
                <p id={reasonId} className="pr-3 pb-3 pl-12 text-sm text-muted-foreground">
                  {message.text}
                </p>
              )}
            </MemoItem>
          );
        })}
      </ul>
      {next && (
        <Button className="self-center" onClick={() => void more()}>
          {busy === "more" ? "불러오는 중…" : "더 보기"}
        </Button>
      )}
      {message?.id === "more" && (
        <p id="done-error-more" className="text-sm text-danger">
          {message.text}
        </p>
      )}
    </div>
  );
}
