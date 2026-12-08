"use client";

import { Archive, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { setArchived, updateMemoBody } from "@/lib/actions/memos";
import { formatDay } from "@/lib/format";
import type { MemoListItem } from "@/lib/queries";
import { SPACE_LABEL, type Space } from "@/lib/space";

const OFFLINE = "연결되지 않아 저장하지 못했습니다. 연결되면 다시 저장하세요.";

// 메모 수정 카드(design-system/pages/edit.md). 본문 수정과 보관. 분류철 칩은 분류철 화면을 만들 때 붙입니다.
// 수정은 전송 대기 목록에 넣지 않고 온라인일 때만 합니다.
export function MemoEditDialog({ memo, space, onClose }: { memo: MemoListItem; space: Space; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [body, setBody] = useState(memo.body);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "archive">("");

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // 모바일 키보드가 올라오면 카드를 키보드 위로 올립니다(visualViewport 기준).
    const vv = window.visualViewport;
    const lift = () => {
      if (!vv) return;
      dialog.style.marginBottom = `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 8}px`;
    };
    vv?.addEventListener("resize", lift);
    return () => vv?.removeEventListener("resize", lift);
  }, []);

  async function act(kind: "save" | "archive", call: () => Promise<{ ok: boolean; error?: string }>) {
    if (busy) return;
    if (!navigator.onLine) return setError(OFFLINE);
    setBusy(kind);
    try {
      const result = await call();
      if (result.ok) return ref.current!.close();
      setError(result.error ?? OFFLINE);
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy("");
    }
  }

  function save() {
    if (body === memo.body) return ref.current!.close();
    if (body.trim() === "") return setError("본문이 비어 있어 저장할 수 없습니다.");
    void act("save", () => updateMemoBody(memo.id, body));
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="edit-meta"
      onClose={onClose}
      onClick={(event) => event.target === ref.current && ref.current.close()}
      className="mx-2 mt-auto mb-2 max-h-[85dvh] w-[calc(100%-1rem)] max-w-none rounded-[var(--radius-dialog)] bg-surface-raised p-4 text-foreground shadow-[var(--shadow-dialog)] backdrop:bg-black/40 md:m-auto md:w-full md:max-w-xl"
    >
      <div className="flex max-h-[calc(85dvh-2rem)] flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <p id="edit-meta" className="text-sm text-muted-foreground">
            {SPACE_LABEL[space]} · {formatDay(memo.written_at ?? memo.created_at)} 작성
          </p>
          <button
            type="button"
            aria-label="닫기"
            onClick={() => ref.current!.close()}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface"
          >
            <X aria-hidden="true" size={20} strokeWidth={1.75} />
          </button>
        </div>
        <label htmlFor="edit-body" className="sr-only">
          메모 본문
        </label>
        <textarea
          id="edit-body"
          value={body}
          onChange={(event) => {
            setBody(event.target.value);
            if (error) setError("");
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "edit-error" : undefined}
          className="min-h-[calc(4lh)] flex-1 resize-none overflow-y-auto bg-transparent text-base leading-[1.7] [field-sizing:content]"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void act("archive", () => setArchived(memo.id, true))}
            className="relative inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-3 text-sm before:absolute before:-inset-y-1.5 before:inset-x-0"
          >
            <Archive aria-hidden="true" size={16} strokeWidth={1.75} />
            {busy === "archive" ? "보관 중…" : "보관"}
          </button>
        </div>
        {error && (
          <p id="edit-error" role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end">
          <Button variant="primary" type="button" onClick={save}>
            {busy === "save" ? "저장 중…" : "저장"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
