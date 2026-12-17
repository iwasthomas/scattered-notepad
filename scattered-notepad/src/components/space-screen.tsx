"use client";

import type { ReactNode } from "react";
import { useSpace } from "@/components/space-provider";
import { SpaceTabs } from "@/components/space-tabs";

// 회사/개인 탭과 그 탭의 목록. 탭을 누르면 탭은 바로 바뀌고, 목록은 새로 올 때까지 흐리게 둡니다.
// 탭 상태는 공통 레이아웃의 SpaceProvider가 맡습니다(PC 분류철 칸의 탭과 같은 값).
export function SpaceScreen({ children }: { children: ReactNode }) {
  const { shown, switching, select } = useSpace();

  return (
    <div className="flex flex-col gap-4">
      {/* PC는 왼쪽 분류철 칸 위의 탭을 씁니다. */}
      <div className="md:hidden">
        <SpaceTabs space={shown} onSelect={select} />
      </div>
      <div aria-busy={switching} className={`transition-opacity duration-150 ${switching ? "opacity-50" : ""}`}>
        {children}
      </div>
    </div>
  );
}
