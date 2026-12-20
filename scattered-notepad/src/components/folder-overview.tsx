"use client";

import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { forgetFolder } from "@/components/capture-folder";
import { FolderActions } from "@/components/folder-actions";
import { TodoBadge } from "@/components/folder-picker";
import { Button } from "@/components/ui/button";
import { createFolder, deleteFolderPermanently, setFolderArchived } from "@/lib/actions/folders";
import { daysSince } from "@/lib/format";
import type { FolderListItem } from "@/lib/queries";
import type { Space } from "@/lib/space";

const CARD = "flex min-h-11 items-center gap-3 rounded-[var(--radius-card)] border border-border p-3";

export function FolderOverview({
  space,
  folders,
  unclassified,
}: {
  space: Space;
  folders: FolderListItem[];
  unclassified: { count: number; oldest: string | null };
}) {
  const active = folders.filter((f) => !f.archived_at);
  const archived = folders.filter((f) => f.archived_at);
  const hasTodo = folders.some((f) => f.is_todo);

  return (
    <div className="flex flex-col gap-2">
      <Link href="/folders/unclassified" className={`${CARD} cursor-pointer bg-brand-surface hover:border-border-strong`}>
        <span className="flex-1 font-medium">미분류함</span>
        <span className="text-sm text-on-brand-surface">
          {unclassified.count}건{unclassified.oldest && ` · ${daysSince(unclassified.oldest)}일 방치`}
        </span>
        <ChevronRight aria-hidden="true" size={18} className="text-on-brand-surface" />
      </Link>
      <ul className="flex flex-col gap-2">
        {active.map((folder) => (
          <li key={folder.id}>
            <FolderActions folder={folder} onDeleted={() => forgetFolder(space, folder.id)}>
              <Link href={`/folders/${folder.id}`} className={`${CARD} cursor-pointer bg-surface hover:border-border-strong`}>
                <span className="flex-1 [overflow-wrap:anywhere]">
                  {folder.name}
                  {folder.is_todo && <TodoBadge />}
                </span>
                <span className="text-sm text-muted-foreground">{folder.count}건</span>
                <ChevronRight aria-hidden="true" size={18} className="text-muted-foreground" />
              </Link>
            </FolderActions>
          </li>
        ))}
      </ul>
      <CreateFolder space={space} hasTodo={hasTodo} />
      {archived.length > 0 && <ArchivedFolders folders={archived} />}
    </div>
  );
}

// "분류철 만들기": 누르면 이름 입력과 "할일 분류철" 체크가 펼쳐집니다.
function CreateFolder({ space, hasTodo }: { space: Space; hasTodo: boolean }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [todo, setTodo] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (busy) return;
    if (name.trim() === "") return setError("분류철 이름을 적어 주세요.");
    setBusy(true);
    setError("");
    try {
      const result = await createFolder(space, name, todo);
      if (!result.ok) return setError(result.error);
      setName("");
      setTodo(false);
      setOpen(false);
    } catch {
      setError("만들지 못했어요. 연결을 확인하고 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button className="mt-2 gap-1 self-start" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" size={18} strokeWidth={1.75} />
        분류철 만들기
      </Button>
    );
  }
  return (
    <form
      className="mt-2 flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <label htmlFor="folder-name" className="text-sm text-muted-foreground">
        새 분류철 이름
      </label>
      <input
        id="folder-name"
        value={name}
        autoFocus
        onChange={(event) => {
          setName(event.target.value);
          if (error) setError("");
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "folder-error" : undefined}
        className="min-h-11 rounded-[var(--radius-card)] border border-border-strong bg-surface px-3 text-base"
      />
      <label className={`flex min-h-11 items-center gap-2 ${hasTodo ? "text-muted-foreground" : "cursor-pointer"}`}>
        <input
          type="checkbox"
          checked={todo}
          disabled={hasTodo}
          aria-describedby={hasTodo ? "todo-note" : undefined}
          onChange={(event) => setTodo(event.target.checked)}
          className="size-5 accent-[var(--color-accent)]"
        />
        할일 분류철
      </label>
      {hasTodo && (
        <p id="todo-note" className="-mt-2 text-sm text-muted-foreground">
          이 탭에는 이미 할일 분류철이 있어요.
        </p>
      )}
      {error && (
        <p id="folder-error" role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" onClick={() => setOpen(false)}>
          닫기
        </Button>
        <Button variant="primary" type="submit">
          {busy ? "만드는 중…" : "만들기"}
        </Button>
      </div>
    </form>
  );
}

// 보관된 분류철: 접힌 영역. 열어 보기, 보관 해제, 빈 분류철만 영구 삭제.
function ArchivedFolders({ folders }: { folders: FolderListItem[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);

  async function act(id: string, call: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    if (busy) return;
    setBusy(id);
    setError(null);
    try {
      const result = await call();
      if (!result.ok) setError({ id, text: result.error });
    } catch {
      setError({ id, text: "처리하지 못했어요. 연결을 확인하고 다시 해 주세요." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <details className="mt-4">
      <summary className="min-h-11 cursor-pointer py-2 text-sm text-muted-foreground hover:text-foreground">
        보관된 분류철 ({folders.length})
      </summary>
      <ul className="flex flex-col gap-2">
        {folders.map((folder) => (
          <li key={folder.id} className="rounded-[var(--radius-card)] border border-border bg-surface p-3">
            <div className="flex items-center gap-3">
              <Link href={`/folders/${folder.id}`} className="min-h-11 flex-1 cursor-pointer content-center underline-offset-4 hover:underline [overflow-wrap:anywhere]">
                {folder.name}
              </Link>
              <span className="text-sm text-muted-foreground">{folder.count}건</span>
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <Button onClick={() => void act(folder.id, () => setFolderArchived(folder.id, false))}>
                {busy === folder.id && confirming !== folder.id ? "해제 중…" : "보관 해제"}
              </Button>
              {folder.count === 0 && (
                <Button
                  variant="danger"
                  aria-expanded={confirming === folder.id}
                  onClick={() => setConfirming(confirming === folder.id ? null : folder.id)}
                >
                  영구 삭제
                </Button>
              )}
            </div>
            {confirming === folder.id && (
              <div className="mt-2 rounded-[var(--radius-card)] bg-danger-surface p-3">
                <p className="text-sm text-danger">이 분류철을 영구 삭제할까요? 삭제하면 되돌릴 수 없어요.</p>
                <div className="mt-2 flex justify-end gap-2">
                  <Button onClick={() => setConfirming(null)}>닫기</Button>
                  <Button variant="danger" onClick={() => void act(folder.id, () => deleteFolderPermanently(folder.id))}>
                    {busy === folder.id ? "삭제 중…" : "삭제"}
                  </Button>
                </div>
              </div>
            )}
            {error?.id === folder.id && (
              <p id={`folder-error-${folder.id}`} role="alert" className="mt-2 text-sm text-danger">
                {error.text}
              </p>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
