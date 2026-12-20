"use client";

import { useRef, useState } from "react";

// 분류철 이름 한 칸 + 버튼(새 분류철, 이름 바꾸기). Enter나 버튼으로 보내고, Esc는 이 칸만 닫습니다.
// onSubmit은 실패하면 보여 줄 이유를, 성공하면 ""를 돌려줍니다.
export function NameForm({
  label,
  action,
  initial = "",
  onSubmit,
  onClose,
}: {
  label: string;
  action: string;
  initial?: string;
  onSubmit: (name: string) => Promise<string>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState("");
  const busy = useRef(false); // 같은 Enter가 두 번 와도 한 번만 보냅니다
  const enterWhileComposing = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  async function submit() {
    if (busy.current) return;
    const value = input.current?.value.trim() ?? "";
    if (value === "" || value === initial) return onClose();
    busy.current = true;
    try {
      setError(await onSubmit(value));
    } catch {
      setError("연결이 끊겼어요. 연결되면 다시 해 주세요.");
    } finally {
      busy.current = false;
    }
  }

  return (
    <div className="py-1">
      <div className={`flex items-center gap-2 rounded-full p-1 pl-4 ${error ? "bg-danger-surface" : "bg-fill"}`}>
        <input
          ref={input}
          autoFocus
          value={name}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          enterKeyHint="done"
          onChange={(event) => {
            setName(event.target.value);
            setError("");
          }}
          // 쓰기 칸과 같은 이유로, 한글 조합 중 Enter는 조합이 끝난 뒤에 보냅니다.
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault(); // 아래 창까지 닫히지 않게
              return onClose();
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
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
        <button
          type="button"
          onClick={() => void submit()}
          className="h-11 shrink-0 cursor-pointer rounded-full bg-accent px-4 font-semibold text-on-accent"
        >
          {action}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
