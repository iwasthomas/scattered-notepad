// 파일 24: 날짜를 한국 시간으로 표시.
import { describe, expect, it } from "vitest";
import { daysSince, formatDateTime, formatDay, formatListTime } from "../../src/lib/format";

const now = new Date("2026-12-08T03:00:00Z");

describe("format", () => {
  it("UTC 15시 이후는 한국 날짜로 다음 날", () => {
    expect(formatDay("2026-12-07T14:59:59Z", now)).toBe("12월 7일");
    expect(formatDay("2026-12-07T15:00:00Z", now)).toBe("12월 8일");
  });

  it("올해가 아니면 연도를 붙인다(한국 시간 기준)", () => {
    expect(formatDay("2025-12-31T14:59:59Z", now)).toBe("2025년 12월 31일");
    expect(formatDay("2025-12-31T15:00:00Z", now)).toBe("1월 1일");
  });

  it("시각은 한국 시간 24시간제", () => {
    expect(formatDateTime("2026-12-08T12:42:39.670296+00:00")).toBe("2026-12-08 21:42");
    expect(formatDateTime("2026-12-07T15:05:00Z")).toBe("2026-12-08 00:05");
  });

  it("방치 일수는 한국 날짜 기준", () => {
    expect(daysSince("2026-12-07T15:00:00Z", now)).toBe(0); // 12월 8일 00:00 KST
    expect(daysSince("2026-12-07T14:59:59Z", now)).toBe(1); // 12월 7일 23:59 KST
    expect(daysSince("2026-11-08T03:00:00Z", now)).toBe(30);
  });

  it("목록 칸 시각은 오늘(한국 날짜)이면 시:분, 그 전이면 월/일", () => {
    expect(formatListTime("2026-12-07T15:00:00Z", now)).toBe("00:00"); // 12월 8일 00:00 KST
    expect(formatListTime("2026-12-08T00:12:00Z", now)).toBe("09:12");
    expect(formatListTime("2026-12-07T14:59:59Z", now)).toBe("12/7");
  });
});
