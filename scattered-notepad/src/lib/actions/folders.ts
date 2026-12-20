"use server";

import { run } from "@/lib/actions/run";
import {
  countFolderMemos,
  createFolder as createFolderOp,
  deleteFolderMovingMemos as deleteMovingOp,
  deleteFolderPermanently as deleteFolderOp,
  renameFolder as renameFolderOp,
  setFolderArchived as setFolderArchivedOp,
} from "@/lib/folder-ops";
import { toSpace } from "@/lib/space";
import { createClient } from "@/lib/supabase/server";
import type { CreatedFolder, Result } from "@/lib/types";

export async function createFolder(space: string, name: string, isTodo: boolean): Promise<CreatedFolder> {
  return run((client) => createFolderOp(client, toSpace(space), name, isTodo));
}

export async function renameFolder(id: string, name: string): Promise<Result> {
  return run((client) => renameFolderOp(client, id, name));
}

export async function setFolderArchived(id: string, archived: boolean): Promise<Result> {
  return run((client) => setFolderArchivedOp(client, id, archived));
}

export async function deleteFolderPermanently(id: string): Promise<Result> {
  return run((client) => deleteFolderOp(client, id));
}

export async function deleteFolderMovingMemos(id: string): Promise<Result> {
  return run((client) => deleteMovingOp(client, id));
}

// 삭제 확인에 보여 줄 메모 개수(보관한 것 포함).
export async function folderMemoCount(id: string): Promise<{ ok: true; data: number } | { ok: false }> {
  try {
    return { ok: true, data: await countFolderMemos(await createClient(), id) };
  } catch {
    return { ok: false };
  }
}
