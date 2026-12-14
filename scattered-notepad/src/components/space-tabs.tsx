"use client";

import { SPACE_LABEL, SPACES, type Space } from "@/lib/space";

// 회사/개인 세그먼트(MASTER 4절). 선택은 흰 면 + 굵은 글씨 + aria-current.
// 고른 값은 부모가 바로 바꿔 보여 주고(낙관적 표시), 서버 저장은 부모가 맡습니다.
export function SpaceTabs({ space, onSelect }: { space: Space; onSelect: (space: Space) => void }) {
  return (
    <div className="flex rounded-full bg-surface-sunken p-1">
      {SPACES.map((value) => {
        const selected = value === space;
        return (
          <button
            key={value}
            type="button"
            aria-current={selected ? "true" : undefined}
            onClick={() => !selected && onSelect(value)}
            className={`min-h-11 flex-1 cursor-pointer rounded-full transition-colors duration-150 ease-out ${
              selected ? "bg-surface font-medium text-foreground" : "text-muted-foreground hover:bg-surface-raised"
            }`}
          >
            {SPACE_LABEL[value]}
          </button>
        );
      })}
    </div>
  );
}
