"use client";

import { useRef, useState, type FocusEvent } from "react";
import { Button } from "@/components/ui/button";
import { createFolder } from "@/lib/actions/folders";
import type { Space } from "@/lib/space";

export type NewFolder = { id: string; name: string };

const OFFLINE = "연결이 끊겨서 만들지 못했어요. 연결되면 다시 해 주세요.";

// 분류철 바로 만들기(pages/capture.md). 분류철이 필요한 그 자리에서 이름만 적으면 만들어집니다(토스 원칙 Context Based·Easy to Answer).
// 평소에는 "+ 새 분류철" 버튼이고, 누르면 그 자리가 이름 입력칸이 됩니다. 할일 분류철인지는 묻지 않습니다(관리 화면에서만 만듦).
// place: 오류 문구 id 등에 쓰는 자리 이름(capture·pane·picker).
// layout: row는 입력칸 옆에 버튼(세그먼트 줄), stack은 입력칸 아래 버튼 줄(좁은 왼쪽 칸, 선택창).
export function NewFolderInline({
  space,
  place,
  layout,
  className,
  openClassName = "",
  onCreated,
}: {
  space: Space;
  place: "capture" | "pane" | "picker";
  layout: "row" | "stack";
  className: string;
  openClassName?: string;
  onCreated: (folder: NewFolder) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false); // 같은 Enter가 두 번 와도 한 번만 만듭니다
  const enterWhileComposing = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const errorId = `new-folder-error-${place}`;

  function close(returnFocus: boolean) {
    setOpen(false);
    setName("");
    setError("");
    // 닫은 뒤 원래 버튼이 다시 그려지면 초점을 돌려줍니다.
    if (returnFocus) setTimeout(() => trigger.current?.focus(), 0);
  }

  async function submit() {
    if (busyRef.current) return;
    const value = input.current?.value.trim() ?? "";
    if (value === "") return close(true); // 빈 이름이면 묻지 않고 닫습니다
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await createFolder(space, value, false);
      if (!result.ok) {
        setError(result.error);
        input.current?.focus();
        return;
      }
      setOpen(false);
      setName("");
      onCreated(result.folder);
    } catch {
      setError(OFFLINE);
      input.current?.focus();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  // 입력칸 밖을 눌렀을 때 비어 있으면 닫습니다(적은 글자가 있으면 그대로 둠).
  function onBlur(event: FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    if (!busyRef.current && (input.current?.value.trim() ?? "") === "") close(false);
  }

  if (!open) {
    return (
      <button ref={trigger} type="button" onClick={() => setOpen(true)} className={className}>
        + 새 분류철
      </button>
    );
  }

  return (
    <div onBlur={onBlur} className={openClassName}>
      <div className={layout === "row" ? "flex items-center gap-1" : "flex flex-col gap-1.5"}>
        <input
          ref={input}
          autoFocus
          value={name}
          readOnly={busy}
          placeholder="분류철 이름"
          aria-label="새 분류철 이름"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          enterKeyHint="done"
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError("");
          }}
          // 쓰기 칸과 같은 이유로, 한글 조합 중 Enter는 조합이 끝난(글자가 확정된) 뒤에 만듭니다.
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              return close(true);
            }
            if (event.key !== "Enter") return;
            event.preventDefault();
            if (event.nativeEvent.isComposing) enterWhileComposing.current = true;
            else void submit();
          }}
          onCompositionEnd={() => {
            if (!enterWhileComposing.current) return;
            enterWhileComposing.current = false;
            setTimeout(() => void submit(), 0);
          }}
          className="h-11 min-w-0 flex-1 rounded-box border border-border-strong bg-background px-2 text-base placeholder:text-muted-foreground md:h-9"
        />
        <div className="flex gap-1">
          <Button type="button" onClick={() => void submit()} className="font-medium text-accent">
            {busy ? "만드는 중…" : "만들기"}
          </Button>
          <Button type="button" onClick={() => close(true)}>
            닫기
          </Button>
        </div>
      </div>
      {error && (
        <p id={errorId} aria-live="polite" className="mt-1 text-[13px] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
