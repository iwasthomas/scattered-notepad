"use client";

import { useTransition } from "react";
import { setSpace } from "@/lib/actions/space";
import { SPACE_LABEL, SPACES, type Space } from "@/lib/space";

// 회사/개인 세그먼트(MASTER 4절). 선택은 흰 면 + 굵은 글씨 + aria-current.
export function SpaceTabs({ space }: { space: Space }) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex rounded-full bg-surface-sunken p-1" aria-busy={pending}>
      {SPACES.map((value) => {
        const selected = value === space;
        return (
          <button
            key={value}
            type="button"
            aria-current={selected ? "true" : undefined}
            onClick={() => !selected && startTransition(() => setSpace(value))}
            className={`min-h-11 flex-1 cursor-pointer rounded-full transition-colors duration-150 ease-out ${
              selected ? "bg-surface font-medium text-foreground" : "text-muted-foreground"
            }`}
          >
            {SPACE_LABEL[value]}
          </button>
        );
      })}
    </div>
  );
}
