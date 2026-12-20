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

// "전송 대기 N건". PC는 0건이어도 보여 주고, 점이나 색 표시는 두지 않습니다(design-system/pages/capture.md).
export function PendingCount() {
  const count = useSyncExternalStore(pendingCount.subscribe, pendingCount.get, () => 0);
  return (
    // 휴대폰은 기다리는 메모가 있을 때만 눈에 보입니다(화면 읽기에는 늘 알림).
    <span className={`text-[13px] text-muted-foreground tabular-nums ${count === 0 ? "max-md:sr-only" : ""}`} aria-live="polite">
      전송 대기 {count}건
    </span>
  );
}
