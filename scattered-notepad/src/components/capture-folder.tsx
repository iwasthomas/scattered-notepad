"use client";

import { Suspense, use, useEffect, useSyncExternalStore } from "react";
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
    remember(space, loaded.find((row) => row.id === id) ?? null);
  }, [space, loaded]);

  return <Chips space={space} folder={folder} folders={loaded} />;
}

// 분류철 세그먼트 줄(MASTER 4절): 미분류와 그 탭의 분류철을 같은 폭 칸으로 전부 늘어놓습니다(넘치면 다음 줄).
// 칸 사이는 1px 선, 고른 칸은 파랑 글자 + 굵은 글씨 + 아래 2px 파랑 줄. 한 번 누르면 바뀝니다.
function Chips({ space, folder, folders }: ChipsProps & { folders: { id: string; name: string }[] | null }) {
  const rows = [{ id: null, name: "미분류" }, ...(folders ?? (folder ? [folder] : []))];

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
            className={`min-h-11 min-w-0 flex-1 basis-20 cursor-pointer truncate border-r border-b border-border px-2 text-[13px] transition-colors duration-150 ease-out md:min-h-9 md:basis-28 md:text-sm ${
              selected
                ? "font-medium text-accent shadow-[inset_0_-2px_0_var(--color-accent)]"
                : "text-muted-foreground hover:bg-surface-sunken hover:text-foreground"
            }`}
          >
            {row.name}
          </button>
        );
      })}
    </div>
  );
}
