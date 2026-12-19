// 전송 대기(임시 저장) 목록. 저장 버튼은 여기에 먼저 쓰고, 서버로 보내는 곳은 flush() 하나뿐입니다.
// 항목마다 IndexedDB 키(pending:<id>)를 따로 두어 enqueue와 remove가 서로 다른 키만 건드립니다.
// 배열 하나에 모으면 remove가 읽고 다시 쓰는 사이에 새 enqueue가 지워질 수 있습니다.
import { del, entries, set } from "idb-keyval";
import type { Space } from "./space";
import type { Result } from "./types";

export type PendingMemo = { id: string; space: Space; body: string; folderId?: string | null; createdAt: string };

const PREFIX = "pending:";

// 대기 항목을 화면 여러 곳이 같은 값으로 보도록 모듈 하나에 둡니다(useSyncExternalStore용).
// 저장을 누르면 서버 응답 전에 최근 메모 맨 위에 바로 보여 주는 데 씁니다.
let items: PendingMemo[] = [];
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const pendingCount = { subscribe, get: () => items.length };
export const pendingItems = { subscribe, get: () => items };

// 목록에 얹어 보여 줄 메모: 전송 대기 + 방금 보낸 메모. 보낸 메모는 대기 목록에서 바로 빠지지만,
// 서버의 새 목록은 그보다 늦게 도착해서 그 사이 행이 잠깐 사라졌다 다시 나타났습니다(2026-12-20 측정, 16~50ms).
// 그래서 보낸 뒤 KEEP_MS 동안 더 얹어 두고, 화면(memo-column.tsx)은 서버 목록에 같은 id가 오면 이쪽을 뺍니다.
const KEEP_MS = 10_000;
let recent: PendingMemo[] = [];
let listed: PendingMemo[] = [];
export const listedItems = { subscribe, get: () => listed };

function notify() {
  const waiting = new Set(items.map((item) => item.id));
  listed = [...recent.filter((item) => !waiting.has(item.id)), ...items].sort((a, b) =>
    a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0,
  );
  listeners.forEach((listener) => listener());
}

function keepRecent(item: PendingMemo) {
  recent = [...recent.filter((r) => r.id !== item.id), item];
  setTimeout(() => {
    recent = recent.filter((r) => r.id !== item.id);
    notify();
  }, KEEP_MS);
}

async function refreshCount() {
  items = await list();
  notify();
}

export async function enqueue(input: { space: Space; body: string; folderId?: string | null }): Promise<{ id: string }> {
  if (input.body.trim() === "") throw new Error("메모가 비어 있어요");
  const item: PendingMemo = {
    id: crypto.randomUUID(),
    space: input.space,
    body: input.body,
    folderId: input.folderId ?? null,
    createdAt: new Date().toISOString(),
  };
  await set(PREFIX + item.id, item);
  await refreshCount();
  return { id: item.id };
}

export async function list(): Promise<PendingMemo[]> {
  const all = await entries<IDBValidKey, PendingMemo>();
  return all
    .filter(([key]) => typeof key === "string" && key.startsWith(PREFIX))
    .map(([, item]) => item)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
}

export async function remove(id: string) {
  await del(PREFIX + id);
  await refreshCount();
}

let running: Promise<void> | null = null;
let again = false;

// 오래된 순으로 보내고 성공한 것만 지웁니다. 한 건이 실패해도(던져도) 나머지는 계속 보냅니다.
// 실패한 항목은 남아서 다음 flush에서 다시 보냅니다. 같은 항목이 두 번 가도 서버가 무시합니다.
// 도는 중에 다시 불리면 끝난 뒤 한 번 더 돌아, 그사이 들어온 항목도 보냅니다.
export function flush(send: (item: PendingMemo) => Promise<Result>): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        for (const item of await list()) {
          let result: Result;
          try {
            result = await send(item);
          } catch (error) {
            result = { ok: false, error: String(error) };
          }
          if (result.ok) {
            keepRecent(item);
            await remove(item.id);
          }
        }
      } while (again);
    } finally {
      running = null;
      await refreshCount();
    }
  })();
  return running;
}
