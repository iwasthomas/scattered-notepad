// 검색 화면의 주소 상태(design-system/pages/search.md). 검색어와 필터를 주소에 두어
// 새로고침·뒤로 가기에도 같은 결과를 다시 보여 줍니다. 기본값은 주소에 적지 않습니다.
//   q: 검색어, scope=all: 전체 탭(없으면 현재 탭), archived=0: 보관 제외(없으면 보관 포함)

// search_memos가 돌려주는 최대 건수. 이만큼 나오면 "검색어를 더 구체적으로" 안내를 보여 줍니다(설계 J6).
export const SEARCH_LIMIT = 200;

export type SearchState = { q: string; all: boolean; archived: boolean };

type Param = string | string[] | undefined;

function first(value: Param): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseSearch(params: Record<string, Param>): SearchState {
  return {
    q: (first(params.q) ?? "").trim(),
    all: first(params.scope) === "all",
    archived: first(params.archived) !== "0",
  };
}

export function searchHref({ q, all, archived }: SearchState): string {
  const params = new URLSearchParams();
  const query = q.trim();
  if (query) params.set("q", query);
  if (all) params.set("scope", "all");
  if (!archived) params.set("archived", "0");
  const text = params.toString();
  return text ? `/search?${text}` : "/search";
}
