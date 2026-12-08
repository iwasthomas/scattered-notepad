"use client";

import { useRef, useState } from "react";
import { PendingCount, flushPending } from "@/components/pending-sync";
import { Button } from "@/components/ui/button";
import { enqueue } from "@/lib/pending-queue";
import type { Space } from "@/lib/space";

// 저장하면 전송 대기 목록에 먼저 쓰고, 쓰기에 성공하면 서버 응답을 기다리지 않고 입력창을 비웁니다.
export function CaptureForm({ space }: { space: Space }) {
  const [error, setError] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const saving = useRef(false);

  async function save() {
    const box = ref.current!;
    if (saving.current) return; // 저장 중에 다시 누르면 같은 메모가 두 번 들어감
    if (box.value.trim() === "") {
      setError("메모를 적은 뒤 저장하세요.");
      return;
    }
    // 기기 저장소에 쓰는 동안 입력을 막습니다. 막지 않으면 그사이 새로 적은 내용을 아래에서 비워 버립니다.
    saving.current = true;
    box.readOnly = true;
    try {
      await enqueue({ space, body: box.value });
      box.value = "";
      box.style.height = "";
      setError("");
      void flushPending();
    } catch {
      setError("이 기기에 임시 저장하지 못했습니다. 입력한 내용은 그대로 있습니다.");
    } finally {
      box.readOnly = false;
      saving.current = false;
    }
  }

  // 내용에 맞춰 커지되 화면의 40%까지만(design-system/pages/capture.md).
  function grow(box: HTMLTextAreaElement) {
    box.style.height = "";
    box.style.height = `${Math.min(box.scrollHeight + 2, window.innerHeight * 0.4)}px`;
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <label htmlFor="memo" className="sr-only">
        메모
      </label>
      <textarea
        id="memo"
        ref={ref}
        rows={4}
        placeholder="메모를 적으세요"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "memo-error" : undefined}
        // 카카오톡 PC처럼 Enter는 저장, Shift+Enter는 줄바꿈. 한글 조합 중의 Enter는 글자 확정이므로 건드리지 않습니다.
        // 휴대폰(손가락 입력)에서는 Enter가 줄바꿈이고 저장 버튼으로 저장합니다.
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
          if (!window.matchMedia("(pointer: fine)").matches) return;
          event.preventDefault();
          void save();
        }}
        onInput={(event) => {
          grow(event.currentTarget);
          if (error) setError("");
        }}
        className="min-h-[calc(4lh+1.5rem)] w-full resize-none rounded-[var(--radius-card)] border border-border-strong bg-surface p-3 text-base leading-[1.7] whitespace-pre-wrap placeholder:text-subtle"
      />
      {error && (
        <p id="memo-error" role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-4">
        <PendingCount />
        <Button variant="primary" type="submit">
          저장
        </Button>
      </div>
    </form>
  );
}
