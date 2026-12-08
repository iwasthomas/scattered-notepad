import { formatDay } from "@/lib/format";
import type { MemoListItem } from "@/lib/queries";

// 메모 카드(MASTER 4절): 본문 위, 메타(날짜 · 분류철 · 보관)는 보조 글자 14px로 아래.
// waiting: 아직 서버에 닿지 않은 메모(전송 대기). 분류철 대신 "전송 대기"를 보여 줍니다.
export function MemoItem({ memo, waiting = false }: { memo: MemoListItem; waiting?: boolean }) {
  return (
    <li className="rounded-[var(--radius-card)] border border-border bg-surface p-3">
      <p className="leading-[1.7] whitespace-pre-wrap [overflow-wrap:anywhere]">{memo.body}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        {formatDay(memo.written_at ?? memo.created_at)} · {waiting ? "전송 대기" : (memo.folder?.name ?? "미분류")}
        {memo.archived_at && " · 보관"}
      </p>
    </li>
  );
}
