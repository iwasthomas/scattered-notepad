import { Suspense } from "react";
import { cookies } from "next/headers";
import { AppNav } from "@/components/app-nav";
import { FolderPane } from "@/components/folder-pane";
import { MainFrame } from "@/components/main-frame";
import { PendingSync } from "@/components/pending-sync";
import { SwipeNav } from "@/components/swipe-nav";
import { SpaceProvider } from "@/components/space-provider";
import { SPACE_COOKIE, toSpace } from "@/lib/space";

// 로그인 확인은 다시 하지 않습니다(로그인 확인은 proxy, 데이터 보호는 RLS).
// PC(md 이상)는 왼쪽 분류철 칸(176px)과 화면(남는 폭). 분류철 칸은 Suspense 안에서 따로 읽어 화면을 막지 않습니다.
// 휴대폰은 분류철 칸 없이 하단 5칸 메뉴. 회사/개인 탭 상태는 SpaceProvider 하나가 모든 화면에 줍니다.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);
  return (
    <SpaceProvider space={space}>
      <div className="md:grid md:h-dvh md:grid-cols-[176px_minmax(0,1fr)]">
        <Suspense fallback={<aside className="hidden border-r border-border md:block" />}>
          <FolderPane />
        </Suspense>
        <main className="min-w-0 pb-[calc(80px+env(safe-area-inset-bottom))] md:h-dvh md:overflow-y-auto md:pb-0">
          <MainFrame>{children}</MainFrame>
        </main>
        <AppNav />
        <PendingSync />
        <SwipeNav />
      </div>
    </SpaceProvider>
  );
}
