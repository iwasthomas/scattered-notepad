// RLS·권한·트리거·제약 시험. 브라우저 없이 supabase-js로 직접 호출합니다.
// 설계 Verification Plan ①②③⑧⑨⑩⑪. 이 파일이 실패하면 나머지 e2e는 실행되지 않습니다.
// 만드는 행은 모두 "[e2e]"로 시작하고, 정리는 시험 계정으로 로그인한 상태에서 그 행만 지웁니다.
import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { deleteArchivedMemo } from "../../src/lib/memo-ops";
import { cleanup as cleanupRows, env, newClient, PREFIX } from "./helpers/supabase";

const PERMISSION_DENIED = "42501";

const anon = newClient();
const user = newClient();
let userId = "";

const cleanup = () => cleanupRows(user);

async function insertFolder(name: string, isTodo = false) {
  const { data, error } = await user
    .from("folders")
    .insert({ user_id: userId, space: "company", name: `${PREFIX} ${name}`, is_todo: isTodo })
    .select("id")
    .single();
  expect(error).toBeNull();
  return data!.id;
}

async function insertMemo(body: string, folderId: string | null = null) {
  const id = randomUUID();
  const { error } = await user
    .from("memos")
    .insert({ id, user_id: userId, space: "company", folder_id: folderId, body: `${PREFIX} ${body}` });
  expect(error).toBeNull();
  return id;
}

test.beforeAll(async () => {
  const { data, error } = await user.auth.signInWithPassword({
    email: env("E2E_USER_EMAIL"),
    password: env("E2E_USER_PASSWORD"),
  });
  expect(error).toBeNull();
  userId = data.user!.id;
  await cleanup(); // 이전 실행이 남긴 행
});

test.afterAll(async () => {
  await cleanup();
  await user.auth.signOut();
});

test("① 로그인하지 않은 anon은 세 테이블을 읽고 쓸 수 없다", async () => {
  for (const table of ["folders", "memos", "classification_events"] as const) {
    const read = await anon.from(table).select("id").limit(1);
    expect(read.error?.code, `${table} select`).toBe(PERMISSION_DENIED);

    const del = await anon.from(table).delete().eq("id", randomUUID());
    expect(del.error?.code, `${table} delete`).toBe(PERMISSION_DENIED);
  }

  const folder = await anon
    .from("folders")
    .insert({ user_id: randomUUID(), space: "company", name: `${PREFIX} anon` });
  expect(folder.error?.code).toBe(PERMISSION_DENIED);

  const memo = await anon
    .from("memos")
    .insert({ id: randomUUID(), user_id: randomUUID(), space: "company", body: `${PREFIX} anon` });
  expect(memo.error?.code).toBe(PERMISSION_DENIED);

  const update = await anon.from("memos").update({ body: `${PREFIX} anon` }).eq("id", randomUUID());
  expect(update.error?.code).toBe(PERMISSION_DENIED);
});

test("② 시험 계정이 필터 없이 조회하면 자기 메모만 보인다", async () => {
  await insertMemo("② 내 메모");
  const { data, error } = await user.from("memos").select("user_id");
  expect(error).toBeNull();
  expect(data!.length).toBeGreaterThan(0);
  expect(data!.every((row) => row.user_id === userId)).toBe(true);
});

test("③ 다른 user_id로 쓰기는 거부된다", async () => {
  const other = randomUUID();

  const memo = await user
    .from("memos")
    .insert({ id: randomUUID(), user_id: other, space: "company", body: `${PREFIX} ③ 남의 메모` });
  expect(memo.error?.code).toBe(PERMISSION_DENIED);

  const folder = await user
    .from("folders")
    .insert({ user_id: other, space: "company", name: `${PREFIX} ③ 남의 분류철` });
  expect(folder.error?.code).toBe(PERMISSION_DENIED);

  const mine = await insertMemo("③ 주인 바꾸기");
  const move = await user.from("memos").update({ user_id: other }).eq("id", mine);
  expect(move.error?.code).toBe(PERMISSION_DENIED);
});

