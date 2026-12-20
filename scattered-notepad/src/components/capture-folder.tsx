"use client";

import { Suspense, use, useEffect, useState, useSyncExternalStore } from "react";
import { NewFolderInline, type NewFolder } from "@/components/new-folder-inline";
import type { Space } from "@/lib/space";

// 입력 화면에서 고른 분류철. 저장한 뒤에도 유지하고 탭마다 따로, 이 기기에만 기억합니다(design-system/pages/capture.md).
export type CaptureFolder = { id: string; name: string } | null;
// 서버가 읽는 중인 그 탭의 분류철. 읽지 못하면 null.
export type CaptureFolders = Promise<{ id: string; name: string }[] | null>;

const listeners = new Set<() => void>();
const key = (space: Space) => `capture-folder:${space}`;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// 방금 만든 분류철. 그 분류철이 든 목록이 서버에서 오기 전에는 "목록에 없으니 미분류로" 되돌리지 않습니다.
const fresh = new Set<string>();

// 새로 만든 분류철을 저장할 분류철로 정합니다(쓰기 칸 줄, PC 왼쪽 칸).
export function rememberNew(space: Space, folder: { id: string; name: string }) {
  fresh.add(folder.id);
  remember(space, folder);
}

export function rememberFolder(space: Space, folder: CaptureFolder) {
  remember(space, folder);
}

// 지운 분류철이 저장할 분류철이었으면 미분류로 돌립니다(서버 목록이 오기 전에 저장해도 실패하지 않게).
export function forgetFolder(space: Space, id: string) {
  fresh.delete(id);
  const saved = localStorage.getItem(key(space));
  if (saved && (JSON.parse(saved) as { id: string }).id === id) remember(space, null);
}

function remember(space: Space, folder: CaptureFolder) {
  if (folder) localStorage.setItem(key(space), JSON.stringify({ id: folder.id, name: folder.name }));
  else localStorage.removeItem(key(space));
  listeners.forEach((listener) => listener());
}

export function useCaptureFolder(space: Space): CaptureFolder {
  const stored = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key(space)),
    () => null,
  );
  return stored ? (JSON.parse(stored) as CaptureFolder) : null;
}

type ChipsProps = { space: Space; folder: CaptureFolder };

// 목록이 올 때까지는 고른 분류철만 보여 줍니다.
export function CaptureFolderChips({ folders, ...props }: ChipsProps & { folders: CaptureFolders | null }) {
  const waiting = <Chips {...props} folders={null} />;
  if (!folders) return waiting;
  return (
    <Suspense fallback={waiting}>
      <LoadedChips {...props} folders={folders} />
    </Suspense>
  );
}

function LoadedChips({ space, folder, folders }: ChipsProps & { folders: CaptureFolders }) {
  const loaded = use(folders);

  // 다른 화면에서 분류철을 보관·삭제했으면 미분류로 돌리고, 이름을 바꿨으면 따라갑니다.
  useEffect(() => {
    if (!loaded) return;
    const saved = localStorage.getItem(key(space));
    if (!saved) return;
    const { id } = JSON.parse(saved) as { id: string };
    const found = loaded.find((row) => row.id === id);
    if (found) fresh.delete(id);
    else if (fresh.has(id)) return; // 만든 직후, 아직 그 분류철이 없는 이전 목록
    remember(space, found ?? null);
  }, [space, loaded]);

  return <Chips space={space} folder={folder} folders={loaded} />;
}

const CHIP =
  "min-h-11 min-w-0 flex-1 basis-20 cursor-pointer truncate border-r border-b border-border px-2 text-[13px] transition-colors duration-150 ease-out md:min-h-9 md:basis-28 md:text-sm";

// 분류철 세그먼트 줄(MASTER 4절): 미분류와 그 탭의 분류철을 같은 폭 칸으로 전부 늘어놓습니다(넘치면 다음 줄).
// 칸 사이는 1px 선, 고른 칸은 파랑 글자 + 굵은 글씨 + 아래 2px 파랑 줄. 한 번 누르면 바뀝니다.
// 끝 칸 "+ 새 분류철"로 그 자리에서 만들면 바로 골라지고, 서버 목록이 새로 오기 전에도 칸이 보입니다.
function Chips({ space, folder, folders }: ChipsProps & { folders: { id: string; name: string }[] | null }) {
  const [added, setAdded] = useState<NewFolder[]>([]);
  const known = folders ?? (folder ? [folder] : []);
  const rows = [
    { id: null, name: "미분류" },
    ...known,
    ...added.filter((a) => !known.some((row) => row.id === a.id)),
  ];

  function created(next: NewFolder) {
    setAdded((list) => [...list, next]);
    rememberNew(space, next);
    document.getElementById("memo")?.focus(); // 다음 메모를 바로 이어서 쓰게 쓰기 영역으로 돌아갑니다
  }

  return (
    <div
      role="group"
      aria-label="저장할 분류철"
      className="flex flex-wrap overflow-hidden rounded-box border-t border-l border-border"
    >
      {rows.map((row) => {
        const selected = row.id === (folder?.id ?? null);
        return (
          <button
            key={row.id ?? "unclassified"}
            type="button"
            aria-pressed={selected}
            onClick={() => remember(space, row.id === null ? null : { id: row.id, name: row.name })}
            className={`${CHIP} ${
              selected
                ? "font-medium text-accent shadow-[inset_0_-2px_0_var(--color-accent)]"
                : "text-muted-foreground hover:bg-surface-sunken hover:text-foreground"
            }`}
          >
            {row.name}
          </button>
        );
      })}
      <NewFolderInline
        space={space}
        place="capture"
        onCreated={created}
        className={`${CHIP} text-accent hover:bg-surface-sunken`}
      />
    </div>
  );
}
