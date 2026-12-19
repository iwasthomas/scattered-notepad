"use client";

import { Archive, ChevronDown, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FolderPicker } from "@/components/folder-picker";
import { Button } from "@/components/ui/button";
import { setArchived, updateMemoBody } from "@/lib/actions/memos";
import { formatDay } from "@/lib/format";
import type { MemoListItem } from "@/lib/queries";
import { SPACE_LABEL, toSpace } from "@/lib/space";

const OFFLINE = "연결이 끊겨서 저장하지 못했어요. 연결되면 다시 저장해 주세요.";

// 메모 수정 카드(design-system/pages/edit.md). 본문 수정, 분류철 옮기기, 보관.
// onLeave: 보관하거나 다른 분류철로 옮겨 지금 목록에서 빠질 때(분류철 안 목록). 원래 분류철로 되돌리면 false로 부릅니다.
// onSaved: 본문을 저장했을 때.
// 수정은 전송 대기 목록에 넣지 않고 온라인일 때만 합니다.
export function MemoEditDialog({
  memo,
  onClose,
  onLeave,
  onSaved,
}: {
  memo: MemoListItem;
  onClose: () => void;
  onLeave?: (left: boolean) => void;
  onSaved?: (body: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [body, setBody] = useState(memo.body);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "archive">("");
  const [folder, setFolder] = useState({ id: memo.folder_id, name: memo.folder?.name ?? "미분류" });
  const [picking, setPicking] = useState(false);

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
      if (result.ok) {
        if (kind === "archive") onLeave?.(true);
        if (kind === "save") onSaved?.(body);
        return ref.current!.close();
      }
      setError(result.error ?? OFFLINE);
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy("");
    }
  }

  function save() {
    if (body === memo.body) return ref.current!.close();
    if (body.trim() === "") return setError("본문을 적으면 저장할 수 있어요.");
    void act("save", () => updateMemoBody(memo.id, body));
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="edit-meta"
      // 안에 띄운 분류철 선택창이 닫힐 때의 close가 여기까지 올라오므로, 이 카드가 닫힐 때만 처리합니다.
      onClose={(event) => event.target === ref.current && onClose()}
      onClick={(event) => event.target === ref.current && ref.current.close()}
      className="mx-2 mt-auto mb-2 max-h-[85dvh] w-[calc(100%-1rem)] max-w-none rounded-[var(--radius-dialog)] bg-surface-raised p-4 text-foreground shadow-[var(--shadow-dialog)] backdrop:bg-black/40 md:m-auto md:w-full md:max-w-xl"
    >
      <div className="flex max-h-[calc(85dvh-2rem)] flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <p id="edit-meta" className="text-sm text-muted-foreground">
            {SPACE_LABEL[toSpace(memo.space)]} · {formatDay(memo.written_at ?? memo.created_at)} 작성
          </p>
          <button
            type="button"
            aria-label="닫기"
            onClick={() => ref.current!.close()}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface hover:bg-surface-sunken"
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
            aria-label={`분류철: ${folder.name}`}
            onClick={() => setPicking(true)}
            className="relative inline-flex h-8 max-w-[60%] cursor-pointer items-center gap-1 rounded-full border border-border bg-surface hover:border-border-strong px-3 text-sm before:absolute before:-inset-y-1.5 before:inset-x-0"
          >
            <span className="truncate">{folder.name}</span>
            <ChevronDown aria-hidden="true" size={16} strokeWidth={1.75} className="shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => void act("archive", () => setArchived(memo.id, true))}
            className="relative inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-border bg-surface hover:border-border-strong px-3 text-sm before:absolute before:-inset-y-1.5 before:inset-x-0"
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
      {picking && (
        <FolderPicker
          memo={{ id: memo.id, space: memo.space, folder_id: folder.id }}
          onClose={() => setPicking(false)}
          // 분류철을 고르면 바로 옮기고 카드도 닫습니다(저장을 따로 누르지 않음). 본문을 고쳐 뒀으면 함께 저장합니다.
          onMoved={(moved) => {
            setFolder({ id: moved?.id ?? null, name: moved?.name ?? "미분류" });
            onLeave?.((moved?.id ?? null) !== memo.folder_id);
            save();
          }}
        />
      )}
    </dialog>
  );
}
