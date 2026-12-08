"use client";

import { startTransition, useOptimistic, type ReactNode } from "react";
import { SpaceTabs } from "@/components/space-tabs";
import { setSpace } from "@/lib/actions/space";
import type { Space } from "@/lib/space";

// 회사/개인 탭과 그 탭의 목록. 탭을 누르면 탭은 바로 바뀌고, 목록은 새로 올 때까지 흐리게 둡니다.
export function SpaceScreen({ space, children }: { space: Space; children: ReactNode }) {
  const [shown, setShown] = useOptimistic(space);
  const [switching, setSwitching] = useOptimistic(false);

  function select(next: Space) {
    startTransition(async () => {
      setShown(next);
      setSwitching(true);
      await setSpace(next);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <SpaceTabs space={shown} onSelect={select} />
      <div aria-busy={switching} className={`transition-opacity duration-150 ${switching ? "opacity-50" : ""}`}>
        {children}
      </div>
    </div>
  );
}
