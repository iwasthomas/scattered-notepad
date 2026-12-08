"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Archive, CircleCheck, Ellipsis, Folder, PencilLine, Search, Settings } from "lucide-react";

// 화면 틀은 설계 문서 "E2 전 확정 사항": 모바일 하단 5칸(입력·검색·분류철·완료·더보기), PC 좌측 6개.
// ready가 false인 화면은 아직 만들지 않아 누를 수 없게 둡니다. 화면을 만들면 true로 바꿉니다.
const ITEMS = [
  { href: "/", label: "입력", Icon: PencilLine, ready: true },
  { href: "/search", label: "검색", Icon: Search, ready: false },
  { href: "/folders", label: "분류철", Icon: Folder, ready: false },
  { href: "/done", label: "완료", Icon: CircleCheck, ready: false },
  { href: "/archive", label: "보관", Icon: Archive, ready: true, more: true },
  { href: "/settings", label: "설정", Icon: Settings, ready: false, more: true },
];

type Item = { href: string; label: string; Icon: typeof PencilLine; ready: boolean };

function NavItem({ item, current, vertical }: { item: Item; current: boolean; vertical: boolean }) {
  const layout = vertical
    ? "min-h-11 flex-row gap-3 rounded-full px-4"
    : "min-h-14 flex-1 flex-col justify-center gap-0.5 text-[13px]";
  const tone = current ? "font-medium text-foreground" : "text-muted-foreground";
  const pill = current ? "bg-surface-sunken" : "";
  const content = (
    <>
      <span className={vertical ? "" : `rounded-full px-4 py-0.5 ${pill}`}>
        <item.Icon aria-hidden="true" size={20} strokeWidth={1.75} />
      </span>
      {item.label}
    </>
  );
  const className = `flex items-center ${layout} ${tone} ${vertical ? pill : ""}`;

  if (!item.ready) {
    return (
      <span aria-disabled="true" title="준비 중" className={`${className} opacity-50`}>
        {content}
      </span>
    );
  }
  return (
    <Link href={item.href} aria-current={current ? "page" : undefined} className={`${className} cursor-pointer`}>
      {content}
    </Link>
  );
}

export function AppNav() {
  const pathname = usePathname();
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <nav aria-label="메뉴" className="hidden w-48 shrink-0 flex-col gap-1 py-4 pl-2 md:flex">
        {ITEMS.map((item) => (
          <NavItem key={item.href} item={item} current={isCurrent(item.href)} vertical />
        ))}
      </nav>
      <nav
        aria-label="메뉴"
        className="fixed inset-x-0 bottom-0 flex border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {ITEMS.filter((item) => !item.more).map((item) => (
          <NavItem key={item.href} item={item} current={isCurrent(item.href)} vertical={false} />
        ))}
        <MoreMenu current={ITEMS.some((i) => i.more && isCurrent(i.href))} isCurrent={isCurrent} />
      </nav>
    </>
  );
}

// 모바일 "더보기": 보관·설정을 하단 메뉴 위에 떠 있는 목록으로 엽니다(브라우저 popover, 바깥을 누르면 닫힘).
function MoreMenu({ current, isCurrent }: { current: boolean; isCurrent: (href: string) => boolean }) {
  const tone = current ? "font-medium text-foreground" : "text-muted-foreground";
  return (
    <>
      <button
        type="button"
        popoverTarget="more-menu"
        className={`flex min-h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[13px] ${tone}`}
      >
        <span className={`rounded-full px-4 py-0.5 ${current ? "bg-surface-sunken" : ""}`}>
          <Ellipsis aria-hidden="true" size={20} strokeWidth={1.75} />
        </span>
        더보기
      </button>
      <div
        id="more-menu"
        popover="auto"
        onClick={(event) => event.currentTarget.hidePopover()}
        className="inset-auto right-2 bottom-[calc(4rem+env(safe-area-inset-bottom))] m-0 flex-col gap-1 rounded-[var(--radius-dialog)] bg-surface-raised p-2 text-foreground shadow-[var(--shadow-dialog)] [&:popover-open]:flex"
      >
        {ITEMS.filter((item) => item.more).map((item) => (
          <NavItem key={item.href} item={item} current={isCurrent(item.href)} vertical />
        ))}
      </div>
    </>
  );
}
