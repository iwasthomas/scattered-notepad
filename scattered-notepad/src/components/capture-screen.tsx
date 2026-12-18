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
// 휴대폰: 탭 → 내 메모 목록(남는 높이) → 쓰기 칸(아래, 카카오톡 "나에게 보내기"처럼) → 분류 한 줄 → 저장.
// 탭을 누르면(어느 쪽 탭이든) 쓰기 칸은 바로 새 탭이 되고, 목록 칸은 새 목록이 올 때까지 흐리게 둡니다.
// query: 목록 칸 검색어(`?q=`). 검색 줄은 목록(children)을 기다리지 않고 먼저 그립니다.
type Props = { space: Space; query: string; folders: CaptureFolders; children: ReactNode };

export function CaptureScreen({ space, query, folders, children }: Props) {
  const { shown, switching, select } = useSpace();

  return (
    <div
      id="capture"
      aria-busy={switching}
      className="flex h-dvh -mb-[calc(80px+env(safe-area-inset-bottom))] flex-col bg-canvas pb-[calc(80px+env(safe-area-inset-bottom))] md:mb-0 md:grid md:h-dvh md:grid-cols-[300px_minmax(0,1fr)] md:bg-background md:pb-0"
    >
      <section
        aria-label="메모 목록"
        aria-busy={switching}
        className={`order-2 flex min-h-0 flex-1 flex-col border-border transition-opacity duration-150 md:order-none md:flex-none md:border-r ${
          switching ? "opacity-50" : ""
        }`}
      >
        <div className="hidden md:block">
          <MemoSearchLine query={query} />
        </div>
        {children}
      </section>
      <div className="flex min-h-0 flex-1 flex-col px-4 max-md:contents md:px-6 md:pb-6">
        <div className="order-1 px-4 md:hidden">
          <SpaceTabs space={shown} onSelect={select} />
        </div>
        {/* 탭을 바꾸는 동안에는 앞 탭의 분류철을 보여 주지 않습니다. */}
        <CaptureForm key={shown} space={shown} folders={shown === space ? folders : null} />
      </div>
    </div>
  );
}
