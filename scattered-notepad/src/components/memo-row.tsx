import { formatListTime } from "@/lib/format";
import type { MemoListItem } from "@/lib/queries";

// 입력 화면 목록 칸의 메모 행(MASTER 4절): 첫 줄 15px 본문 한 줄(넘치면 말줄임), 둘째 줄 13px `분류철 · 시각`.
// 행 사이 1px 선, 마우스를 올리면 옅은 면. waiting: 아직 서버에 닿지 않은 메모라 분류철 자리에 "전송 대기".
// fresh: 방금 저장한 메모. 옅은 파랑 바탕에서 제 바탕으로 150ms 동안 바뀌며 나타납니다(MASTER 5절: 바탕색만, 150ms, ease-out).
// 전송 대기 행이 서버 행으로 바뀌어도 fresh가 그대로라 전환이 끊기지 않습니다.
export function MemoRow({
  memo,
  waiting = false,
  fresh = false,
  onOpen,
}: {
  memo: Omit<MemoListItem, "completed_at">;
  waiting?: boolean;
  fresh?: boolean;
  onOpen?: () => void;
}) {
  const folder = waiting ? "전송 대기" : (memo.folder?.name ?? "미분류");
  const content = (
    <>
      <span className="block truncate text-[15px] max-md:text-[17px] max-md:font-medium">{memo.body.split("\n", 1)[0]}</span>
      <span className="block truncate text-[13px] text-muted-foreground tabular-nums">
        {folder} · {formatListTime(memo.written_at ?? memo.created_at)}
      </span>
    </>
  );
  return (
    <li
      className={`border-b border-border max-md:mb-2 max-md:overflow-hidden max-md:rounded-2xl max-md:border-0 max-md:bg-background ${
        fresh ? "animate-row-in" : ""
      }`}
    >
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="block w-full cursor-pointer px-4 py-3 text-left max-md:px-5 max-md:py-4 max-md:active:bg-surface-sunken transition-colors duration-150 ease-out hover:bg-surface-sunken"
        >
          {content}
        </button>
      ) : (
        <div className="px-4 py-3 max-md:px-5 max-md:py-4">{content}</div>
      )}
    </li>
  );
}
