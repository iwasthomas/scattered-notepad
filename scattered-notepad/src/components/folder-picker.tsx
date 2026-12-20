"use client";

import { Check, Folder, Inbox, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FolderActions } from "@/components/folder-actions";
import { NameForm } from "@/components/name-form";
import { createFolder } from "@/lib/actions/folders";
import { moveMemo, pickerFolders } from "@/lib/actions/memos";
import type { FolderListItem } from "@/lib/queries";
import { SPACE_LABEL, toSpace } from "@/lib/space";

const FAILED = "옮기지 못했어요. 다시 해 주세요.";
const CREATED_NOT_MOVED = "분류철은 만들었는데 옮기지 못했어요. 다시 눌러 주세요.";

export type Picked = { id: string; name: string } | null;

// 분류철 아래 창(design-system/pages/folder-picker.md). 행을 누르면 바로 적용하고 닫습니다.
// 맨 위 "+ 새 분류철"은 같은 창에서 입력칸으로 바뀌고, 행의 "⋯"에서 이름 바꾸기·삭제를 합니다.
// onPick은 실패하면 보여 줄 이유를, 성공하면 ""를 돌려줍니다(성공하면 창이 닫힘).
export function FolderSheet({
  space,
  title,
  currentId,
  onPick,
  onClose,
  onRenamed,
  onDeleted,
}: {
  space: string;
  title: string;
  currentId: string | null;
  onPick: (folder: Picked, created: boolean) => Promise<string>;
  onClose: () => void;
  onRenamed?: (folder: { id: string; name: string }) => void;
  onDeleted?: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [folders, setFolders] = useState<FolderListItem[] | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [picking, setPicking] = useState<string | null | undefined>(undefined); // undefined: 처리 중 아님

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    // 휴대폰 키보드가 올라오면 창을 키보드 위로 올리고 보이는 높이에 맞춥니다(PC는 가운데 카드 그대로).
    const vv = window.visualViewport;
    const fit = () => {
      if (!vv || !window.matchMedia("(max-width: 47.99rem)").matches) return;
      dialog.style.marginBottom = `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`;
      dialog.style.maxHeight = `${Math.round(vv.height * 0.92)}px`;
    };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
    };
  }, []);

  useEffect(() => {
    pickerFolders(space)
      .then((result) => (result.ok ? setFolders(result.data) : setError("분류철을 불러오지 못했어요.")))
      .catch(() => setError("분류철을 불러오지 못했어요."));
  }, [space]);

  async function pick(folder: Picked, created = false) {
    if (picking !== undefined) return;
    setPicking(folder?.id ?? null);
    setError("");
    const failed = await onPick(folder, created).catch(() => (created ? CREATED_NOT_MOVED : FAILED));
    setPicking(undefined);
    if (failed) setError(failed);
    else ref.current?.close();
  }

  async function add(name: string) {
    const result = await createFolder(toSpace(space), name, false);
    if (!result.ok) return result.error;
    setFolders((list) => [...(list ?? []), { ...result.folder, is_todo: false, archived_at: null, count: 0 }]);
    setAdding(false);
    void pick(result.folder, true);
    return "";
  }

  const rows = [
    { id: null as string | null, name: "미분류", is_todo: false },
    ...(folders ?? []).map((f) => ({ id: f.id as string | null, name: f.name, is_todo: f.is_todo })),
  ];

  return (
    <dialog
      ref={ref}
      aria-labelledby="picker-title"
      onClose={onClose}
      onClick={(event) => event.target === ref.current && ref.current.close()}
      className="mx-0 mt-auto mb-0 max-h-[85dvh] w-full max-w-none flex-col rounded-t-sheet bg-surface-raised p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-foreground shadow-[var(--shadow-dialog)] backdrop:bg-black/40 open:flex md:m-auto md:max-w-md md:rounded-[var(--radius-dialog)] md:pb-4"
    >
      <div aria-hidden="true" className="mx-auto mb-3 h-1 w-9 shrink-0 rounded-full bg-border-strong md:hidden" />
      <div className="flex items-center justify-between gap-2">
        <h2 id="picker-title" className="text-lg font-medium">
          {title}
        </h2>
        <button
          type="button"
          aria-label="닫기"
          onClick={() => ref.current!.close()}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-surface hover:bg-surface-sunken"
        >
          <X aria-hidden="true" size={24} strokeWidth={1.75} />
        </button>
      </div>
      <p className="text-sm text-muted-foreground">{SPACE_LABEL[toSpace(space)]} 탭 분류철</p>
      {error && (
        <p id="picker-error" role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      {folders === null && !error && <p className="mt-3 text-sm text-muted-foreground">불러오는 중…</p>}
      {folders !== null && (
        <>
          {adding ? (
            <NameForm label="새 분류철 이름" action="만들기" onSubmit={add} onClose={() => setAdding(false)} />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="mt-1 flex min-h-12 w-full shrink-0 cursor-pointer items-center gap-3 border-b border-border text-left font-medium text-accent hover:bg-surface"
            >
              <Plus aria-hidden="true" size={24} strokeWidth={1.75} />새 분류철
            </button>
          )}
          <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
            {rows.map((row) => {
              const current = row.id === currentId;
              const Icon = row.id === null ? Inbox : Folder;
              const button = (
                <button
                  type="button"
                  aria-current={current ? "true" : undefined}
                  onClick={() => void pick(row.id === null ? null : { id: row.id, name: row.name })}
                  className={`flex min-h-12 w-full cursor-pointer items-center gap-3 text-left hover:bg-surface ${current ? "font-medium" : ""}`}
                >
                  <Icon aria-hidden="true" size={24} strokeWidth={1.75} className="shrink-0 text-muted-foreground" />
                  <span className="flex-1 [overflow-wrap:anywhere]">
                    {row.name}
                    {row.is_todo && <TodoBadge />}
                    {picking === row.id && <span className="ml-2 text-sm text-muted-foreground">옮기는 중…</span>}
                  </span>
                  {current && <Check aria-hidden="true" size={24} className="shrink-0 text-accent" />}
                </button>
              );
              return (
                <li key={row.id ?? "unclassified"}>
                  {row.id === null ? (
                    <div className="pr-12">{button}</div>
                  ) : (
                    <FolderActions
                      folder={{ id: row.id, name: row.name, is_todo: row.is_todo }}
                      onRenamed={(name) => {
                        setFolders((list) => list!.map((f) => (f.id === row.id ? { ...f, name } : f)));
                        onRenamed?.({ id: row.id!, name });
                      }}
                      onDeleted={() => {
                        setFolders((list) => list!.filter((f) => f.id !== row.id));
                        onDeleted?.(row.id!);
                      }}
                    >
                      {button}
                    </FolderActions>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </dialog>
  );
}

// 메모를 옮기는 창.
export function FolderPicker({
  memo,
  onClose,
  onMoved,
}: {
  memo: { id: string; space: string; folder_id: string | null };
  onClose: () => void;
  onMoved?: (folder: Picked) => void;
}) {
  return (
    <FolderSheet
      space={memo.space}
      title="분류철 옮기기"
      currentId={memo.folder_id}
      onClose={onClose}
      onDeleted={(id) => id === memo.folder_id && onMoved?.(null)}
      onPick={async (folder, created) => {
        if ((folder?.id ?? null) === memo.folder_id) return "";
        const result = await moveMemo(memo.id, folder?.id ?? null);
        if (!result.ok) return created ? CREATED_NOT_MOVED : FAILED;
        onMoved?.(folder);
        return "";
      }}
    />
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
