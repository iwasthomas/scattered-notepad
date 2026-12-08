"use client";

import { useEffect, useSyncExternalStore } from "react";
import { saveMemo } from "@/lib/actions/memos";
import { flush, pendingCount } from "@/lib/pending-queue";

export const flushPending = () => flush(saveMemo);

// 공통 레이아웃에 한 번만 마운트합니다. 화면이 열릴 때와 네트워크가 돌아올 때 전송 대기 목록을 보냅니다.
export function PendingSync() {
  useEffect(() => {
    void flushPending();
    const onOnline = () => void flushPending();
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, []);
  return null;
}

// "전송 대기 N건". 0건이어도 보여 줍니다(design-system/pages/capture.md).
export function PendingCount() {
  const count = useSyncExternalStore(pendingCount.subscribe, pendingCount.get, () => 0);
  return (
    <span className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
      <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
      전송 대기 {count}건
    </span>
  );
}
