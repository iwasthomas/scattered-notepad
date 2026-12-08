"use client";

import { startTransition, useOptimistic, type ReactNode } from "react";
import { CaptureForm } from "@/components/capture-form";
import { SpaceTabs } from "@/components/space-tabs";
import { setSpace } from "@/lib/actions/space";
import type { Space } from "@/lib/space";

// 탭을 누르면 탭과 입력창은 그 자리에서 바뀌고, 최근 메모(children)는 새 목록이 올 때까지 흐리게 둡니다.
export function CaptureScreen({ space, children }: { space: Space; children: ReactNode }) {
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
      <CaptureForm key={shown} space={shown} />
      <section
        aria-labelledby="recent-title"
        aria-busy={switching}
        className={`mt-4 transition-opacity duration-150 ${switching ? "opacity-50" : ""}`}
      >
        <h2 id="recent-title" className="mb-2 text-sm text-muted-foreground">
          최근 메모
        </h2>
        {children}
      </section>
    </div>
  );
}
