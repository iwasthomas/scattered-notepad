// 완료: 할일 분류철의 체크(⑥), 월 경계(⑥-2), 할일 밖 메모의 취소 막기, 기간 이동, 탭 범위, 더 보기.
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { login } from "./helpers/login";
import { cleanup, PREFIX, signedInClient } from "./helpers/supabase";

let db: Awaited<ReturnType<typeof signedInClient>>["client"];
let userId = "";
let todoId = "";

test.beforeAll(async () => {
  ({ client: db, userId } = await signedInClient());
  await cleanup(db);
  // 탭마다 할일 분류철은 하나뿐이므로, 시험 계정의 company 탭에 이미 있으면 그것을 씁니다(rls.spec.ts와 같음).
  const existing = await db
    .from("folders")
    .select("id")
    .eq("space", "company")
    .eq("is_todo", true)
    .maybeSingle();
  expect(existing.error).toBeNull();
  if (existing.data) {
    todoId = existing.data.id;
  } else {
    const created = await db
      .from("folders")
      .insert({ user_id: userId, space: "company", name: `${PREFIX} 할일`, is_todo: true })
      .select("id")
      .single();
    expect(created.error).toBeNull();
    todoId = created.data!.id;
  }
});

test.afterAll(async () => {
  await cleanup(db);
  await db.auth.signOut();
});

test.beforeEach(async ({ page }) => {
  await login(page);
});

async function seedFolder(label: string) {
  const name = `${PREFIX} ${label} ${randomUUID().slice(0, 8)}`;
  const { data, error } = await db
    .from("folders")
    .insert({ user_id: userId, space: "company", name })
    .select("id")
    .single();
  expect(error).toBeNull();
  return { id: data!.id, name };
}

async function seedMemo(
  label: string,
  extra: { folder_id?: string | null; completed_at?: string | null; space?: string } = {},
) {
  const id = randomUUID();
  const body = `${PREFIX} ${label} ${id}`;
  const { error } = await db
    .from("memos")
    .insert({ id, user_id: userId, space: "company", body, ...extra });
  expect(error).toBeNull();
  return { id, body };
}

async function completedAt(id: string) {
  const { data, error } = await db.from("memos").select("completed_at").eq("id", id).single();
  expect(error).toBeNull();
  return data!.completed_at;
}

const card = (page: Page, text: string) => page.getByRole("listitem").filter({ hasText: text });
const period = (page: Page) => page.locator("#done-period");

