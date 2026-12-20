// 분류철 화면: 만들기·이름 바꾸기·보관·영구 삭제, 미분류함에서 옮기기, 수정 카드에서 옮기기, 더 보기.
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

async function seedFolder(label: string, extra: { is_todo?: boolean; archived_at?: string } = {}) {
  const name = `${PREFIX} ${label} ${randomUUID().slice(0, 8)}`;
  const { data, error } = await db
    .from("folders")
    .insert({ user_id: userId, space: "company", name, ...extra })
    .select("id")
    .single();
  expect(error).toBeNull();
  return { id: data!.id, name };
}

async function seedMemo(label: string, folderId: string | null = null) {
  const id = randomUUID();
  const body = `${PREFIX} ${label} ${id}`;
  const { error } = await db.from("memos").insert({ id, user_id: userId, space: "company", folder_id: folderId, body });
  expect(error).toBeNull();
  return { id, body };
}

async function folderOf(id: string) {
  const { data, error } = await db.from("memos").select("folder_id").eq("id", id).single();
  expect(error).toBeNull();
  return data!.folder_id;
}

const card = (page: Page, text: string) => page.getByRole("listitem").filter({ hasText: text });
const picker = (page: Page) => page.getByRole("dialog", { name: "분류철 옮기기" });

async function openFolders(page: Page) {
  await page.getByRole("link", { name: "분류철", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "분류철", exact: true })).toBeVisible();
}

test("분류철을 만들고, 같은 이름은 거부하고, 이름을 바꾼다", async ({ page }) => {
  const name = `${PREFIX} 만들기 ${randomUUID().slice(0, 8)}`;
  await openFolders(page);
  await page.getByRole("button", { name: "분류철 만들기" }).click();
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page.locator("#folder-error")).toHaveText("분류철 이름을 적어 주세요.");

  await page.getByLabel("새 분류철 이름").fill(name);
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(card(page, name)).toContainText("0건");

  await page.getByRole("button", { name: "분류철 만들기" }).click();
  await page.getByLabel("새 분류철 이름").fill(name);
  await page.getByRole("button", { name: "만들기", exact: true }).click();
  await expect(page.locator("#folder-error")).toHaveText("같은 이름의 분류철이 있어요. 다른 이름을 적어 주세요.");

  // PC는 왼쪽 분류철 칸에도 같은 이름의 링크가 있으므로 화면 본문에서 고릅니다.
  await page.getByRole("main").getByRole("link", { name: new RegExp(name.slice(-8)) }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("이 분류철에는 아직 메모가 없어요.")).toBeVisible();
  await page.getByRole("button", { name: "이름 바꾸기" }).click();
  await page.getByLabel("분류철 이름").fill(`${name} 새`);
  await page.getByRole("button", { name: "바꾸기", exact: true }).click();
  await expect(page.getByRole("heading", { name: `${name} 새` })).toBeVisible();
  await page.getByRole("link", { name: "분류철 목록으로" }).click();
  await expect(card(page, `${name} 새`)).toBeVisible();
});

test("할일 분류철은 탭에 하나뿐이고 보관 버튼이 없다", async ({ page }) => {
  const todo = await seedFolder("할일", { is_todo: true });
  await openFolders(page);
  await expect(card(page, todo.name)).toContainText("할일");
  await page.getByRole("button", { name: "분류철 만들기" }).click();
  await expect(page.getByRole("checkbox", { name: "할일 분류철" })).toBeDisabled();
  await expect(page.getByText("이 탭에는 이미 할일 분류철이 있어요.")).toBeVisible();

  await card(page, todo.name).getByRole("link").click();
  await expect(page.getByRole("button", { name: "이름 바꾸기" })).toBeVisible();
  await expect(page.getByRole("button", { name: "분류철 보관" })).toHaveCount(0);
});

test("미분류함에서 메모를 눌러 분류철로 옮긴다", async ({ page }) => {
  const folder = await seedFolder("옮기기");
  const memo = await seedMemo("미분류");
  await openFolders(page);
  await page.getByRole("link", { name: /미분류함/ }).click();
  await card(page, memo.body).getByRole("button").click();
  await picker(page).getByRole("button", { name: folder.name, exact: true }).click();

  await expect(picker(page)).toBeHidden();
  await expect(card(page, memo.body)).toBeHidden();
  expect(await folderOf(memo.id)).toBe(folder.id);

  await page.getByRole("link", { name: "분류철 목록으로" }).click();
  await expect(card(page, folder.name)).toContainText("1건");
  await card(page, folder.name).getByRole("link").click();
  await expect(card(page, memo.body)).toBeVisible();
});

test("옮기지 못하면 선택창을 닫지 않고 이유를 보여 준다", async ({ page }) => {
  const folder = await seedFolder("실패");
  const memo = await seedMemo("옮기기 실패");
  await page.goto("/folders/unclassified");
  await card(page, memo.body).getByRole("button").click();
  await expect(picker(page).getByRole("button", { name: folder.name, exact: true })).toBeVisible();
  await page.route("**/*", (route) => (route.request().method() === "POST" ? route.abort() : route.continue()));
  await picker(page).getByRole("button", { name: folder.name, exact: true }).click();
  await expect(page.locator("#picker-error")).toHaveText("옮기지 못했어요. 다시 해 주세요.");
  expect(await folderOf(memo.id)).toBeNull();
});

