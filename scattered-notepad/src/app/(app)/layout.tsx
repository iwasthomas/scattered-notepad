import { AppNav } from "@/components/app-nav";
import { PendingSync } from "@/components/pending-sync";

// DB를 조회하지 않고 로그인 확인도 다시 하지 않습니다(로그인 확인은 proxy, 데이터 보호는 RLS).
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <AppNav />
      <main className="mx-auto w-full max-w-xl px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-8">
        {children}
      </main>
      <PendingSync />
    </div>
  );
}
