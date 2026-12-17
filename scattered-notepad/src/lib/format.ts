// 날짜 표시. 서버(UTC)와 브라우저 어디서 그려도 한국 시간으로 같게 나오도록 시간대를 고정합니다.
const parts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function kst(date: Date) {
  const p = Object.fromEntries(parts.formatToParts(date).map((x) => [x.type, x.value]));
  return { year: +p.year, month: +p.month, day: +p.day, hour: p.hour, minute: p.minute };
}

// 메모 날짜: "12월 8일". 올해(한국 시간)가 아니면 "2025년 12월 8일".
export function formatDay(iso: string, now: Date = new Date()): string {
  const d = kst(new Date(iso));
  const day = `${d.month}월 ${d.day}일`;
  return d.year === kst(now).year ? day : `${d.year}년 ${day}`;
}

// 설정 화면의 시각: "2026-12-08 21:42"
export function formatDateTime(iso: string): string {
  const d = kst(new Date(iso));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.year}-${pad(d.month)}-${pad(d.day)} ${d.hour}:${d.minute}`;
}

// 방치 일수: 저장한 날부터 오늘까지 한국 날짜로 며칠 지났는지. 오늘 저장했으면 0.
export function daysSince(iso: string, now: Date = new Date()): number {
  const day = (date: Date) => {
    const d = kst(date);
    return Date.UTC(d.year, d.month - 1, d.day);
  };
  return Math.round((day(now) - day(new Date(iso))) / 86_400_000);
}

// 완료 목록의 날짜: "12/5"(한국 시간).
export function formatMonthDay(iso: string): string {
  const d = kst(new Date(iso));
  return `${d.month}/${d.day}`;
}

// 입력 화면 목록 칸의 시각(MASTER 4절): 오늘(한국 시간)이면 "09:12", 그 전이면 "12/11".
export function formatListTime(iso: string, now: Date = new Date()): string {
  const d = kst(new Date(iso));
  const today = kst(now);
  const same = d.year === today.year && d.month === today.month && d.day === today.day;
  return same ? `${d.hour}:${d.minute}` : `${d.month}/${d.day}`;
}
