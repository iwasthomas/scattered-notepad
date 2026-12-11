import { describe, expect, it } from "vitest";
import { doneHref, parseDone, periodLabel, shift, startOf, switchPeriod, todayKst } from "../../src/lib/period";

const TODAY = "2026-12-11"; // 금요일

describe("todayKst", () => {
  it("UTC로는 전날이어도 한국 날짜를 쓴다", () => {
    expect(todayKst(new Date("2026-12-10T15:00:00Z"))).toBe("2026-12-11");
    expect(todayKst(new Date("2026-12-10T14:59:59Z"))).toBe("2026-12-10");
  });
});

describe("startOf", () => {
  it("주는 월요일에 시작한다", () => {
    expect(startOf("week", "2026-12-11")).toBe("2026-12-07");
    expect(startOf("week", "2026-12-07")).toBe("2026-12-07");
    expect(startOf("week", "2026-12-13")).toBe("2026-12-07"); // 일요일
    expect(startOf("week", "2027-01-01")).toBe("2026-12-28");
  });

  it("월은 1일, 일은 그날", () => {
    expect(startOf("month", "2026-03-31")).toBe("2026-03-01");
    expect(startOf("day", "2026-03-31")).toBe("2026-03-31");
  });
});

describe("shift", () => {
  it("앞뒤 기간의 첫날로 간다", () => {
    expect(shift({ period: "day", anchor: "2026-03-01" }, -1)).toEqual({ period: "day", anchor: "2026-02-28" });
    expect(shift({ period: "week", anchor: "2026-12-28" }, 1)).toEqual({ period: "week", anchor: "2027-01-04" });
    expect(shift({ period: "month", anchor: "2026-01-01" }, -1)).toEqual({ period: "month", anchor: "2025-12-01" });
    expect(shift({ period: "month", anchor: "2026-03-01" }, 1)).toEqual({ period: "month", anchor: "2026-04-01" });
  });
});

describe("switchPeriod", () => {
  it("보는 기간에 오늘이 있으면 오늘이 든 기간으로 간다", () => {
    expect(switchPeriod({ period: "month", anchor: "2026-12-01" }, "day", TODAY)).toEqual({
      period: "day",
      anchor: "2026-12-11",
    });
    expect(switchPeriod({ period: "week", anchor: "2026-12-07" }, "month", TODAY)).toEqual({
      period: "month",
      anchor: "2026-12-01",
    });
  });

  it("지난 기간을 보고 있으면 그 기간의 첫날이 든 기간으로 간다", () => {
    expect(switchPeriod({ period: "week", anchor: "2026-11-30" }, "day", TODAY)).toEqual({
      period: "day",
      anchor: "2026-11-30",
    });
    expect(switchPeriod({ period: "week", anchor: "2026-11-30" }, "month", TODAY)).toEqual({
      period: "month",
      anchor: "2026-11-01",
    });
  });
});

describe("parseDone", () => {
  it("아무것도 없으면 이번 주", () => {
    expect(parseDone({}, TODAY)).toEqual({ period: "week", anchor: "2026-12-07" });
  });

  it("기간과 날짜를 읽고 첫날로 맞춘다", () => {
    expect(parseDone({ period: "month", date: "2026-03-15" }, TODAY)).toEqual({ period: "month", anchor: "2026-03-01" });
    expect(parseDone({ period: ["day", "week"], date: "2026-03-15" }, TODAY)).toEqual({
      period: "day",
      anchor: "2026-03-15",
    });
  });

  it("모르는 기간과 없는 날짜는 기본값으로 본다", () => {
    expect(parseDone({ period: "year", date: "2026-02-30" }, TODAY)).toEqual({ period: "week", anchor: "2026-12-07" });
    expect(parseDone({ date: "12/1" }, TODAY)).toEqual({ period: "week", anchor: "2026-12-07" });
  });
});

describe("doneHref", () => {
  it("기본값은 주소에 적지 않는다", () => {
    expect(doneHref({ period: "week", anchor: "2026-12-07" }, TODAY)).toBe("/done");
    expect(doneHref({ period: "day", anchor: "2026-12-11" }, TODAY)).toBe("/done?period=day");
  });

  it("다른 기간은 날짜를 담고, 다시 읽으면 같은 상태가 된다", () => {
    const state = { period: "month" as const, anchor: "2026-03-01" };
    const href = doneHref(state, TODAY);
    expect(href).toBe("/done?period=month&date=2026-03-01");
    expect(parseDone(Object.fromEntries(new URL(href, "http://x").searchParams), TODAY)).toEqual(state);
  });
});

describe("periodLabel", () => {
  it("일·주·월 표시", () => {
    expect(periodLabel({ period: "day", anchor: "2026-12-06" })).toBe("12월 6일");
    expect(periodLabel({ period: "week", anchor: "2026-12-01" })).toBe("12/1 ~ 12/7");
    expect(periodLabel({ period: "week", anchor: "2026-12-28" })).toBe("12/28 ~ 1/3");
    expect(periodLabel({ period: "month", anchor: "2026-12-01" })).toBe("2026년 12월");
  });
});
