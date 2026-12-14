"use client";

import { useRef, useState } from "react";
import { CaptureFolderChips, useCaptureFolder, type CaptureFolders } from "@/components/capture-folder";
import { PendingCount, flushPending } from "@/components/pending-sync";
import { Button } from "@/components/ui/button";
import { enqueue } from "@/lib/pending-queue";
import type { Space } from "@/lib/space";

// 저장하면 전송 대기 목록에 먼저 쓰고, 쓰기에 성공하면 서버 응답을 기다리지 않고 입력창을 비웁니다.
export function CaptureForm({ space, folders }: { space: Space; folders: CaptureFolders | null }) {
  const [error, setError] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const saving = useRef(false);
  const folder = useCaptureFolder(space);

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
      await enqueue({ space, body: box.value, folderId: folder?.id });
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

  const enterWhileComposing = useRef(false);

  // Enter 저장. 빈 입력창에서는 오류를 띄우지 않고 무시합니다(버튼으로 저장할 때만 이유를 보여 줌).
  function saveByKey() {
    if (ref.current!.value.trim() === "") return;
    void save();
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
      <CaptureFolderChips space={space} folder={folder} folders={folders} />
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
        // 카카오톡 PC처럼 Enter는 저장, Shift+Enter는 줄바꿈. 휴대폰(손가락 입력)에서는 Enter가 줄바꿈이고 버튼으로 저장합니다.
        // 한글은 마지막 글자가 조합 중일 때 Enter를 누르게 되므로, 그때는 조합이 끝난(글자가 확정된) 뒤에 저장합니다.
        // 브라우저에 따라 조합을 끝낸 Enter가 한 번 더 오는데, 그때는 입력창이 이미 비어 있으므로 조용히 무시합니다.
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey) return;
          if (!window.matchMedia("(pointer: fine)").matches) return;
          event.preventDefault();
          if (event.nativeEvent.isComposing) enterWhileComposing.current = true;
          else saveByKey();
        }}
        onCompositionEnd={() => {
          if (!enterWhileComposing.current) return;
          enterWhileComposing.current = false;
          setTimeout(saveByKey, 0); // 확정된 글자가 입력창 값에 들어간 뒤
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
