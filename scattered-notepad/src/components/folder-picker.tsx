"use client";

import { Check, Folder, Inbox, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NewFolderInline, type NewFolder } from "@/components/new-folder-inline";
import { moveMemo, pickerFolders } from "@/lib/actions/memos";
import type { FolderListItem } from "@/lib/queries";
import { SPACE_LABEL, toSpace } from "@/lib/space";

const FAILED = "옮기지 못했어요. 다시 해 주세요.";
const CREATED_NOT_MOVED = "분류철은 만들었는데 옮기지 못했어요. 다시 눌러 주세요.";

// 분류철 선택창(design-system/pages/folder-picker.md). 행을 누르면 바로 옮기고 닫습니다.
export function FolderPicker({
  memo,
  onClose,
  onMoved,
}: {
  memo: { id: string; space: string; folder_id: string | null };
  onClose: () => void;
  onMoved?: (folder: { id: string; name: string } | null) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [folders, setFolders] = useState<FolderListItem[] | null>(null);
  const [error, setError] = useState("");
  const [moving, setMoving] = useState<string | null | undefined>(undefined); // undefined: 옮기는 중 아님

  useEffect(() => {
    ref.current!.showModal();
    pickerFolders(memo.space)
      .then((result) => (result.ok ? setFolders(result.data) : setError("분류철을 불러오지 못했어요.")))
      .catch(() => setError("분류철을 불러오지 못했어요."));
  }, [memo.space]);

  async function pick(folder: { id: string; name: string } | null, failed = FAILED) {
    if (moving !== undefined) return;
    if ((folder?.id ?? null) === memo.folder_id) return ref.current!.close();
    setMoving(folder?.id ?? null);
    setError("");
    try {
      const result = await moveMemo(memo.id, folder?.id ?? null);
      if (!result.ok) return setError(failed);
      onMoved?.(folder);
      ref.current!.close();
    } catch {
      setError(failed);
    } finally {
      setMoving(undefined);
    }
  }

  // 끝 줄에서 새 분류철을 만들면 목록에 넣고 이 메모를 바로 그리로 옮깁니다. 옮기기만 실패하면 창을 열어 둡니다.
  function created(folder: NewFolder) {
    setFolders((list) => [...(list ?? []), { ...folder, is_todo: false, archived_at: null, count: 0 }]);
    void pick(folder, CREATED_NOT_MOVED);
  }

  const rows = [
    { id: null, name: "미분류", is_todo: false },
    ...(folders ?? []).map((f) => ({ id: f.id as string | null, name: f.name, is_todo: f.is_todo })),
  ];

  return (
    <dialog
      ref={ref}
      aria-labelledby="picker-title"
      onClose={onClose}
      onClick={(event) => event.target === ref.current && ref.current.close()}
      className="mx-0 mt-auto mb-0 max-h-[85dvh] w-full max-w-none rounded-t-[var(--radius-dialog)] bg-surface-raised p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-foreground shadow-[var(--shadow-dialog)] backdrop:bg-black/40 md:m-auto md:max-w-md md:rounded-[var(--radius-dialog)] md:pb-4"
    >
      <div aria-hidden="true" className="mx-auto mb-3 h-1 w-9 rounded-full bg-border-strong md:hidden" />
      <div className="flex items-center justify-between gap-2">
        <h2 id="picker-title" className="text-lg font-medium">
          분류철 옮기기
        </h2>
        <button
          type="button"
          aria-label="닫기"
          onClick={() => ref.current!.close()}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface hover:bg-surface-sunken"
        >
          <X aria-hidden="true" size={20} strokeWidth={1.75} />
        </button>
      </div>
      <p className="text-sm text-muted-foreground">{SPACE_LABEL[toSpace(memo.space)]} 탭 분류철</p>
      {error && (
        <p id="picker-error" role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      {folders === null && !error && <p className="mt-3 text-sm text-muted-foreground">불러오는 중…</p>}
      {folders !== null && (
        <ul className="mt-2 divide-y divide-border">
          {rows.map((row) => {
            const current = row.id === memo.folder_id;
            const Icon = row.id === null ? Inbox : Folder;
            return (
              <li key={row.id ?? "unclassified"}>
                <button
                  type="button"
                  aria-current={current ? "true" : undefined}
                  onClick={() => void pick(row.id === null ? null : { id: row.id, name: row.name })}
                  className={`flex min-h-12 w-full cursor-pointer items-center gap-3 text-left hover:bg-surface ${current ? "font-medium" : ""}`}
                >
                  <Icon aria-hidden="true" size={20} strokeWidth={1.75} className="shrink-0 text-muted-foreground" />
                  <span className="flex-1 [overflow-wrap:anywhere]">
                    {row.name}
                    {row.is_todo && <TodoBadge />}
                    {moving === row.id && <span className="ml-2 text-sm text-muted-foreground">옮기는 중…</span>}
                  </span>
                  {current && <Check aria-hidden="true" size={20} className="shrink-0 text-accent" />}
                </button>
              </li>
            );
          })}
          <li>
            <NewFolderInline
              space={toSpace(memo.space)}
              place="picker"
              layout="stack"
              onCreated={created}
              className="flex min-h-12 w-full cursor-pointer items-center gap-3 text-left text-accent hover:bg-surface"
              openClassName="py-2"
            />
          </li>
        </ul>
      )}
    </dialog>
  );
}

// "할일" 배지(MASTER 4절 배지).
export function TodoBadge() {
  return (
    <span className="ml-2 inline-block rounded-full border border-border px-2 text-[13px] font-normal text-muted-foreground">
      할일
    </span>
  );
}
