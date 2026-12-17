"use client";

import { usePathname } from "next/navigation";

// 입력 화면(`/`)은 목록 칸·쓰기 칸이 넓이를 다 쓰고, 나머지 단독 화면은 가운데 한 열(36rem)로 둡니다.
export function MainFrame({ children }: { children: React.ReactNode }) {
  if (usePathname() === "/") return children;
  return <div className="mx-auto w-full max-w-xl px-4 md:pb-8">{children}</div>;
}
