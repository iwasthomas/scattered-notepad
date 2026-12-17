import { describe, expect, it } from "vitest";
import { keepaliveStatus } from "../../src/lib/keepalive-status";

const now = new Date("2026-12-13T00:00:00Z");

describe("keepaliveStatus", () => {
  it("48시간까지는 정상", () => {
    expect(keepaliveStatus("2026-12-11T00:00:00Z", now)).toEqual({ warn: false, message: "정상" });
  });

  it("48시간을 넘기면 경고", () => {
    expect(keepaliveStatus("2026-12-10T23:00:00Z", now)).toEqual({
      warn: true,
      message: "49시간 동안 기록이 없어요",
    });
  });

  it("기록이 없으면 경고", () => {
    expect(keepaliveStatus(null, now)).toEqual({ warn: true, message: "아직 기록이 없어요" });
  });
});
