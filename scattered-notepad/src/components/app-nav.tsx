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
  { href: "/archive", label: "보관", Icon: Archive, ready: false, more: true },
  { href: "/settings", label: "설정", Icon: Settings, ready: false, more: true },
];
const MORE = { label: "더보기", Icon: Ellipsis, ready: ITEMS.some((i) => i.more && i.ready) };

type Item = { href?: string; label: string; Icon: typeof PencilLine; ready: boolean };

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

  if (!item.ready || !item.href) {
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
        <NavItem item={MORE} current={ITEMS.some((i) => i.more && isCurrent(i.href))} vertical={false} />
      </nav>
    </>
  );
}
