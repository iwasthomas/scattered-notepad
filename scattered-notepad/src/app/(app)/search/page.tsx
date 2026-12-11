import { Suspense } from "react";
import { cookies } from "next/headers";
import { SearchResults } from "@/components/search-results";
import { SearchScreen } from "@/components/search-screen";
import { PageTitle } from "@/components/ui/page-title";
import { searchMemos } from "@/lib/queries";
import { parseSearch, type SearchState } from "@/lib/search";
import { SPACE_COOKIE, toSpace, type Space } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";

type Params = Record<string, string | string[] | undefined>;

// 검색(design-system/pages/search.md). 기본은 현재 탭(쿠키 space)과 보관 포함이고,
// "전체" 칩이면 두 탭을 함께 찾습니다(설계 J8). 검색어가 없으면 결과를 그리지 않습니다.
export default async function SearchPage({ searchParams }: { searchParams: Promise<Params> }) {
  const state = parseSearch(await searchParams);
  const space = toSpace((await cookies()).get(SPACE_COOKIE)?.value);

  return (
    <>
      <PageTitle>검색</PageTitle>
      <SearchScreen state={state}>
        {state.q && (
          <Suspense fallback={<p className="text-sm text-muted-foreground">찾는 중…</p>}>
            <Results state={state} space={space} />
          </Suspense>
        )}
      </SearchScreen>
    </>
  );
}

async function Results({ state, space }: { state: SearchState; space: Space }) {
  let result;
  try {
    result = await searchMemos(await createClient(), state.q, state.all ? null : space, state.archived);
  } catch {
    return (
      <p id="search-error" className="text-sm text-danger">
        검색하지 못했습니다. 연결을 확인하고 다시 해 보세요.
      </p>
    );
  }
  return <SearchResults items={result.items} limited={result.limited} />;
}