test("메뉴에서 완료 화면을 열면 이번 주가 보인다", async ({ page }) => {
  // 휴대폰 하단 메뉴는 "완료", PC 분류철 칸은 "완료 목록"
  await page.getByRole("link", { name: /^완료( 목록)?$/ }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "완료", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "주", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(period(page)).toHaveText(/^\d+\/\d+ ~ \d+\/\d+$/);
});

test("⑥ 할일 분류철에서 체크하면 이번 주 완료 목록에 나오고, 완료 목록에서 풀면 사라진다", async ({ page }) => {
  const memo = await seedMemo("체크", { folder_id: todoId });
  const other = await seedFolder("일반");
  const plain = await seedMemo("일반 분류철", { folder_id: other.id });

  // 할일이 아닌 분류철에는 체크 상자가 없습니다.
  await page.goto(`/folders/${other.id}`);
  await expect(card(page, plain.body)).toBeVisible();
  await expect(card(page, plain.body).getByRole("checkbox")).toHaveCount(0);

  await page.goto(`/folders/${todoId}`);
  const box = card(page, memo.body).getByRole("checkbox");
  await expect(box).toHaveAttribute("aria-checked", "false");
  await box.click();
  await expect(box).toHaveAttribute("aria-checked", "true");
  // 체크 상자를 눌러도 수정 카드는 열리지 않습니다.
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(() => completedAt(memo.id)).not.toBeNull();

  await page.goto("/done");
  const done = card(page, memo.body);
  await expect(done).toContainText(/\d+\/\d+ 완료 · /);
  await done.getByRole("checkbox").click();
  await expect(done).toHaveCount(0);
  await expect.poll(() => completedAt(memo.id)).toBeNull();

  // 분류철 안에서도 체크가 풀려 있습니다.
  await page.goto(`/folders/${todoId}`);
  await expect(card(page, memo.body).getByRole("checkbox")).toHaveAttribute("aria-checked", "false");
});

test("할일 밖으로 옮긴 완료 메모는 완료 목록에 남고, 취소하지 못한다", async ({ page }) => {
  const folder = await seedFolder("옮긴 곳");
  const memo = await seedMemo("옮긴 완료", { folder_id: folder.id, completed_at: new Date().toISOString() });

  await page.goto("/done?period=day");
  const done = card(page, memo.body);
  await expect(done).toContainText(folder.name);
  await done.getByRole("checkbox").click();
  await expect(page.locator(`#done-reason-${memo.id}`)).toHaveText("할일 분류철에서만 취소할 수 있어요");
  await expect(done.getByRole("checkbox")).toHaveAttribute("aria-checked", "true");
  expect(await completedAt(memo.id)).not.toBeNull();
});

test("⑥-2 3월 목록에는 3/31 23:59:59 완료가 들어가고 4/1 00:00 완료는 빠진다", async ({ page }) => {
  const march = await seedMemo("3월 말", { completed_at: "2026-03-31T23:59:59+09:00" });
  const april = await seedMemo("4월 초", { completed_at: "2026-04-01T00:00:00+09:00" });
  // 현재 탭(회사)만 보여 줍니다(설계 J8).
  const personal = await seedMemo("개인 탭", { completed_at: "2026-03-15T12:00:00+09:00", space: "personal" });

  await page.goto("/done?period=month&date=2026-03-01");
  await expect(period(page)).toHaveText("2026년 3월");
  await expect(card(page, march.body)).toContainText("3/31 완료 · 미분류");
  await expect(card(page, april.body)).toHaveCount(0);
  await expect(card(page, personal.body)).toHaveCount(0);

  await page.getByRole("button", { name: "다음 기간" }).click();
  await expect(period(page)).toHaveText("2026년 4월");
  await expect(card(page, april.body)).toContainText("4/1 완료");
  await expect(card(page, march.body)).toHaveCount(0);
});

test("일·주·월을 바꾸고 이전·다음으로 옮겨 다닌다", async ({ page }) => {
  await page.goto("/done?period=week&date=2026-12-09");
  await expect(period(page)).toHaveText("12/7 ~ 12/13");
  await page.getByRole("button", { name: "이전 기간" }).click();
  await expect(period(page)).toHaveText("11/30 ~ 12/6");
  await expect(page).toHaveURL(/date=2026-11-30/);

  await page.getByRole("button", { name: "일", exact: true }).click();
  await expect(period(page)).toHaveText("11월 30일");
  await expect(page.getByRole("button", { name: "일", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "월", exact: true }).click();
  await expect(period(page)).toHaveText("2026년 11월");

  await page.goto("/done?period=day&date=2031-01-01");
  await expect(page.getByText("이 기간에 완료한 메모가 없습니다.")).toBeVisible();
});

test("50건이 넘으면 더 보기로 나머지를 읽는다", async ({ page }) => {
  const label = `더 보기 ${randomUUID().slice(0, 8)}`;
  const rows = Array.from({ length: 51 }, (_, i) => ({
    id: randomUUID(),
    user_id: userId,
    space: "company",
    body: `${PREFIX} ${label} ${i}`,
    completed_at: new Date(Date.UTC(2001, 1, 3, 3, 0, i)).toISOString(),
  }));
  const { error } = await db.from("memos").insert(rows);
  expect(error).toBeNull();

  await page.goto("/done?period=day&date=2001-02-03");
  const cards = page.getByRole("listitem").filter({ hasText: label });
  await expect(cards).toHaveCount(50);
  await page.getByRole("button", { name: "더 보기" }).click();
  await expect(cards).toHaveCount(51);
  await expect(page.getByRole("button", { name: "더 보기" })).toHaveCount(0);
});