test("⑧ 보관하지 않은 메모는 영구 삭제가 거부되고, 보관한 메모는 지워진다", async () => {
  // 서버 액션 deleteMemoPermanently는 이 함수를 부르기만 합니다(설계 J10).
  const memoId = await insertMemo("⑧ 영구 삭제");
  const count = async () => {
    const { count, error } = await user.from("memos").select("id", { count: "exact", head: true }).eq("id", memoId);
    expect(error).toBeNull();
    return count;
  };

  expect(await deleteArchivedMemo(user, memoId)).toEqual({
    ok: false,
    error: "보관한 메모만 영구 삭제할 수 있습니다.",
  });
  expect(await count()).toBe(1);

  const archived = await user.from("memos").update({ archived_at: new Date().toISOString() }).eq("id", memoId);
  expect(archived.error).toBeNull();
  expect(await deleteArchivedMemo(user, memoId)).toEqual({ ok: true });
  expect(await count()).toBe(0);
});

test("⑨ 분류철을 바꾸면 분류 이력이 한 줄 생기고, 같은 분류철로 다시 저장하면 생기지 않는다", async () => {
  const from = await insertFolder("⑨ 처음");
  const to = await insertFolder("⑨ 옮길 곳");
  const memoId = await insertMemo("⑨ 옮길 메모", from);

  const events = async () => {
    const { data, error } = await user
      .from("classification_events")
      .select("from_folder_id, to_folder_id")
      .eq("memo_id", memoId);
    expect(error).toBeNull();
    return data!;
  };

  expect(await events()).toHaveLength(0); // insert에서는 기록하지 않음

  const moved = await user.from("memos").update({ folder_id: to }).eq("id", memoId);
  expect(moved.error).toBeNull();
  expect(await events()).toEqual([{ from_folder_id: from, to_folder_id: to }]);

  const same = await user.from("memos").update({ folder_id: to }).eq("id", memoId);
  expect(same.error).toBeNull();
  expect(await events()).toHaveLength(1);
});

test("⑩ anon의 keepalive()는 상태를 기록하고, anon이 system_status에 직접 쓰면 거부된다", async () => {
  const rpc = await anon.rpc("keepalive");
  expect(rpc.error).toBeNull();
  expect(rpc.data).toBeTruthy();

  const { data, error } = await user
    .from("system_status")
    .select("last_ok_at")
    .eq("key", "keepalive")
    .single();
  expect(error).toBeNull();
  expect(new Date(data!.last_ok_at!).getTime()).toBe(new Date(rpc.data!).getTime());

  const write = await anon
    .from("system_status")
    .update({ last_ok_at: new Date(0).toISOString() })
    .eq("key", "keepalive");
  expect(write.error?.code).toBe(PERMISSION_DENIED);

  const insert = await anon.from("system_status").insert({ key: `${PREFIX} anon` });
  expect(insert.error?.code).toBe(PERMISSION_DENIED);
});

test("⑪ 메모가 든 분류철의 삭제와 할일 분류철의 보관은 거부된다", async () => {
  const folderId = await insertFolder("⑪ 메모 있음");
  await insertMemo("⑪ 안에 든 메모", folderId);
  const del = await user.from("folders").delete().eq("id", folderId);
  expect(del.error?.code).toBe("23503"); // foreign_key_violation

  // 탭마다 할일 분류철은 하나뿐이므로, 시험 계정의 company 탭에 이미 있으면 그것을 씁니다.
  const existing = await user
    .from("folders")
    .select("id")
    .eq("space", "company")
    .eq("is_todo", true)
    .maybeSingle();
  expect(existing.error).toBeNull();
  const todoId = existing.data?.id ?? (await insertFolder("⑪ 할일", true));
  const archive = await user
    .from("folders")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", todoId);
  expect(archive.error?.code).toBe("23514"); // check_violation
});
