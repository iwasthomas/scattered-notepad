"use client";

import { useState } from "react";
import { TodoBadge } from "@/components/folder-picker";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";
import { renameFolder, setFolderArchived } from "@/lib/actions/folders";
import { SPACE_LABEL, toSpace } from "@/lib/space";
import type { Result } from "@/lib/types";

type Folder = { id: string; space: string; name: string; is_todo: boolean; archived_at: string | null };

// 분류철 안 화면의 머리: 이름, 이름 바꾸기, 보관(할일 분류철은 보관 버튼 없음).
export function FolderHeader({ folder }: { folder: Folder }) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(folder.name);
  const [busy, setBusy] = useState<"" | "rename" | "archive">("");
  const [error, setError] = useState("");

  async function act(kind: "rename" | "archive", call: () => Promise<Result>) {
    if (busy) return;
    setBusy(kind);
    setError("");
    try {
      const result = await call();
      if (!result.ok) return setError(result.error);
      if (kind === "rename") setRenaming(false);
    } catch {
      setError("처리하지 못했어요. 연결을 확인하고 다시 해 주세요.");
    } finally {
      setBusy("");
    }
  }

  function submit() {
    if (name.trim() === "") return setError("분류철 이름을 적어 주세요.");
    if (name.trim() === folder.name) return setRenaming(false);
    void act("rename", () => renameFolder(folder.id, name));
  }

  return (
    <div className="mb-4">
      <PageTitle>
        <span className="[overflow-wrap:anywhere]">{folder.name}</span>
      </PageTitle>
      <p className="text-sm text-muted-foreground">
        {SPACE_LABEL[toSpace(folder.space)]} 탭 분류철{folder.archived_at && " · 보관"}
        {folder.is_todo && <TodoBadge />}
      </p>
      {renaming ? (
        <form
          className="mt-3 flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <label htmlFor="rename" className="text-sm text-muted-foreground">
            분류철 이름
          </label>
          <input
            id="rename"
            value={name}
            autoFocus
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError("");
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "header-error" : undefined}
            className="min-h-11 rounded-[var(--radius-card)] border border-border-strong bg-surface px-3 text-base"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              onClick={() => {
                setRenaming(false);
                setError("");
              }}
            >
              닫기
            </Button>
            <Button variant="primary" type="submit">
              {busy === "rename" ? "바꾸는 중…" : "바꾸기"}
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex gap-2">
          <Button
            onClick={() => {
              setName(folder.name);
              setError("");
              setRenaming(true);
            }}
          >
            이름 바꾸기
          </Button>
          {!folder.is_todo && (
            <Button onClick={() => void act("archive", () => setFolderArchived(folder.id, !folder.archived_at))}>
              {busy === "archive" ? "처리 중…" : folder.archived_at ? "보관 해제" : "분류철 보관"}
            </Button>
          )}
        </div>
      )}
      {error && (
        <p id="header-error" role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
