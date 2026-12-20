"use client";

import { Ellipsis } from "lucide-react";
import { useState, type ReactNode } from "react";
import { NameForm } from "@/components/name-form";
import { Button } from "@/components/ui/button";
import { deleteFolderMovingMemos, folderMemoCount, renameFolder } from "@/lib/actions/folders";

// 분류철 행 + "⋯"(이름 바꾸기·삭제). 다른 화면으로 가지 않고 그 행에서 바로 처리합니다(2026-12-20 사용자 선택 시안 A).
// 삭제하면 안의 메모는 미분류로 옮깁니다(2026-12-20 사용자 결정). 할일 분류철은 삭제하지 않습니다.
export function FolderActions({
  folder,
  children,
  onRenamed,
  onDeleted,
}: {
  folder: { id: string; name: string; is_todo: boolean };
  children: ReactNode;
  onRenamed?: (name: string) => void;
  onDeleted?: () => void;
}) {
  const [mode, setMode] = useState<"" | "menu" | "rename" | "delete">("");
  const [count, setCount] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => setMode("");

  async function rename(name: string) {
    const result = await renameFolder(folder.id, name);
    if (!result.ok) return result.error;
    close();
    onRenamed?.(name);
    return "";
  }

  function askDelete() {
    setMode("delete");
    setError("");
    setCount(null);
    folderMemoCount(folder.id)
      .then((result) => (result.ok ? setCount(result.data) : setError("메모 개수를 읽지 못했어요.")))
      .catch(() => setError("메모 개수를 읽지 못했어요."));
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await deleteFolderMovingMemos(folder.id);
      if (!result.ok) return setError(result.error);
      close();
      onDeleted?.();
    } catch {
      setError("삭제하지 못했어요. 연결을 확인하고 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  if (mode === "rename")
    return <NameForm label="분류철 이름" action="바꾸기" initial={folder.name} onSubmit={rename} onClose={close} />;

  // PC 오른쪽 클릭, 휴대폰(Android) 길게 누르기로도 같은 메뉴를 엽니다.
  return (
    <div
      className="relative select-none"
      onContextMenu={(event) => {
        event.preventDefault();
        setMode("menu");
      }}
    >
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1">{children}</div>
        <button
          type="button"
          aria-label={`${folder.name} 관리`}
          aria-expanded={mode === "menu"}
          onClick={() => setMode(mode === "menu" ? "" : "menu")}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-surface-sunken"
        >
          <Ellipsis aria-hidden="true" size={24} strokeWidth={1.75} />
        </button>
      </div>
      {mode === "menu" && (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-10" onClick={close} />
          <div
            ref={(el) => el?.scrollIntoView({ block: "nearest" })}
            className="absolute top-full right-0 z-20 w-44 overflow-hidden rounded-sheet bg-background shadow-glass"
          >
            <button type="button" onClick={() => setMode("rename")} className="min-h-12 w-full cursor-pointer px-4 text-left hover:bg-surface-sunken">
              이름 바꾸기
            </button>
            {!folder.is_todo && (
              <button type="button" onClick={askDelete} className="min-h-12 w-full cursor-pointer border-t border-border px-4 text-left text-danger hover:bg-surface-sunken">
                삭제
              </button>
            )}
          </div>
        </>
      )}
      {mode === "delete" && (
        <div ref={(el) => el?.scrollIntoView({ block: "nearest" })} className="my-1 rounded-sheet bg-danger-surface p-3">
          <p className="text-sm text-danger">
            {count === null ? "메모를 세는 중…" : count > 0 ? `메모 ${count}개는 미분류로 옮겨요. ` : ""}
            {count !== null && "삭제한 분류철은 되돌릴 수 없어요."}
          </p>
          {error && (
            <p role="alert" className="mt-1 text-sm text-danger">
              {error}
            </p>
          )}
          <div className="mt-2 flex justify-end gap-2">
            {/* 이 확인은 입력 폼 안의 아래 창에도 그려지므로 type="button"이 없으면 적던 메모가 저장됩니다. */}
            <Button type="button" onClick={close}>
              닫기
            </Button>
            <Button type="button" variant="danger" disabled={count === null} onClick={() => void remove()}>
              {busy ? "삭제 중…" : "삭제"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
