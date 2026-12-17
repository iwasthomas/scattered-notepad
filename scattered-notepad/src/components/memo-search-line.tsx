"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// PC 목록 칸 맨 위의 검색 줄(MASTER 4절, 높이 53px). 찾으면 주소가 `/?q=`로 바뀌고 목록 칸에 결과가 나옵니다.
// 목록(서버에서 따로 읽음)을 기다리지 않고 먼저 그려서, 화면이 뜨자마자 Ctrl+K가 듣습니다.
export function MemoSearchLine({ query }: { query: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function search(value: string) {
    const q = value.trim();
    router.push(q ? `/?q=${encodeURIComponent(q)}` : "/");
  }

  return (
    <form
      role="search"
      className="flex h-[53px] shrink-0 items-center border-b border-border px-2"
      onSubmit={(event) => {
        event.preventDefault();
        search(input.current!.value);
      }}
    >
      <input
        ref={input}
        key={query}
        type="search"
        name="q"
        defaultValue={query}
        aria-label="메모 검색"
        placeholder="검색 (Ctrl+K)"
        onKeyDown={(event) => {
          if (event.key === "Escape" && query) search("");
        }}
        className="h-9 w-full min-w-0 bg-transparent px-2 text-sm placeholder:text-muted-foreground focus-visible:outline-offset-0"
      />
    </form>
  );
}
