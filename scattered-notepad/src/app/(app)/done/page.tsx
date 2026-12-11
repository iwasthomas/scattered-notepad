import { Suspense } from "react";
import { cookies } from "next/headers";
import { DoneList } from "@/components/done-list";
import { DoneScreen } from "@/components/done-screen";
import { SpaceScreen } from "@/components/space-screen";
import { PageTitle } from "@/components/ui/page-title";
import { parseDone, type DoneState } from "@/lib/period";
import { completedMemos } from "@/lib/queries";
import { SPACE_COOKIE, toSpace, type Space } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";

type Params = Record<string, string | string[] | undefined>;

// 완료(design-system/pages/done.md). 현재 탭(쿠키 space)에서 고른 기간(KST, 주는 월요일 시작)에
// 완료한 메모를 최신순으로 보여 줍니다(설계 "완료 목록", J8).
export default async function DonePage({ searchParams }: { searchParams: Promise<Params> }) {
  const state = parseDone(await searchParams);
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);

  return (
    <>
      <PageTitle>완료</PageTitle>
      <SpaceScreen space={space}>
        <DoneScreen state={state}>
          <Suspense fallback={<p className="text-sm text-muted-foreground">불러오는 중…</p>}>
            <Done state={state} space={space} />
          </Suspense>
        </DoneScreen>
      </SpaceScreen>
    </>
  );
}

async function Done({ state, space }: { state: DoneState; space: Space }) {
  let page;
  try {
    page = await completedMemos(await createClient(), state, space);
  } catch {
    return (
      <p id="done-error" className="text-sm text-danger">
        완료 목록을 불러오지 못했습니다. 새로고침해 보세요.
      </p>
    );
  }
  return <DoneList key={`${space}-${state.period}-${state.anchor}`} state={state} space={space} first={page} />;
}
