"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { startTransition, useOptimistic, useState, type MouseEvent } from "react";
import { rememberNew } from "@/components/capture-folder";
import { NewFolderInline, type NewFolder } from "@/components/new-folder-inline";
import { useSpace } from "@/components/space-provider";
import { SpaceTabs } from "@/components/space-tabs";

export type PaneRow = { key: string; name: string; count: number };

// 분류철 칸의 행을 누르면 입력 화면(`/`)의 가운데 목록만 그 범위로 바뀝니다(페이지를 다시 불러오지 않는 화면 안 이동).
// 주소에 `?folder=`로 남으므로 새로고침·뒤로 가기에도 유지됩니다. 고른 행은 서버 응답 전에 바로 표시합니다.
export const folderHref = (key: string) => (key === "all" ? "/" : `/?folder=${key}`);

const ROW =
  "flex min-h-9 w-full cursor-pointer items-center gap-2 border-l-2 px-4 transition-colors duration-150 ease-out hover:bg-surface-sunken";

export function FolderPaneView({ rows }: { rows: PaneRow[] | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { shown, switching, select } = useSpace();
  const current = pathname === "/" ? (params.get("folder") ?? "all") : null;
  const [picked, setPicked] = useOptimistic(current);
  const [added, setAdded] = useState<{ space: string; row: PaneRow }[]>([]);

  function pick(event: MouseEvent<HTMLAnchorElement>, key: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; // 새 탭으로 열기는 그대로
    event.preventDefault();
    startTransition(() => {
      setPicked(key);
      router.push(folderHref(key));
    });
  }

  // 목록 끝 "+ 새 분류철"로 만들면 그 분류철로 목록을 거르고, 새 메모를 저장할 분류철도 그것으로 바꿉니다
  // (만든다는 것은 거기에 쓰겠다는 뜻, pages/capture.md의 예외). 서버 목록이 오기 전에도 행이 바로 보입니다.
  function created(folder: NewFolder) {
    setAdded((list) => [...list, { space: shown, row: { key: folder.id, name: folder.name, count: 0 } }]);
    rememberNew(shown, folder);
    startTransition(() => {
      setPicked(folder.id);
      router.push(folderHref(folder.id));
    });
  }

  const shownRows =
    rows === null
      ? null
      : [
          ...rows,
          ...added
            .filter((a) => a.space === shown && !rows.some((row) => row.key === a.row.key))
            .map((a) => a.row),
        ];

  return (
    <aside className="hidden h-dvh flex-col border-r border-border md:flex">
      <div className="px-4 pt-3">
        <SpaceTabs space={shown} onSelect={select} />
      </div>
      {/* 소제목을 누르면 분류철 관리(만들기·이름 바꾸기·보관) 화면으로 갑니다. */}
      <Link
        href="/folders"
        aria-current={pathname.startsWith("/folders") ? "page" : undefined}
        className="mx-4 mt-4 mb-1 cursor-pointer self-start text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline aria-[current=page]:font-medium aria-[current=page]:text-foreground"
      >
        분류철
      </Link>
      {/* 탭을 바꾸는 동안에는 앞 탭의 분류철이므로 흐리게 둡니다. */}
      <nav
        aria-label="분류철 칸"
        aria-busy={switching}
        className={`min-h-0 flex-1 overflow-y-auto pb-2 transition-opacity duration-150 ${switching ? "pointer-events-none opacity-50" : ""}`}
      >
        {shownRows === null ? (
          <p className="px-4 py-2 text-[13px] text-danger">분류철을 불러오지 못했어요. 새로고침해 주세요.</p>
        ) : (
          shownRows.map((row) => {
            const selected = row.key === picked;
            return (
              <Link
                key={row.key}
                href={folderHref(row.key)}
                onClick={(event) => pick(event, row.key)}
                aria-current={selected ? "page" : undefined}
                className={`${ROW} ${selected ? "border-accent font-medium" : "border-transparent"}`}
              >
                <span className="min-w-0 flex-1 truncate">{row.name}</span>
                <span
                  className={`text-[13px] tabular-nums ${selected ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {row.count}
                </span>
              </Link>
            );
          })
        )}
        {shownRows !== null && !switching && (
          <NewFolderInline
            key={shown}
            space={shown}
            place="pane"
            layout="stack"
            onCreated={created}
            className={`${ROW} border-transparent text-accent`}
            openClassName="px-3 py-1.5"
          />
        )}
      </nav>
      <nav aria-label="다른 화면" className="border-t border-border py-2">
        <PaneLink href="/done" current={pathname.startsWith("/done")}>
          완료 목록
        </PaneLink>
        <PaneLink href="/settings" current={pathname.startsWith("/settings")}>
          설정
        </PaneLink>
        <PaneLink href="/archive" current={pathname.startsWith("/archive")}>
          보관함
        </PaneLink>
      </nav>
    </aside>
  );
}

function PaneLink({
  href,
  current,
  children,
}: {
  href: string;
  current: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`${ROW} ${current ? "border-accent font-medium" : "border-transparent"}`}
    >
      {children}
    </Link>
  );
}
