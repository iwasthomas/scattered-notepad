// 검색 화면(design-system/pages/search.md, 설계 Verification Plan ④와 이스케이프).
// 시험 메모는 DB에 직접 넣고, 실행마다 다른 표식(mark)을 본문에 넣어 다른 행과 섞이지 않게 합니다.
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

const newMark = () => `찾기${randomUUID().slice(0, 8)}`;

async function seed(text: string, options: { space?: "company" | "personal"; archived?: boolean } = {}) {
  const body = `${PREFIX} ${text}`;
  const { error } = await db.from("memos").insert({
    id: randomUUID(),
    user_id: userId,
    space: options.space ?? "company",
    body,
    archived_at: options.archived ? new Date().toISOString() : null,
  });
  expect(error).toBeNull();
  return body;
}

async function search(page: Page, query: string) {
  if (!page.url().includes("/search")) await page.goto("/search");
  await page.getByRole("searchbox", { name: "검색어" }).fill(query);
  await page.getByRole("searchbox", { name: "검색어" }).press("Enter");
}

const card = (page: Page, body: string) => page.getByRole("listitem").filter({ hasText: body });
const chip = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("PC는 목록 칸 검색 줄(Ctrl+K)에서 찾고, 지우면 전체 목록으로 돌아온다", async ({ page, isMobile }) => {
  test.skip(isMobile, "휴대폰은 하단 메뉴의 검색 화면");
  const mark = newMark();
  const body = await seed(`목록 칸 검색 ${mark}`);
  await page.reload();
  // 화면이 준비되면(하이드레이션 뒤) 쓰기 칸에 초점이 갑니다. 그 전에 누른 단축키는 받지 못합니다.
  await expect(page.getByRole("textbox", { name: "메모" })).toBeFocused();
  await page.keyboard.press("Control+k");
  const box = page.getByRole("searchbox", { name: "메모 검색" });
  await expect(box).toBeFocused();
  await box.fill(mark);
  await box.press("Enter");
  await expect(page).toHaveURL(/\/\?q=/);
  await expect(page.getByText("검색 결과 1건")).toBeVisible();
  await expect(card(page, body)).toBeVisible();
  await page.getByRole("button", { name: "검색 지우기" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText(/^검색 결과/)).toBeHidden();
});

test("휴대폰은 메뉴에서 검색 화면을 연다", async ({ page, isMobile }) => {
  test.skip(!isMobile, "PC는 목록 칸 검색 줄");
  await page.getByRole("link", { name: "검색" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "검색" })).toBeVisible();
  await expect(chip(page, "현재 탭")).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "보관 포함")).toHaveAttribute("aria-pressed", "true");
});

test("공백과 대소문자를 무시하고 부분 일치로 찾는다", async ({ page }) => {
  const mark = newMark();
  const spaced = await seed(`${mark} 리포트 클립로 만들기`);
  const joined = await seed(`${mark} REPORTClip 리포트클립 설정`);
  await seed(`${mark} 다른 메모`);

  await search(page, `${mark}리포트클립`);
  await expect(page).toHaveURL(/\/search\?q=/);
  await expect(page.locator("#search-count")).toHaveText("1건");
  await expect(card(page, spaced)).toBeVisible();

  await search(page, "reportclip");
  await expect(card(page, joined)).toBeVisible();
});

test("%와 _는 글자 그대로 찾는다", async ({ page }) => {
  const mark = newMark();
  const percent = await seed(`${mark}50%할인`);
  await seed(`${mark}50원할인`);
  const under = await seed(`${mark}a_b`);
  await seed(`${mark}axb`);

  await search(page, `${mark}50%할인`);
  await expect(page.locator("#search-count")).toHaveText("1건");
  await expect(card(page, percent)).toBeVisible();

  await search(page, `${mark}a_b`);
  await expect(page.locator("#search-count")).toHaveText("1건");
  await expect(card(page, under)).toBeVisible();
});

test("보관한 메모는 배지를 붙여 보여 주고, 보관 포함을 끄면 뺀다", async ({ page }) => {
  const mark = newMark();
  const kept = await seed(`${mark} 남은 메모`);
  const archived = await seed(`${mark} 보관한 메모`, { archived: true });

  await search(page, mark);
  await expect(page.locator("#search-count")).toHaveText("2건");
  await expect(card(page, archived).getByText("보관", { exact: true })).toBeVisible();
  await expect(card(page, kept).getByText("보관", { exact: true })).toBeHidden();

  await chip(page, "보관 포함").click();
  await expect(chip(page, "보관 포함")).toHaveAttribute("aria-pressed", "false");
  await expect(page).toHaveURL(/archived=0/);
  await expect(page.locator("#search-count")).toHaveText("1건");
  await expect(card(page, archived)).toBeHidden();
});

test("기본은 현재 탭만 찾고, 전체를 고르면 다른 탭도 찾는다", async ({ page }) => {
  const mark = newMark();
  const company = await seed(`${mark} 회사 메모`);
  const personal = await seed(`${mark} 개인 메모`, { space: "personal" });

  await search(page, mark);
  await expect(page.locator("#search-count")).toHaveText("1건");
  await expect(card(page, company)).toBeVisible();

  await chip(page, "전체").click();
  await expect(page).toHaveURL(/scope=all/);
  await expect(page.locator("#search-count")).toHaveText("2건");
  await expect(card(page, personal)).toContainText("개인");
});

test("결과가 없으면 안내 문구를 보여 준다", async ({ page }) => {
  await search(page, newMark());
  await expect(page.getByText("찾는 메모가 없습니다. 다른 검색어를 입력해 보세요.")).toBeVisible();
});

test("결과를 눌러 본문을 고치면 검색 결과에도 바로 반영된다", async ({ page }) => {
  const mark = newMark();
  const body = await seed(`${mark} 고칠 메모`);

  await search(page, mark);
  await card(page, body).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "메모 본문" }).fill(`${body} 고침`);
  await dialog.getByRole("button", { name: "저장", exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(card(page, `${body} 고침`)).toBeVisible();
});

test("④ 띄어쓰기·조사·NFD 입력을 모두 찾고, 두 글자 검색도 된다", async ({ page }) => {
  const mark = newMark();
  const josa = await seed(`${mark} 리포트클립로 만들기`);
  const spaced = await seed(`${mark} 리포트 클립 설정`);
  const nfd = await seed(`${mark} 리포트클립 메모`.normalize("NFD"));

  await search(page, `${mark}리포트클립`);
  await expect(page.locator("#search-count")).toHaveText("3건");
  for (const body of [josa, spaced, nfd]) await expect(card(page, body)).toBeVisible();

  await search(page, "클립");
  await expect(card(page, josa)).toBeVisible();
});
