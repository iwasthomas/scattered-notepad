"use server";

import { run } from "@/lib/actions/run";
import {
  createMemo,
  deleteArchivedMemo,
  moveMemo as moveMemoOp,
  setArchived as setArchivedOp,
  setCompleted as setCompletedOp,
  updateMemoBody as updateMemoBodyOp,
} from "@/lib/memo-ops";
import type { DoneState } from "@/lib/period";
import {
  archivedMemos,
  completedMemos,
  folderMemos,
  listFolders,
  spaceMemos,
  unclassifiedMemos,
  type DoneCursor,
  type DonePage,
  type FolderListItem,
  type MemoCursor,
  type MemoPage,
} from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { toSpace } from "@/lib/space";
import type { Result } from "@/lib/types";

// 전송 대기 목록의 flush()만 부릅니다.
export async function saveMemo(input: { id: string; space: string; body: string; folderId?: string | null }): Promise<Result> {
  return run((client) => createMemo(client, { ...input, space: toSpace(input.space) }));
}

export async function updateMemoBody(id: string, body: string): Promise<Result> {
  return run((client) => updateMemoBodyOp(client, id, body));
}

export async function setArchived(id: string, archived: boolean): Promise<Result> {
  return run((client) => setArchivedOp(client, id, archived));
}

export async function deleteMemoPermanently(id: string): Promise<Result> {
  return run((client) => deleteArchivedMemo(client, id));
}

// 완료 체크(done=true)와 취소(false). 할일 분류철 안의 메모만 됩니다.
export async function setCompleted(id: string, done: boolean): Promise<Result> {
  return run((client) => setCompletedOp(client, id, done));
}

export async function moveMemo(id: string, folderId: string | null): Promise<Result> {
  return run((client) => moveMemoOp(client, id, folderId));
}

type Loaded<T> = { ok: true; data: T } | { ok: false; error: string };

async function load<T>(read: (client: Awaited<ReturnType<typeof createClient>>) => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await read(await createClient()) };
  } catch (error) {
    return { ok: false, error: String(error) };
  }
}

// 목록의 "더 보기". 어떤 목록인지는 source로 고릅니다.
export type MemoSource =
  | { kind: "all"; space: string }
  | { kind: "archived"; space: string }
  | { kind: "folder"; folderId: string }
  | { kind: "unclassified"; space: string };

export async function moreMemos(source: MemoSource, cursor: MemoCursor): Promise<Loaded<MemoPage>> {
  return load((client) => {
    if (source.kind === "folder") return folderMemos(client, source.folderId, cursor);
    const space = toSpace(source.space);
    if (source.kind === "all") return spaceMemos(client, space, cursor);
    return source.kind === "archived" ? archivedMemos(client, space, cursor) : unclassifiedMemos(client, space, cursor);
  });
}

// 분류철 선택창이 열릴 때 그 탭의 보관하지 않은 분류철을 읽습니다.
export async function pickerFolders(space: string): Promise<Loaded<FolderListItem[]>> {
  return load(async (client) => (await listFolders(client, toSpace(space))).filter((f) => !f.archived_at));
}

// 완료 목록의 "더 보기".
export async function moreDone(state: DoneState, space: string, cursor: DoneCursor): Promise<Loaded<DonePage>> {
  return load((client) => completedMemos(client, state, toSpace(space), cursor));
}
