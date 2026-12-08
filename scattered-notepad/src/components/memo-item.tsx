import type { ReactNode } from "react";
import { formatDay } from "@/lib/format";
import type { MemoListItem } from "@/lib/queries";

// 메모 카드(MASTER 4절): 본문 위, 메타(날짜 · 분류철 · 보관)는 보조 글자 14px로 아래.
// waiting: 아직 서버에 닿지 않은 메모(전송 대기). 분류철 대신 "전송 대기"를 보여 줍니다.
// onOpen이 있으면 카드를 눌러 메모 수정 카드를 엽니다. children은 카드 아래에 붙는 버튼 줄(보관함).
export function MemoItem({
  memo,
  waiting = false,
  onOpen,
  children,
}: {
  memo: MemoListItem;
  waiting?: boolean;
  onOpen?: () => void;
  children?: ReactNode;
}) {
  const content = (
    <>
      <p className="leading-[1.7] whitespace-pre-wrap [overflow-wrap:anywhere]">{memo.body}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        {formatDay(memo.written_at ?? memo.created_at)} · {waiting ? "전송 대기" : (memo.folder?.name ?? "미분류")}
        {memo.archived_at && " · 보관"}
      </p>
    </>
  );
  return (
    <li className="rounded-[var(--radius-card)] border border-border bg-surface">
      {onOpen ? (
        <button type="button" onClick={onOpen} className="block w-full cursor-pointer rounded-[var(--radius-card)] p-3 text-left">
          {content}
        </button>
      ) : (
        <div className="p-3">{content}</div>
      )}
      {children}
    </li>
  );
}
