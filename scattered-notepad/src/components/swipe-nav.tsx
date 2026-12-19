"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

// 휴대폰에서 화면을 좌우로 밀면 하단 메뉴 순서대로 이웃 화면으로 이동합니다(왼쪽으로 밀면 다음, 오른쪽으로 밀면 이전).
// 입력칸·창·가로로 움직이는 영역에서 시작한 밀기는 그 영역의 동작이므로 무시합니다. 메뉴 화면 자체(정확히 일치하는 주소)에서만 동작합니다.
// 쓰기 칸에 적던 글이 있으면 이동하지 않습니다(이동하면 적던 글이 사라짐). 넓은 화면(md 이상)에서는 동작하지 않습니다.
const ORDER = ["/", "/search", "/folders", "/done"];
const MIN_DX = 72;
const PHONE = "(max-width: 47.99rem)";

// 열린 창이나 떠 있는 목록(더보기). :popover-open을 모르는 브라우저(iOS 16 등)에서는 querySelector가 예외를 던지므로 먼저 확인합니다.
const layerOpen = () =>
  document.querySelector("dialog[open]") !== null ||
  (CSS.supports("selector(:popover-open)") && document.querySelector(":popover-open") !== null);
const hasDraft = () => (document.getElementById("memo") as HTMLTextAreaElement | null)?.value.trim();

export function SwipeNav() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const index = ORDER.indexOf(pathname);
    if (index < 0) return;
    let start: { x: number; y: number; t: number } | null = null;

    const blocked = (el: Element | null) => {
      for (; el && el !== document.body; el = el.parentElement) {
        if (el.matches("input, textarea, select, dialog, [contenteditable], [data-no-swipe]")) return true;
        if (el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX.match(/auto|scroll/)) return true;
      }
      return false;
    };

    const down = (e: TouchEvent) => {
      const t = e.touches[0];
      const edge = t.clientX < 24 || t.clientX > window.innerWidth - 24; // 브라우저의 가장자리 뒤로 가기와 겹치지 않게
      // 떠 있는 목록이 열려 있으면 이 밀기는 그 목록을 닫는 동작입니다(손을 뗄 때는 이미 닫혀 있음).
      const ok = e.touches.length === 1 && !edge && window.matchMedia(PHONE).matches && !layerOpen();
      start = ok && !blocked(e.target as Element) ? { x: t.clientX, y: t.clientY, t: Date.now() } : null;
    };
    const up = (e: TouchEvent) => {
      if (!start) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      const fast = Date.now() - start.t < 600;
      start = null;
      if (layerOpen() || window.getSelection()?.toString() || hasDraft()) return;
      if (!fast || Math.abs(dx) < MIN_DX || Math.abs(dx) < Math.abs(dy) * 1.8) return;
      const next = ORDER[index + (dx < 0 ? 1 : -1)];
      if (next) router.push(next);
    };

    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchend", up, { passive: true });
    const cancel = () => (start = null);
    document.addEventListener("touchcancel", cancel, { passive: true });
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", cancel);
    };
  }, [pathname, router]);

  return null;
}
