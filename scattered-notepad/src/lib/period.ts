// 완료 화면의 기간(design-system/pages/done.md). 날짜는 한국 날짜 "YYYY-MM-DD" 문자열로 다루고,
// 주는 월요일에 시작합니다(설계 "완료 목록"). 주소 상태: period(day·week·month, 없으면 week), date(기간 안의 아무 날).

export const PERIODS = ["day", "week", "month"] as const;
export type Period = (typeof PERIODS)[number];
export const PERIOD_LABEL: Record<Period, string> = { day: "일", week: "주", month: "월" };

// 기본은 주. 성공 기준이 "주간보고를 쓸 때 주간 완료 목록 참고"라서 가장 자주 볼 기간입니다.
export const DEFAULT_PERIOD: Period = "week";

// anchor는 항상 기간의 첫날입니다.
export type DoneState = { period: Period; anchor: string };

const kstDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// 오늘의 한국 날짜.
export function todayKst(now: Date = new Date()): string {
  return kstDate.format(now);
}

function toUtc(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && fromUtc(toUtc(value)) === value;
}

export function startOf(period: Period, date: string): string {
  const d = toUtc(date);
  if (period === "week") d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  if (period === "month") d.setUTCDate(1);
  return fromUtc(d);
}

// 앞뒤 기간의 첫날. step은 -1(이전) 또는 1(다음).
export function shift({ period, anchor }: DoneState, step: number): DoneState {
  const d = toUtc(anchor);
  if (period === "day") d.setUTCDate(d.getUTCDate() + step);
  if (period === "week") d.setUTCDate(d.getUTCDate() + 7 * step);
  if (period === "month") d.setUTCMonth(d.getUTCMonth() + step, 1);
  return { period, anchor: fromUtc(d) };
}

// 일·주·월을 바꿀 때: 지금 보는 기간에 오늘이 있으면 오늘이 든 기간으로, 아니면 보던 기간의 첫날이 든 기간으로.
export function switchPeriod(state: DoneState, period: Period, today: string): DoneState {
  const base = startOf(state.period, today) === state.anchor ? today : state.anchor;
  return { period, anchor: startOf(period, base) };
}

type Param = string | string[] | undefined;

function first(value: Param): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseDone(params: Record<string, Param>, today: string = todayKst()): DoneState {
  const raw = first(params.period);
  const period = PERIODS.find((p) => p === raw) ?? DEFAULT_PERIOD;
  const date = first(params.date);
  return { period, anchor: startOf(period, date && isDate(date) ? date : today) };
}

// 기본값(주, 오늘이 든 기간)은 주소에 적지 않습니다.
export function doneHref({ period, anchor }: DoneState, today: string = todayKst()): string {
  const params = new URLSearchParams();
  if (period !== DEFAULT_PERIOD) params.set("period", period);
  if (anchor !== startOf(period, today)) params.set("date", anchor);
  const text = params.toString();
  return text ? `/done?${text}` : "/done";
}

// 일 "12월 6일", 주 "12/1 ~ 12/7", 월 "2026년 12월".
export function periodLabel({ period, anchor }: DoneState): string {
  const [y, m, d] = anchor.split("-").map(Number);
  if (period === "day") return `${m}월 ${d}일`;
  if (period === "month") return `${y}년 ${m}월`;
  const end = toUtc(anchor);
  end.setUTCDate(end.getUTCDate() + 6);
  return `${m}/${d} ~ ${end.getUTCMonth() + 1}/${end.getUTCDate()}`;
}
