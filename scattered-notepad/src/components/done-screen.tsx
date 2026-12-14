"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { doneHref, PERIOD_LABEL, PERIODS, periodLabel, shift, switchPeriod, todayKst, type DoneState } from "@/lib/period";

// 완료 화면의 기간 전환(design-system/pages/done.md): 일·주·월 세그먼트와 "‹ 이전 · 기간 · 다음 ›".
// 기간은 주소에 두고 목록은 서버가 그립니다. 새 목록이 올 때까지 지금 목록을 흐리게 둡니다.
export function DoneScreen({ state, children }: { state: DoneState; children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function go(next: DoneState) {
    startTransition(() => router.push(doneHref(next, todayKst())));
  }

  const arrow = "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-surface-sunken";

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div role="group" aria-label="기간 단위" className="flex rounded-full bg-surface-sunken p-1">
          {PERIODS.map((period) => {
            const selected = period === state.period;
            return (
              <button
                key={period}
                type="button"
                aria-pressed={selected}
                onClick={() => !selected && go(switchPeriod(state, period, todayKst()))}
                className={`min-h-11 flex-1 cursor-pointer rounded-full transition-colors duration-150 ease-out ${
                  selected ? "bg-surface font-medium text-foreground" : "text-muted-foreground hover:bg-surface-raised"
                }`}
              >
                {PERIOD_LABEL[period]}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="이전 기간" onClick={() => go(shift(state, -1))} className={arrow}>
            <ChevronLeft aria-hidden="true" size={20} strokeWidth={1.75} />
          </button>
          <p id="done-period" aria-live="polite" className="font-medium">
            {periodLabel(state)}
          </p>
          <button type="button" aria-label="다음 기간" onClick={() => go(shift(state, 1))} className={arrow}>
            <ChevronRight aria-hidden="true" size={20} strokeWidth={1.75} />
          </button>
        </div>
      </div>
      <div aria-busy={pending} className={`transition-opacity duration-150 ${pending ? "opacity-50" : ""}`}>
        {children}
      </div>
    </div>
  );
}
