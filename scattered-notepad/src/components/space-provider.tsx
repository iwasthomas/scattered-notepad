"use client";

import { useRouter } from "next/navigation";
import { createContext, startTransition, use, useOptimistic, type ReactNode } from "react";
import { setSpace } from "@/lib/actions/space";
import type { Space } from "@/lib/space";

// 회사/개인 탭 상태를 공통 레이아웃에 하나만 둡니다. PC 분류철 칸의 탭과 화면 안 탭(휴대폰)이 같은 값을 읽어,
// 어느 쪽에서 바꿔도 쓰기 칸이 바로 새 탭으로 바뀝니다(서버 응답 전에 Enter를 눌러도 앞 탭에 저장되지 않음).
// shown은 누른 즉시 바뀌는 값, space는 서버(쿠키)가 확인한 값. 둘이 다르면 전환 중입니다.
type SpaceState = { space: Space; shown: Space; switching: boolean; select: (next: Space) => void };

const SpaceContext = createContext<SpaceState | null>(null);

export function SpaceProvider({ space, children }: { space: Space; children: ReactNode }) {
  const router = useRouter();
  const [shown, setShown] = useOptimistic(space);

  function select(next: Space) {
    startTransition(async () => {
      setShown(next);
      await setSpace(next);
      // 앞 탭의 분류철·검색어를 고른 채로 남지 않게 입력 화면은 "전체"로 돌립니다.
      if (window.location.pathname === "/" && window.location.search) router.replace("/");
    });
  }

  return <SpaceContext value={{ space, shown, switching: shown !== space, select }}>{children}</SpaceContext>;
}

export function useSpace(): SpaceState {
  const state = use(SpaceContext);
  if (!state) throw new Error("SpaceProvider 밖에서 useSpace를 불렀습니다.");
  return state;
}
