"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { pickerFolders } from "@/lib/actions/memos";
import type { Space } from "@/lib/space";

// 입력 화면에서 고른 분류철. 저장한 뒤에도 유지하고 탭마다 따로, 이 기기에만 기억합니다(design-system/pages/capture.md).
export type CaptureFolder = { id: string; name: string } | null;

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

// 미분류와 그 탭의 분류철을 한 줄에 늘어놓습니다(넘치면 다음 줄). 한 번 누르면 바뀝니다.
export function CaptureFolderChips({ space, folder }: { space: Space; folder: CaptureFolder }) {
  const [folders, setFolders] = useState<{ id: string; name: string }[] | null>(null);

  // 다른 화면에서 분류철을 보관·삭제했으면 미분류로 돌리고, 이름을 바꿨으면 따라갑니다. 읽지 못하면 고른 것만 보여 줍니다.
  useEffect(() => {
    pickerFolders(space)
      .then((result) => {
        if (!result.ok) return;
        setFolders(result.data);
        const saved = localStorage.getItem(key(space));
        if (!saved) return;
        const { id } = JSON.parse(saved) as { id: string };
        remember(space, result.data.find((row) => row.id === id) ?? null);
      })
      .catch(() => {});
  }, [space]);

  const rows = [{ id: null, name: "미분류" }, ...(folders ?? (folder ? [folder] : []))];

  return (
    <div role="group" aria-label="저장할 분류철" className="flex flex-wrap gap-x-2">
      {rows.map((row) => {
        const selected = row.id === (folder?.id ?? null);
        return (
          <button
            key={row.id ?? "unclassified"}
            type="button"
            aria-pressed={selected}
            onClick={() => remember(space, row.id === null ? null : { id: row.id, name: row.name })}
            className="group flex min-h-11 max-w-full cursor-pointer items-center"
          >
            <span
              className={`flex h-8 min-w-0 items-center rounded-full px-3 text-sm transition-colors duration-150 ease-out ${
                selected
                  ? "border-2 border-foreground bg-surface font-medium"
                  : "border border-border bg-surface group-hover:border-border-strong group-hover:bg-surface-raised"
              }`}
            >
              <span className="truncate">{row.name}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
