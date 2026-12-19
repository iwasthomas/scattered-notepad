// 분류철 바로 만들기(pages/capture.md): 저장할 분류철 줄, 분류철 옮기기 창, PC 왼쪽 분류철 칸.
// 그 자리에서 이름만 적으면 만들어지고 바로 골라집니다.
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

test.beforeEach(async ({ page, isMobile }) => {
  await login(page);
  await openFolders(page, isMobile);
});

// 휴대폰은 분류철 칸이 접혀 있습니다(pages/capture.md). PC에는 이 버튼이 없습니다.
// 새로고침하면 다시 접히므로 reload() 뒤에도 부릅니다.
async function openFolders(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByRole("button", { name: /^분류:.*바꾸기$/ }).click();
}

const newName = (label: string) => `${PREFIX} ${label} ${randomUUID().slice(0, 8)}`;
const memoBox = (page: Page) => page.getByRole("textbox", { name: "메모" });
const chips = (page: Page) => page.getByRole("group", { name: "저장할 분류철" });
const nameBox = (page: Page) => page.getByRole("textbox", { name: "새 분류철 이름" });

// 화면에서 만든 분류철의 id. 만들기 요청이 끝날 때까지 기다립니다.
async function folderId(name: string) {
  let id: string | undefined;
  await expect
    .poll(async () => {
      id = (await db.from("folders").select("id").eq("name", name).maybeSingle()).data?.id;
      return id;
    })
    .toBeTruthy();
  return id!;
}

test("저장할 분류철 줄에서 이름만 적고 Enter로 만들면 바로 골라지고, 다음 메모가 거기에 저장된다", async ({ page, isMobile }) => {
  const name = newName("바로");
  await chips(page).getByRole("button", { name: "+ 새 분류철" }).click();
  await expect(nameBox(page)).toBeFocused();
  await nameBox(page).fill(name);
  await nameBox(page).press("Enter");

  await expect(chips(page).getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  await expect(memoBox(page)).toBeFocused(); // 이어서 쓰도록 쓰기 영역으로 돌아감
  const id = await folderId(name);

  const body = `${PREFIX} 새 분류철에 저장 ${randomUUID()}`;
  await memoBox(page).fill(body);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("전송 대기 0건")).toBeVisible();
  await expect
    .poll(async () => (await db.from("memos").select("folder_id").eq("body", body).single()).data?.folder_id)
    .toBe(id);

  // 다시 열어도 골라 둔 분류철이 유지됩니다(서버 목록이 새로 와도 풀리지 않음).
  await page.reload();
  await openFolders(page, isMobile);
  await expect(chips(page).getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
});

test("같은 이름이면 입력칸 아래에 이유를 보여 주고 적은 글자를 남기며, Esc로 닫으면 버튼으로 초점이 돌아온다", async ({
  page,
  isMobile,
}) => {
  const name = newName("중복");
  const { error } = await db.from("folders").insert({ user_id: userId, space: "company", name });
  expect(error).toBeNull();
  await page.reload();
  await openFolders(page, isMobile);

  await chips(page).getByRole("button", { name: "+ 새 분류철" }).click();
  await nameBox(page).fill(name);
  await nameBox(page).press("Enter");
  // 좁은 창이라 짧은 문구로 보여 줍니다(관리 화면은 긴 문구 그대로, folders.spec.ts).
  await expect(page.locator("#new-folder-error-capture")).toHaveText("같은 이름이 있어요");
  await expect(nameBox(page)).toHaveValue(name);

  await nameBox(page).press("Escape");
  await expect(nameBox(page)).toHaveCount(0);
  await expect(chips(page).getByRole("button", { name: "+ 새 분류철" })).toBeFocused();
});

test("빈 이름으로 Enter를 누르면 묻지 않고 닫힌다", async ({ page }) => {
  await chips(page).getByRole("button", { name: "+ 새 분류철" }).click();
  await nameBox(page).press("Enter");
  await expect(nameBox(page)).toHaveCount(0);
  await expect(page.locator("#new-folder-error-capture")).toHaveCount(0);
});

test("한글 조합 중 Enter로도 한 번만 만들어진다", async ({ page }) => {
  const name = `${newName("조합")} 회의록`;
  await chips(page).getByRole("button", { name: "+ 새 분류철" }).click();
  await nameBox(page).fill(name.slice(0, -1));
  await nameBox(page).evaluate((box: HTMLInputElement, last) => {
    box.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true }));
    box.value += last; // 입력기가 글자를 확정
    box.dispatchEvent(new CompositionEvent("compositionend", { data: last, bubbles: true }));
  }, name.slice(-1));

  await expect(chips(page).getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
  const { count } = await db.from("folders").select("id", { count: "exact", head: true }).eq("name", name);
  expect(count).toBe(1);
});

test("분류철 옮기기 창 끝 줄에서 만들면 그 메모가 새 분류철로 옮겨진다", async ({ page }) => {
  const memoId = randomUUID();
  const body = `${PREFIX} 옮길 메모 ${memoId}`;
  const { error } = await db.from("memos").insert({ id: memoId, user_id: userId, space: "company", body });
  expect(error).toBeNull();

  await page.goto("/folders/unclassified");
  await page.getByRole("listitem").filter({ hasText: body }).getByRole("button").click();
  const picker = page.getByRole("dialog", { name: "분류철 옮기기" });
  await picker.getByRole("button", { name: "+ 새 분류철" }).click();
  const name = newName("옮기기창");
  await nameBox(page).fill(name);
  await picker.getByRole("button", { name: "만들기", exact: true }).click();

  await expect(picker).toBeHidden();
  const id = await folderId(name);
  await expect
    .poll(async () => (await db.from("memos").select("folder_id").eq("id", memoId).single()).data?.folder_id)
    .toBe(id);
});

test("PC 왼쪽 분류철 칸에서 만들면 목록이 그 분류철로 바뀌고 저장할 분류철도 그것이 된다", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "휴대폰에는 왼쪽 분류철 칸이 없음");
  const pane = page.getByRole("navigation", { name: "분류철 칸" });
  await pane.getByRole("button", { name: "+ 새 분류철" }).click();
  const name = newName("왼쪽");
  await nameBox(page).fill(name);
  await nameBox(page).press("Enter");

  const id = await folderId(name);
  await expect(page).toHaveURL(new RegExp(`\\?folder=${id}$`));
  await expect(pane.getByRole("link", { name: new RegExp(name.replace(/[[\]]/g, "\\$&")) })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(chips(page).getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
});