// 분류철을 고르면 저장을 따로 누르지 않아도 바로 옮겨지고 카드까지 닫힙니다(2026-12-20 사용자 지적).
test("수정 카드에서 분류철을 고르면 고치던 본문과 함께 바로 저장되고 카드가 닫히며, 그 분류철 목록에서 빠진다", async ({
  page,
}) => {
  const folder = await seedFolder("하나");
  const memo = await seedMemo("하나뿐", folder.id);
  await page.goto(`/folders/${folder.id}`);
  await card(page, memo.body).getByRole("button").click();
  await page.getByRole("textbox", { name: "메모 본문" }).fill(`${memo.body} 고치는 중`);

  await page.getByRole("button", { name: `분류철: ${folder.name}` }).click();
  await picker(page).getByRole("button", { name: "미분류", exact: true }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(card(page, memo.body)).toHaveCount(0);
  expect(await folderOf(memo.id)).toBeNull();
  const { data } = await db.from("memos").select("body").eq("id", memo.id).single();
  expect(data!.body).toBe(`${memo.body} 고치는 중`);
});

test("입력 화면 목록에서 분류철을 고르면 메모가 사라지지 않고 그 자리에서 분류철 이름만 바뀐다", async ({ page }) => {
  const folder = await seedFolder("전체에서");
  const memo = await seedMemo("전체 목록");
  await page.goto("/");
  await card(page, memo.body).getByRole("button").click();
  await page.getByRole("button", { name: "분류철: 미분류", exact: true }).click();
  await picker(page).getByRole("button", { name: folder.name, exact: true }).click();

  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(card(page, memo.body)).toContainText(folder.name);
  expect(await folderOf(memo.id)).toBe(folder.id);
});

test("분류철을 보관하고 해제하며, 빈 분류철만 확인을 거쳐 영구 삭제한다", async ({ page }) => {
  const folder = await seedFolder("보관");
  await page.goto(`/folders/${folder.id}`);
  await page.getByRole("button", { name: "분류철 보관" }).click();
  await expect(page.getByRole("button", { name: "보관 해제" })).toBeVisible();
  await page.getByRole("link", { name: "분류철 목록으로" }).click();

  await page.getByText(/^보관된 분류철/).click();
  const item = card(page, folder.name);
  await item.getByRole("button", { name: "보관 해제" }).click();
  await expect(item.getByRole("button", { name: "보관 해제" })).toBeHidden();
  await expect(item).toBeVisible();

  const gone = await seedFolder("삭제", { archived_at: new Date().toISOString() });
  const full = await seedFolder("든 것", { archived_at: new Date().toISOString() });
  await seedMemo("든 메모", full.id);
  await page.reload();
  await page.getByText(/^보관된 분류철/).click();
  await expect(card(page, full.name).getByRole("button", { name: "영구 삭제" })).toHaveCount(0);
  const target = card(page, gone.name);
  await target.getByRole("button", { name: "영구 삭제" }).click();
  await expect(target.getByText("이 분류철을 영구 삭제할까요? 삭제하면 되돌릴 수 없어요.")).toBeVisible();
  await target.getByRole("button", { name: "삭제", exact: true }).click();
  await expect(target).toHaveCount(0);
  const { data } = await db.from("folders").select("id").eq("id", gone.id).maybeSingle();
  expect(data).toBeNull();
});

test("50건이 넘으면 더 보기로 이어지고, 더 불러온 메모를 고치면 고친 본문이 보인다", async ({ page }) => {
  const folder = await seedFolder("더 보기");
  const start = Date.now() - 100_000;
  const rows = Array.from({ length: 52 }, (_, n) => ({
    id: randomUUID(),
    user_id: userId,
    space: "company",
    folder_id: folder.id,
    body: `${PREFIX} 쪽 ${String(n).padStart(2, "0")} ${folder.id}`,
    created_at: new Date(start + n * 1000).toISOString(),
  }));
  expect((await db.from("memos").insert(rows)).error).toBeNull();

  await page.goto(`/folders/${folder.id}`);
  await expect(page.getByRole("listitem")).toHaveCount(50);
  await page.getByRole("button", { name: "더 보기", exact: true }).click();
  await expect(page.getByRole("listitem")).toHaveCount(52);
  await expect(page.getByRole("button", { name: "더 보기", exact: true })).toHaveCount(0);

  await card(page, rows[0].body).getByRole("button").click();
  await page.getByRole("textbox", { name: "메모 본문" }).fill(`${rows[0].body} 고침`);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(card(page, `${rows[0].body} 고침`)).toBeVisible();
});

test("⑤-2 저장된 메모를 옮긴 뒤 같은 메모가 다시 전송돼도 분류철이 그대로다", async ({ page }) => {
  const folder = await seedFolder("재전송");
  const body = `${PREFIX} 재전송 ${randomUUID()}`;
  // 서버에는 닿지만 응답을 잃은 상황: 요청은 보내고 응답만 버립니다.
  await page.route("**/*", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fetch();
    await route.abort();
  });
  await page.getByRole("textbox", { name: "메모" }).fill(body);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  const saved = async () => (await db.from("memos").select("id, folder_id").eq("body", body)).data ?? [];
  await expect.poll(async () => (await saved()).length).toBe(1);
  await expect(page.getByText("전송 대기 1건")).toBeVisible();
  const { id } = (await saved())[0];
  expect((await db.from("memos").update({ folder_id: folder.id }).eq("id", id)).error).toBeNull();

  await page.unrouteAll({ behavior: "wait" });
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText("전송 대기 0건")).toBeVisible();
  expect(await saved()).toEqual([{ id, folder_id: folder.id }]);
});

test("회사 탭의 분류철은 개인 탭에 보이지 않는다", async ({ page }) => {
  const folder = await seedFolder("회사 것");
  await openFolders(page);
  await expect(card(page, folder.name)).toBeVisible();
  await page.getByRole("button", { name: "개인", exact: true }).click();
  await expect(card(page, folder.name)).toHaveCount(0);
});
