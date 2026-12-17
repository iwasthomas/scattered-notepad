"use client";

import { SPACE_LABEL, SPACES, type Space } from "@/lib/space";

// 회사/개인 탭(MASTER 4절). 같은 폭 두 칸, 아래로 1px 선이 지나고 선택된 칸은 굵은 글씨 + 2px 밑줄 + aria-current.
// 고른 값은 부모가 바로 바꿔 보여 주고(낙관적 표시), 서버 저장은 부모가 맡습니다.
export function SpaceTabs({ space, onSelect }: { space: Space; onSelect: (space: Space) => void }) {
  return (
    <div className="flex border-b border-border">
      {SPACES.map((value) => {
        const selected = value === space;
        return (
          <button
            key={value}
            type="button"
            aria-current={selected ? "true" : undefined}
            onClick={() => !selected && onSelect(value)}
            className={`-mb-px min-h-11 flex-1 cursor-pointer border-b-2 transition-colors duration-150 ease-out md:min-h-9 ${
              selected
                ? "border-foreground font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:bg-surface-sunken hover:text-foreground"
            }`}
          >
            {SPACE_LABEL[value]}
          </button>
        );
      })}
    </div>
  );
}
