"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// 휴대폰 하단 5칸(MASTER 4절, 설계 "E2 전 확정 사항"): 입력·검색·분류철·완료·더보기(보관·설정). 글자만 씁니다.
// PC(md 이상)는 이 메뉴 대신 왼쪽 분류철 칸(folder-pane-view.tsx)을 씁니다.
const ITEMS = [
  { href: "/", label: "입력" },
  { href: "/search", label: "검색" },
  { href: "/folders", label: "분류철" },
  { href: "/done", label: "완료" },
];
const MORE = [
  { href: "/archive", label: "보관" },
  { href: "/settings", label: "설정" },
];

// 선택된 칸: 본문 글자 + 굵은 글씨 + 위 2px 파랑 줄.
const CELL = "flex min-h-[52px] flex-1 cursor-pointer items-center justify-center border-t-2 text-[13px] transition-colors duration-150 ease-out hover:bg-surface-sunken";
const tone = (current: boolean) =>
  current ? "border-accent font-medium text-foreground" : "border-transparent text-muted-foreground";

export function AppNav() {
  const pathname = usePathname();
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <nav
      aria-label="메뉴"
      className="fixed inset-x-0 bottom-0 flex border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isCurrent(item.href) ? "page" : undefined}
          className={`-mt-px ${CELL} ${tone(isCurrent(item.href))}`}
        >
          {item.label}
        </Link>
      ))}
      <MoreMenu current={MORE.some((item) => isCurrent(item.href))} isCurrent={isCurrent} />
    </nav>
  );
}

// "더보기": 보관·설정을 하단 메뉴 위에 떠 있는 목록으로 엽니다(브라우저 popover, 바깥을 누르면 닫힘).
function MoreMenu({ current, isCurrent }: { current: boolean; isCurrent: (href: string) => boolean }) {
  return (
    <>
      <button type="button" popoverTarget="more-menu" className={`-mt-px ${CELL} ${tone(current)}`}>
        더보기
      </button>
      <div
        id="more-menu"
        popover="auto"
        onClick={(event) => event.currentTarget.hidePopover()}
        className="inset-auto right-2 bottom-[calc(60px+env(safe-area-inset-bottom))] m-0 min-w-40 flex-col rounded-frame border border-border bg-background py-1 text-foreground shadow-[var(--shadow-dialog)] [&:popover-open]:flex"
      >
        {MORE.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isCurrent(item.href) ? "page" : undefined}
            className={`flex min-h-11 cursor-pointer items-center border-l-2 px-4 hover:bg-surface-sunken ${
              isCurrent(item.href) ? "border-accent font-medium" : "border-transparent"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </>
  );
}
