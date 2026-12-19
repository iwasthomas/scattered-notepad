"use client";

import { useState } from "react";
import { FolderPicker } from "@/components/folder-picker";
import { MemoEditDialog } from "@/components/memo-edit-dialog";
import { MemoItem } from "@/components/memo-item";
import { MemoRow } from "@/components/memo-row";
import { Button } from "@/components/ui/button";
import { CheckBox } from "@/components/ui/check-box";
import { moreMemos, setCompleted, type MemoSource } from "@/lib/actions/memos";
import type { MemoListItem, MemoPage } from "@/lib/queries";

// 분류철 안·미분류함의 메모 목록. 50건씩 "더 보기".
// 첫 쪽은 서버가 그리므로 메모를 옮기거나 보관하면 서버 갱신으로 바로 맞춰지고, 더 불러온 쪽만 여기서 들고 있습니다.
// pick: 메모를 누르면 수정 카드 대신 분류철 선택창을 바로 엽니다(미분류함).
// todo: 할일 분류철. 메모마다 완료 체크 상자를 둡니다(체크하면 완료 시각이 찍히고, 풀면 취소).
// row: 입력 화면 목록 칸의 한 줄 행(memo-row.tsx)으로 그립니다. waiting은 그 위에 얹는 전송 대기 메모.
// source가 없으면(검색 결과) "더 보기"가 없습니다.
export function MemoList({
  first,
  source,
  pick = false,
  todo = false,
  row = false,
  waiting = [],
  fresh,
  empty,
}: {
  first: MemoPage;
  source?: MemoSource;
  pick?: boolean;
  todo?: boolean;
  row?: boolean;
  waiting?: MemoListItem[];
  fresh?: Set<string>; // 방금 저장한 메모 id. 서버 행으로 바뀐 뒤에도 나타나는 전환을 이어 갑니다.
  empty: string;
}) {
  const [extra, setExtra] = useState<MemoListItem[]>([]);
  const [next, setNext] = useState(first.next);
  const [open, setOpen] = useState<MemoListItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  // 목록에서 빠진 메모(다른 분류철로 옮김, 보관). 더 불러온 쪽은 서버 갱신이 닿지 않으므로 여기서 뺍니다.
  const [gone, setGone] = useState<Set<string>>(new Set());
  // 체크를 누른 뒤 서버 결과가 오기 전까지 보여 줄 값(낙관적 표시). 실패하면 되돌리고 그 메모 아래에 이유를 적습니다.
  const [checked, setChecked] = useState<Map<string, boolean>>(new Map());
  const [checkError, setCheckError] = useState<{ id: string; text: string } | null>(null);

  const shown = new Set(first.items.map((m) => m.id));
  const items = [...first.items, ...extra.filter((m) => !shown.has(m.id))].filter((m) => !gone.has(m.id));

  async function more() {
    if (!source || !next || loading) return;
    setLoading(true);
    setError("");
    try {
      const result = await moreMemos(source, next);
      if (!result.ok) return setError("더 불러오지 못했어요. 다시 눌러 주세요.");
      setExtra((list) => [...list, ...result.data.items]);
      setNext(result.data.next);
    } catch {
      setError("더 불러오지 못했어요. 다시 눌러 주세요.");
    } finally {
      setLoading(false);
    }
  }

  async function toggle(memo: MemoListItem) {
    const done = !(checked.get(memo.id) ?? memo.completed_at !== null);
    const mark = (value: boolean | undefined) =>
      setChecked((map) => {
        const copy = new Map(map);
        if (value === undefined) copy.delete(memo.id);
        else copy.set(memo.id, value);
        return copy;
      });
    mark(done);
    setCheckError(null);
    try {
      const result = await setCompleted(memo.id, done);
      if (result.ok) {
        // 더 불러온 쪽은 서버 갱신이 닿지 않으므로 여기서 값을 맞춥니다.
        const at = done ? new Date().toISOString() : null;
        setExtra((list) => list.map((m) => (m.id === memo.id ? { ...m, completed_at: at } : m)));
        return;
      }
      mark(!done);
      setCheckError({ id: memo.id, text: result.error });
    } catch {
      mark(!done);
      setCheckError({ id: memo.id, text: "처리하지 못했어요. 연결을 확인하고 다시 해 주세요." });
    }
  }

  // 서버에서 받은 첫 목록(first)의 메모는 서버 갱신이 맞게 바꿔 줍니다("전체"에서는 분류철 이름만 바뀌고,
  // 그 분류철 목록에서는 빠짐). 여기서 빼면 "전체"에서도 사라져 보였습니다(2026-12-20 사용자 지적).
  function leave(id: string, left: boolean) {
    if (shown.has(id)) return;
    setGone((set) => {
      const copy = new Set(set);
      if (left) copy.add(id);
      else copy.delete(id);
      return copy;
    });
  }

  return (
    <div className={`flex flex-col ${row ? "" : "gap-2"}`}>
      {items.length === 0 && waiting.length === 0 && !next && (
        <p className={`text-sm text-muted-foreground ${row ? "px-4 py-3" : ""}`}>{empty}</p>
      )}
      {row ? (
        // 전송 대기 행과 저장된 행을 한 배열로 그려, 서버 목록이 오면 같은 행(같은 key)이 그 자리에서 바뀌게 합니다.
        <ul>
          {[...waiting.map((memo) => ({ memo, sent: false })), ...items.map((memo) => ({ memo, sent: true }))].map(
            ({ memo, sent }) =>
              sent ? (
                <MemoRow key={memo.id} memo={memo} fresh={fresh?.has(memo.id)} onOpen={() => setOpen(memo)} />
              ) : (
                <MemoRow key={memo.id} memo={memo} waiting fresh />
              ),
          )}
        </ul>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((memo) => {
            const done = checked.get(memo.id) ?? memo.completed_at !== null;
            const errorId = `check-error-${memo.id}`;
            return (
              <MemoItem
                key={memo.id}
                memo={memo}
                onOpen={() => setOpen(memo)}
                check={
                  todo && (
                    <CheckBox
                      checked={done}
                      label={`완료: ${memo.body.slice(0, 40)}`}
                      describedBy={checkError?.id === memo.id ? errorId : undefined}
                      onClick={() => void toggle(memo)}
                    />
                  )
                }
              >
                {checkError?.id === memo.id && (
                  <p id={errorId} className="pr-3 pb-3 pl-12 text-sm text-danger">
                    {checkError.text}
                  </p>
                )}
              </MemoItem>
            );
          })}
        </ul>
      )}
      {next && (
        <Button className={`self-center ${row ? "my-3" : ""}`} onClick={() => void more()}>
          {loading ? "불러오는 중…" : "더 보기"}
        </Button>
      )}
      {error && (
        <p id="list-error" role="alert" className={`text-sm text-danger ${row ? "px-4" : ""}`}>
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
