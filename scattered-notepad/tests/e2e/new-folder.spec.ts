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

test.beforeEach(async ({ page }) => {
  await login(page);
});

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
  test.skip(isMobile, "칸 줄은 PC에만 있음(휴대폰은 아래 창)");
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
  await expect(chips(page).getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
});

test("같은 이름이면 입력칸 아래에 이유를 보여 주고 적은 글자를 남기며, Esc로 닫으면 버튼으로 초점이 돌아온다", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "칸 줄은 PC에만 있음(휴대폰은 아래 창)");
  const name = newName("중복");
  const { error } = await db.from("folders").insert({ user_id: userId, space: "company", name });
  expect(error).toBeNull();
  await page.reload();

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

test("빈 이름으로 Enter를 누르면 묻지 않고 닫힌다", async ({ page, isMobile }) => {
  test.skip(isMobile, "칸 줄은 PC에만 있음(휴대폰은 아래 창)");
  await chips(page).getByRole("button", { name: "+ 새 분류철" }).click();
  await nameBox(page).press("Enter");
  await expect(nameBox(page)).toHaveCount(0);
  await expect(page.locator("#new-folder-error-capture")).toHaveCount(0);
});

test("한글 조합 중 Enter로도 한 번만 만들어진다", async ({ page, isMobile }) => {
  test.skip(isMobile, "칸 줄은 PC에만 있음(휴대폰은 아래 창)");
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

test("분류철 옮기기 창 맨 위에서 만들면 그 메모가 새 분류철로 옮겨진다", async ({ page }) => {
  const memoId = randomUUID();
  const body = `${PREFIX} 옮길 메모 ${memoId}`;
  const { error } = await db.from("memos").insert({ id: memoId, user_id: userId, space: "company", body });
  expect(error).toBeNull();

  await page.goto("/folders/unclassified");
  await page.getByRole("listitem").filter({ hasText: body }).getByRole("button").click();
  const picker = page.getByRole("dialog", { name: "분류철 옮기기" });
  await picker.getByRole("button", { name: "새 분류철", exact: true }).click();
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

test("휴대폰 아래 창에서 만들면 창이 닫히고 그 분류철이 골라지며, 창은 키보드 위에 남는다", async ({ page, isMobile }) => {
  test.skip(!isMobile, "아래 창은 휴대폰에서만");
  const open = page.getByRole("button", { name: /^저장할 분류철:/ });
  const sheet = page.getByRole("dialog", { name: "저장할 분류철" });
  const size = page.viewportSize()!;
  await open.click();
  await sheet.getByRole("button", { name: "새 분류철", exact: true }).click();
  await page.setViewportSize({ width: size.width, height: size.height - 320 });
  await expect(nameBox(page)).toBeInViewport();
  await expect(sheet.getByRole("button", { name: "만들기", exact: true })).toBeInViewport();

  const name = newName("아래창");
  await nameBox(page).fill(name);
  await nameBox(page).press("Enter");
  await expect(sheet).toHaveCount(0);
  await expect(open).toHaveAccessibleName(`저장할 분류철: ${name}`);
  await folderId(name);
});

test("아래 창의 관리에서 이름을 바꾸고, 메모가 든 분류철을 지우면 메모는 미분류로 남는다", async ({ page, isMobile }) => {
  const name = newName("관리");
  const folder = await db.from("folders").insert({ user_id: userId, space: "company", name }).select("id").single();
  expect(folder.error).toBeNull();
  const memoId = randomUUID();
  const body = `${PREFIX} 지울 분류철의 메모 ${memoId}`;
  const memo = await db.from("memos").insert({ id: memoId, user_id: userId, space: "company", body, folder_id: folder.data!.id });
  expect(memo.error).toBeNull();

  // PC는 메모 옮기기 창, 휴대폰은 저장할 분류철 창(같은 창)
  if (isMobile) {
    await page.reload();
    await page.getByRole("button", { name: /^저장할 분류철:/ }).click();
  } else {
    await page.goto("/folders/unclassified");
    const other = `${PREFIX} 창 여는 메모 ${randomUUID()}`;
    await db.from("memos").insert({ id: randomUUID(), user_id: userId, space: "company", body: other });
    await page.reload();
    await page.getByRole("listitem").filter({ hasText: other }).getByRole("button").click();
  }
  const sheet = page.getByRole("dialog");
  // 휴대폰 창은 입력 폼 안에 있습니다. 적던 메모가 창의 버튼 때문에 저장되면 안 됩니다.
  const draft = `${PREFIX} 적던 메모 ${memoId}`;
  if (isMobile) {
    await sheet.getByRole("button", { name: "닫기" }).click();
    await memoBox(page).fill(draft);
    await page.getByRole("button", { name: /^저장할 분류철:/ }).click();
  }
  // 오른쪽 클릭(길게 누르기)으로도 같은 메뉴가 열립니다.
  await sheet.getByRole("button", { name, exact: true }).click({ button: "right" });
  await sheet.getByRole("button", { name: "이름 바꾸기" }).click();
  await sheet.getByRole("textbox", { name: "분류철 이름" }).fill(`${name} 새`);
  await sheet.getByRole("textbox", { name: "분류철 이름" }).press("Enter");
  await expect(sheet.getByRole("button", { name: `${name} 새`, exact: true })).toBeVisible();

  await sheet.getByRole("button", { name: `${name} 새 관리` }).click();
  await sheet.getByRole("button", { name: "삭제", exact: true }).click();
  await expect(sheet).toContainText("메모 1개는 미분류로 옮겨요.");
  await sheet.getByRole("button", { name: "삭제", exact: true }).click();
  await expect(sheet.getByRole("button", { name: `${name} 새`, exact: true })).toHaveCount(0);
  await expect
    .poll(async () => (await db.from("memos").select("folder_id").eq("id", memoId).single()).data)
    .toEqual({ folder_id: null });
  expect((await db.from("folders").select("id").eq("id", folder.data!.id)).data).toEqual([]);
  if (isMobile) {
    await expect(memoBox(page)).toHaveValue(draft);
    await expect(page.locator("#memo-error")).toHaveCount(0);
    expect((await db.from("memos").select("id").eq("body", draft)).data).toEqual([]);
  }
});
