"use client";

import { CircleCheck, Ellipsis, Folder, PenLine, Search, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// 휴대폰 하단 5칸(MASTER 4절, 설계 "E2 전 확정 사항"): 입력·검색·분류철·완료·더보기(보관·설정). 아이콘과 글자를 함께 씁니다.
// PC(md 이상)는 이 메뉴 대신 왼쪽 분류철 칸(folder-pane-view.tsx)을 씁니다.
const ITEMS: { href: string; label: string; Icon: LucideIcon }[] = [
  { href: "/", label: "입력", Icon: PenLine },
  { href: "/search", label: "검색", Icon: Search },
  { href: "/folders", label: "분류철", Icon: Folder },
  { href: "/done", label: "완료", Icon: CircleCheck },
];
const MORE = [
  { href: "/archive", label: "보관" },
  { href: "/settings", label: "설정" },
];

// 리퀴드 글래스 탭 바: 화면 아래에 떠 있는 둥근 유리판(배경 흐림 + 반투명 + 안쪽 윗선 빛). 선택된 칸은 파랑 아이콘·글자 + 그 뒤의 유리 방울.
const CELL =
  "group relative flex h-full flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-[11px] transition-colors duration-200 ease-out active:scale-95";
const tone = (current: boolean) => (current ? "font-medium text-accent" : "text-muted-foreground");
const BUBBLE =
  "absolute inset-0.5 -z-10 rounded-full bg-white/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_4px_rgba(0,0,0,0.08)] transition-opacity duration-200";

export function AppNav() {
  const pathname = usePathname();
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <nav
      aria-label="메뉴"
      className="fixed inset-x-3 bottom-[calc(8px+env(safe-area-inset-bottom))] z-10 flex h-16 items-stretch rounded-full border border-white/60 bg-white/55 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_28px_rgba(0,0,0,0.14)] backdrop-blur-xl backdrop-saturate-[1.8] md:hidden"
    >
      {ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isCurrent(item.href) ? "page" : undefined}
          className={`${CELL} ${tone(isCurrent(item.href))}`}
        >
          <span aria-hidden="true" className={`${BUBBLE} ${isCurrent(item.href) ? "opacity-100" : "opacity-0"}`} />
          <item.Icon aria-hidden="true" size={22} strokeWidth={isCurrent(item.href) ? 2.25 : 1.75} />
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
      <button type="button" popoverTarget="more-menu" className={`${CELL} ${tone(current)}`}>
        <span aria-hidden="true" className={`${BUBBLE} ${current ? "opacity-100" : "opacity-0"}`} />
        <Ellipsis aria-hidden="true" size={22} strokeWidth={current ? 2.25 : 1.75} />
        더보기
      </button>
      <div
        id="more-menu"
        popover="auto"
        onClick={(event) => event.currentTarget.hidePopover()}
        className="inset-auto right-3 bottom-[calc(84px+env(safe-area-inset-bottom))] m-0 min-w-40 flex-col rounded-2xl border border-white/60 bg-white/70 py-1 backdrop-blur-xl backdrop-saturate-[1.8] text-foreground shadow-[var(--shadow-dialog)] [&:popover-open]:flex"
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
