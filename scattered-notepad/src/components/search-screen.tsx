"use client";

import { useRouter } from "next/navigation";
import { useRef, useTransition, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { searchHref, type SearchState } from "@/lib/search";

// 검색창과 필터 칩(design-system/pages/search.md). 입력하면서 찾지 않고, 제출할 때(검색 버튼·Enter) 찾습니다.
// 검색어와 필터는 주소에 두고 결과는 서버가 그립니다. 새 결과가 올 때까지 지금 결과를 흐리게 둡니다.
export function SearchScreen({ state, children }: { state: SearchState; children: ReactNode }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  function go(next: SearchState) {
    startTransition(() => router.push(searchHref(next)));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    input.current?.blur(); // 모바일 키보드를 내려 결과가 보이게 합니다.
    go({ ...state, q: input.current?.value ?? "" });
  }

  // 칩을 바꾸면 입력창에 적힌 검색어로 바로 다시 찾습니다.
  function filter(change: Partial<SearchState>) {
    go({ ...state, q: input.current?.value ?? state.q, ...change });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <form role="search" onSubmit={submit} className="flex gap-2">
          <label htmlFor="search-query" className="sr-only">
            검색어
          </label>
          <input
            ref={input}
            key={state.q}
            id="search-query"
            type="search"
            name="q"
            defaultValue={state.q}
            enterKeyHint="search"
            autoComplete="off"
            placeholder="검색어"
            className="min-h-11 min-w-0 flex-1 rounded-[var(--radius-card)] border border-border-strong bg-surface px-3 text-base placeholder:text-subtle"
          />
          <Button type="submit">{pending ? "검색 중…" : "검색"}</Button>
        </form>
        <div role="group" aria-label="검색 필터" className="flex flex-wrap gap-2">
          <Chip pressed={!state.all} onClick={() => state.all && filter({ all: false })}>
            현재 탭
          </Chip>
          <Chip pressed={state.all} onClick={() => !state.all && filter({ all: true })}>
            전체
          </Chip>
          <Chip pressed={state.archived} onClick={() => filter({ archived: !state.archived })}>
            보관 포함
          </Chip>
        </div>
      </div>
      <div aria-busy={pending} className={`transition-opacity duration-150 ${pending ? "opacity-50" : ""}`}>
        {children}
      </div>
    </div>
  );
}

// 알약 칩(MASTER 4절). 선택은 굵은 글씨 + 진한 테두리, 채움은 쓰지 않습니다. 눌리는 영역은 44px로 넓힙니다.
function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`relative inline-flex h-8 cursor-pointer items-center rounded-full border bg-surface px-3 text-sm transition-colors duration-150 ease-out before:absolute before:-inset-y-1.5 before:inset-x-0 ${
        pressed ? "border-border-strong font-medium text-foreground" : "border-border text-muted-foreground hover:border-border-strong hover:bg-surface-raised"
      }`}
    >
      {children}
    </button>
  );
}
