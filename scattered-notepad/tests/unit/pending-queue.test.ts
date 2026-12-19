// 파일 24: 전송 대기 목록. fake-indexeddb가 브라우저의 IndexedDB를 대신합니다.
import "fake-indexeddb/auto";
import { clear } from "idb-keyval";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { enqueue, flush, list, listedItems, pendingCount, type PendingMemo } from "../../src/lib/pending-queue";

const ok = async () => ({ ok: true as const });

beforeEach(async () => {
  await clear();
  vi.useRealTimers();
});

describe("pending-queue", () => {
  it("빈 본문은 넣지 않는다", async () => {
    await expect(enqueue({ space: "company", body: "  \n " })).rejects.toThrow();
    expect(await list()).toEqual([]);
  });

  it("list()는 createdAt 순서", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); // IndexedDB 내부 타이머는 그대로 둠
    vi.setSystemTime(new Date("2026-12-08T00:00:02Z"));
    await enqueue({ space: "company", body: "둘째" });
    vi.setSystemTime(new Date("2026-12-08T00:00:01Z"));
    await enqueue({ space: "personal", body: "첫째" });
    expect((await list()).map((m) => m.body)).toEqual(["첫째", "둘째"]);
  });

  it("성공한 항목은 지우고, 실패하거나 던진 항목은 남기며 나머지는 계속 보낸다", async () => {
    const a = await enqueue({ space: "company", body: "실패" });
    const b = await enqueue({ space: "company", body: "성공" });
    const c = await enqueue({ space: "company", body: "던짐" });
    const sent: string[] = [];

    await flush(async (item) => {
      sent.push(item.id);
      if (item.id === a.id) return { ok: false, error: "서버 오류" };
      if (item.id === c.id) throw new Error("네트워크 끊김");
      return { ok: true };
    });

    // 같은 밀리초에 넣은 항목끼리는 순서가 정해지지 않으므로 순서 없이 비교합니다(순서는 위 시험).
    expect(sent.sort()).toEqual([a.id, b.id, c.id].sort());
    expect((await list()).map((m) => m.id).sort()).toEqual([a.id, c.id].sort());
    expect(pendingCount.get()).toBe(2);

    await flush(ok); // 다음 flush에서 다시 보냄
    expect(await list()).toEqual([]);
    expect(pendingCount.get()).toBe(0);
  });

  it("flush가 도는 중에 enqueue한 항목은 사라지지 않고 같은 flush가 이어서 보낸다", async () => {
    await enqueue({ space: "company", body: "먼저" });
    const sent: string[] = [];
    let later: { id: string } | undefined;

    const first = flush(async (item: PendingMemo) => {
      sent.push(item.body);
      if (!later) {
        later = await enqueue({ space: "company", body: "나중" });
        void flush(ok); // 도는 중에 다시 불림(저장 버튼)
      }
      return { ok: true };
    });
    await first;

    expect(sent).toEqual(["먼저", "나중"]);
    expect(await list()).toEqual([]);
  });

  it("보낸 메모는 대기 수에서 빠지지만 목록용(listedItems)에는 서버 목록이 올 때까지 잠깐 남는다", async () => {
    const a = await enqueue({ space: "company", body: "보냄" });
    await flush(ok);
    expect(pendingCount.get()).toBe(0);
    expect(listedItems.get().map((m) => m.id)).toContain(a.id);
  });

  it("send가 실패하면 실패한 항목과 도는 중에 들어온 항목이 모두 남는다", async () => {
    await enqueue({ space: "company", body: "먼저" });
    let added = false;
    await flush(async () => {
      if (!added) {
        added = true;
        await enqueue({ space: "company", body: "나중" });
      }
      return { ok: false, error: "x" };
    });
    expect((await list()).map((m) => m.body).sort()).toEqual(["나중", "먼저"]);
    expect(pendingCount.get()).toBe(2);
  });
});
