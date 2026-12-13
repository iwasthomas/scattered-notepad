// 설정 화면과 전체 내보내기(/api/export).
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { login } from "./helpers/login";
import { cleanup, PREFIX, signedInClient } from "./helpers/supabase";

let db: Awaited<ReturnType<typeof signedInClient>>["client"];
let userId = "";

test.beforeAll(async () => {
  ({ client: db, userId } = await signedInClient());
  await cleanup(db);
});

test.afterAll(async () => {
  await cleanup(db);
  await db.auth.signOut();
});

test("내보내기: 로그인 없이는 401", async ({ request }) => {
  const response = await request.get("/api/export");
  expect(response.status()).toBe(401);
});

test("설정 화면에서 내보내기 파일을 받는다", async ({ page }) => {
  const id = randomUUID();
  const body = `${PREFIX} 내보내기 ${id}`;
  const { error } = await db.from("memos").insert({ id, user_id: userId, space: "company", body });
  expect(error).toBeNull();

  await login(page);
  const more = page.getByRole("button", { name: "더보기" });
  if (await more.isVisible()) await more.click(); // 모바일은 "더보기" 안에 있음
  await page.getByRole("link", { name: "설정" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "설정" })).toBeVisible();
  await expect(page.getByText("접속 유지 상태")).toBeVisible();
  await expect(page.getByText("전송 대기", { exact: true })).toBeVisible();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "받기" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^scattered-notepad-\d{8}\.json$/);

  const data = JSON.parse(await readFile(await download.path(), "utf8"));
  for (const key of ["folders", "memos", "classification_events"]) {
    expect(data[key]).toHaveLength(data.counts[key]);
  }
  const memo = data.memos.find((m: { id: string }) => m.id === id);
  expect(memo.body).toBe(body);
  expect(memo).not.toHaveProperty("body_norm");
});

test("로그아웃하면 로그인 화면으로 간다", async ({ page }) => {
  await login(page);
  await page.goto("/settings");
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(page).toHaveURL("/login");
});
