// 검색 화면의 주소 상태.
import { describe, expect, it } from "vitest";
import { parseSearch, searchHref } from "../../src/lib/search";

describe("parseSearch", () => {
  it("아무것도 없으면 빈 검색어, 현재 탭, 보관 포함", () => {
    expect(parseSearch({})).toEqual({ q: "", all: false, archived: true });
  });

  it("검색어 앞뒤 공백을 지우고, 필터를 읽는다", () => {
    expect(parseSearch({ q: "  리포트 클립 ", scope: "all", archived: "0" })).toEqual({
      q: "리포트 클립",
      all: true,
      archived: false,
    });
  });

  it("같은 이름이 여러 번 오면 첫 값을 쓴다", () => {
    expect(parseSearch({ q: ["가", "나"], scope: ["x", "all"] })).toEqual({ q: "가", all: false, archived: true });
  });

  it("모르는 값은 기본값으로 본다", () => {
    expect(parseSearch({ scope: "company", archived: "1" })).toEqual({ q: "", all: false, archived: true });
  });
});

describe("searchHref", () => {
  it("기본값은 주소에 적지 않는다", () => {
    expect(searchHref({ q: "", all: false, archived: true })).toBe("/search");
    expect(searchHref({ q: "  ", all: false, archived: true })).toBe("/search");
  });

  it("검색어와 필터를 주소에 담고, 다시 읽으면 같은 상태가 된다", () => {
    const state = { q: "50% 할인_건", all: true, archived: false };
    const href = searchHref(state);
    expect(href).toBe("/search?q=50%25+%ED%95%A0%EC%9D%B8_%EA%B1%B4&scope=all&archived=0");
    const params = Object.fromEntries(new URL(href, "http://x").searchParams);
    expect(parseSearch(params)).toEqual(state);
  });
});
