"use server";

import { run } from "@/lib/actions/run";
import {
  createFolder as createFolderOp,
  deleteFolderPermanently as deleteFolderOp,
  renameFolder as renameFolderOp,
  setFolderArchived as setFolderArchivedOp,
} from "@/lib/folder-ops";
import { toSpace } from "@/lib/space";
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
