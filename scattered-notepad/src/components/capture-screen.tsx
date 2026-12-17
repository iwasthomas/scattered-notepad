"use client";

import type { ReactNode } from "react";
import type { CaptureFolders } from "@/components/capture-folder";
import { CaptureForm } from "@/components/capture-form";
import { MemoSearchLine } from "@/components/memo-search-line";
import { useSpace } from "@/components/space-provider";
import { SpaceTabs } from "@/components/space-tabs";
import type { Space } from "@/lib/space";

// 입력 화면 틀(pages/capture.md).
// PC: 목록 칸(children, 300px) · 쓰기 칸(남는 폭). 회사/개인 탭은 왼쪽 분류철 칸에 있습니다.
// 휴대폰: 탭 → 쓰기 칸(남는 높이) → 방금 저장 → 분류철 세그먼트 → 저장. 목록 칸은 없습니다.
// 탭을 누르면(어느 쪽 탭이든) 쓰기 칸은 바로 새 탭이 되고, 목록 칸은 새 목록이 올 때까지 흐리게 둡니다.
// query: 목록 칸 검색어(`?q=`). 검색 줄은 목록(children)을 기다리지 않고 먼저 그립니다.
type Props = { space: Space; query: string; folders: CaptureFolders; children: ReactNode };

export function CaptureScreen({ space, query, folders, children }: Props) {
  const { shown, switching, select } = useSpace();

  return (
    <div
      id="capture"
      aria-busy={switching}
      className="flex h-[calc(100dvh-52px-env(safe-area-inset-bottom))] flex-col md:grid md:h-dvh md:grid-cols-[300px_minmax(0,1fr)]"
    >
      <section
        aria-label="메모 목록"
        aria-busy={switching}
        className={`hidden min-h-0 flex-col border-r border-border transition-opacity duration-150 md:flex ${
          switching ? "opacity-50" : ""
        }`}
      >
        <MemoSearchLine query={query} />
        {children}
      </section>
      <div className="flex min-h-0 flex-1 flex-col px-4 md:px-6 md:pt-4 md:pb-6">
        <div className="md:hidden">
          <SpaceTabs space={shown} onSelect={select} />
        </div>
        {/* 탭을 바꾸는 동안에는 앞 탭의 분류철을 보여 주지 않습니다. */}
        <CaptureForm key={shown} space={shown} folders={shown === space ? folders : null} />
      </div>
    </div>
  );
}
