// 메모 수정 카드(본문 수정·보관)와 보관함(보관 해제·영구 삭제). 시험 메모는 DB에 직접 넣습니다.
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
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

test.beforeEach(async ({ page }) => {
  await login(page);
});

async function seed(label: string, archived = false) {
  const id = randomUUID();
  const body = `${PREFIX} ${label} ${id}`;
  const { error } = await db.from("memos").insert({
    id,
    user_id: userId,
    space: "company",
    body,
    archived_at: archived ? new Date().toISOString() : null,
  });
  expect(error).toBeNull();
  return { id, body };
}

async function row(id: string) {
  const { data, error } = await db.from("memos").select("body, archived_at").eq("id", id).maybeSingle();
  expect(error).toBeNull();
  return data;
}

const card = (page: Page, body: string) => page.getByRole("listitem").filter({ hasText: body });

// 메모 목록을 엽니다. PC는 입력 화면 목록 칸, 휴대폰은 입력 화면에 목록이 없으므로 검색 화면(보관 제외)에서 찾습니다.
async function openList(page: Page, isMobile: boolean, memo: { id: string }) {
  if (isMobile) await page.goto(`/search?q=${memo.id}&archived=0`);
  else await page.reload();
}

async function openArchive(page: Page) {
  const more = page.getByRole("button", { name: "더보기" });
  if (await more.isVisible()) await more.click(); // 모바일은 "더보기" 안에 있음
  await page.getByRole("link", { name: "보관" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "보관함" })).toBeVisible();
}

test("목록의 메모를 눌러 본문을 고치고 저장한다", async ({ page, isMobile }) => {
  const memo = await seed("수정");
  await openList(page, isMobile, memo);
  await card(page, memo.body).click();

  const dialog = page.getByRole("dialog");
  const changed = `${memo.body} 고침`;
  await dialog.getByRole("textbox", { name: "메모 본문" }).fill(changed);
  await dialog.getByRole("button", { name: "저장", exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(card(page, changed)).toBeVisible();
  expect((await row(memo.id))?.body).toBe(changed);
});

test("빈 본문은 저장하지 않고 이유를 보여 준다", async ({ page, isMobile }) => {
  const memo = await seed("빈 본문");
  await openList(page, isMobile, memo);
  await card(page, memo.body).click();

  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "메모 본문" }).fill("  ");
  await dialog.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.locator("#edit-error")).toHaveText("본문을 적으면 저장할 수 있어요.");
  expect((await row(memo.id))?.body).toBe(memo.body);
});

test("보관하면 목록에서 빠지고 보관함에 나오며, 보관 해제하면 돌아온다", async ({ page, isMobile }) => {
  const memo = await seed("보관");
  await openList(page, isMobile, memo);
  await card(page, memo.body).click();
  await page.getByRole("dialog").getByRole("button", { name: "보관" }).click();

  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(card(page, memo.body)).toBeHidden();
  expect((await row(memo.id))?.archived_at).not.toBeNull();

  await openArchive(page);
  await card(page, memo.body).getByRole("button", { name: "보관 해제" }).click();
  await expect(card(page, memo.body)).toBeHidden();
  await expect.poll(async () => (await row(memo.id))?.archived_at).toBeNull();
});

test("영구 삭제는 확인 문구에서 한 번 더 눌러야 지워진다", async ({ page }) => {
  const memo = await seed("영구 삭제", true);
  await openArchive(page);

  const item = card(page, memo.body);
  await item.getByRole("button", { name: "영구 삭제" }).click();
  await expect(item.getByText("이 메모를 영구 삭제할까요? 삭제하면 되돌릴 수 없어요.")).toBeVisible();
  await item.getByRole("button", { name: "닫기" }).click();
  await expect(item.getByText("되돌릴 수 없어요", { exact: false })).toBeHidden();
  expect(await row(memo.id)).not.toBeNull();

  await item.getByRole("button", { name: "영구 삭제" }).click();
  await item.getByRole("button", { name: "삭제", exact: true }).click();
  await expect(item).toBeHidden();
  await expect.poll(() => row(memo.id)).toBeNull();
});
