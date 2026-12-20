// 입력 화면. Verification Plan ⑤: 저장 실패(서버 요청 차단) 뒤 "전송 대기 N건"이 보이고,
// 복구 후 한 번만 저장됩니다. ⑤-2(분류철을 옮긴 뒤 재전송)는 folders.spec.ts에 있습니다.
import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { login } from "./helpers/login";
import { cleanup, PREFIX, signedInClient } from "./helpers/supabase";

let db: Awaited<ReturnType<typeof signedInClient>>["client"];

test.beforeAll(async () => {
  ({ client: db } = await signedInClient());
  await cleanup(db);
});

test.afterAll(async () => {
  await cleanup(db);
  await db.auth.signOut();
});

test.beforeEach(async ({ page }) => {
  await login(page);
});

const memoBox = (page: Page) => page.getByRole("textbox", { name: "메모" });
// PC는 목록 칸, 휴대폰은 탭 아래 내 메모 목록의 행으로 확인합니다(pages/capture.md, 2026-12-18부터 휴대폰에도 목록).
const row = (page: Page, body: string) => page.getByRole("listitem").filter({ hasText: body.split("\n")[0] });
// 탭 전환이 끝나고(aria-busy) 목록 칸의 새 목록까지 도착한 상태.
async function settle(page: Page) {
  await expect(page.locator("#capture[aria-busy='false']")).toBeVisible();
  await expect(page.getByText("불러오는 중…")).toBeHidden();
}

async function countInDb(body: string) {
  const { count, error } = await db.from("memos").select("id", { count: "exact", head: true }).eq("body", body);
  expect(error).toBeNull();
  return count;
}

test("저장하면 입력창이 비고 목록 맨 위에 나온다", async ({ page }) => {
  const body = `${PREFIX} 저장 ${randomUUID()}\n둘째 줄`;
  await memoBox(page).fill(body);
  await page.getByRole("button", { name: "저장", exact: true }).click();

  await expect(memoBox(page)).toHaveValue("");
  await expect(page.getByText("전송 대기 0건")).toBeVisible();
  await expect(page.getByRole("listitem").first()).toContainText(body.split("\n")[0]);
  await expect(row(page, body)).toContainText("미분류");
  expect(await countInDb(body)).toBe(1);
});

test("저장 직후 바로 다음 메모를 적어도 지워지지 않고, 두 번 눌러도 한 번만 들어간다", async ({ page }) => {
  // 2026-12-08 발견: 기기 저장소에 쓰는 사이 적은 다음 메모를 앞 저장이 비워 버렸음
  const id = randomUUID();
  const bodies = [1, 2, 3].map((n) => `${PREFIX} 연속 ${n} ${id}`);
  for (const body of bodies) {
    await memoBox(page).fill(body);
    await page.getByRole("button", { name: "저장", exact: true }).click();
  }
  const twice = `${PREFIX} 두 번 ${id}`;
  await memoBox(page).fill(twice);
  await page.getByRole("button", { name: "저장", exact: true }).dblclick();

  await expect(memoBox(page)).toHaveValue("");
  await expect(page.getByText("전송 대기 0건")).toBeVisible();
  for (const body of bodies) await expect.poll(() => countInDb(body)).toBe(1);
  await expect.poll(() => countInDb(twice)).toBe(1);
});

test("빈 메모는 저장하지 않고 이유를 보여 준다", async ({ page }) => {
  await memoBox(page).fill("   ");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  // Next.js의 화면 이동 안내도 role="alert"이므로 오류 문구는 id로 찾습니다.
  await expect(page.locator("#memo-error")).toHaveText("메모를 적은 뒤 저장해 주세요.");
  await expect(memoBox(page)).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("전송 대기 0건")).toBeVisible();
});

test("⑤ 서버에 보내지 못하면 전송 대기로 남고, 복구 후 한 번만 저장된다", async ({ page }) => {
  // 서버 액션 요청(Next-Action 헤더가 붙은 POST)만 끊습니다.
  await page.route("**/*", (route) =>
    route.request().method() === "POST" && route.request().headers()["next-action"]
      ? route.abort()
      : route.continue(),
  );

  const body = `${PREFIX} 임시 저장 ${randomUUID()}`;
  await memoBox(page).fill(body);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(memoBox(page)).toHaveValue(""); // 서버 응답을 기다리지 않고 비움
  await expect(page.getByText("전송 대기 1건")).toBeVisible();
  // 서버에 닿기 전에도 바로 목록 맨 위에 "전송 대기"로 보입니다(카카오톡 나에게 보내기처럼). 휴대폰도 같습니다.
  await expect(page.getByRole("listitem").first()).toContainText(body);
  await expect(page.getByRole("listitem").first()).toContainText("전송 대기");
  expect(await countInDb(body)).toBe(0);

  await page.unrouteAll();
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.getByText("전송 대기 0건")).toBeVisible();
  await expect(row(page, body)).toHaveCount(1);
  await expect(row(page, body)).toContainText("미분류");

  // 다시 열어도(화면 열릴 때 flush) 두 번 저장되지 않음
  await page.reload();
  await expect(page.getByText("전송 대기 0건")).toBeVisible();
  expect(await countInDb(body)).toBe(1);
});

test("탭을 바꾸면 그 탭의 메모만 보이고, 고른 탭은 다시 열어도 유지된다", async ({ page }) => {
  const id = randomUUID();
  const tab = (name: string) => page.getByRole("button", { name, exact: true });
  const company = `${PREFIX} 회사 탭 ${id}`;
  const personal = `${PREFIX} 개인 탭 ${id}`;

  await tab("회사").click();
  await memoBox(page).fill(company);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(row(page, company)).toBeVisible();

  await tab("개인").click();
  await expect(tab("개인")).toHaveAttribute("aria-current", "true");
  await settle(page);
  await expect(row(page, company)).toHaveCount(0);
  await memoBox(page).fill(personal);
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(row(page, personal)).toBeVisible();
  await expect(page.getByText("전송 대기 0건")).toBeVisible();

  await page.reload();
  await expect(tab("개인")).toHaveAttribute("aria-current", "true");
  await expect(row(page, personal)).toBeVisible();

  await tab("회사").click();
  await settle(page);
  await expect(row(page, company)).toBeVisible();
  await expect(row(page, personal)).toHaveCount(0);
  await expect.poll(() => countInDb(company)).toBe(1);
  await expect.poll(() => countInDb(personal)).toBe(1);
  const { data } = await db.from("memos").select("body, space").in("body", [company, personal]);
  expect(Object.fromEntries((data ?? []).map((m) => [m.body, m.space]))).toEqual({
    [company]: "company",
    [personal]: "personal",
  });
});

test("PC에서는 Enter로 저장하고 Shift+Enter는 줄바꿈이다", async ({ page, isMobile }) => {
  test.skip(isMobile, "휴대폰에서는 Enter가 줄바꿈입니다");
  const id = randomUUID();
  await memoBox(page).click();
  await page.keyboard.type(`${PREFIX} 엔터 ${id}`);
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("둘째 줄");
  await expect(memoBox(page)).toHaveValue(`${PREFIX} 엔터 ${id}
둘째 줄`);
  await page.keyboard.press("Enter");

  await expect(memoBox(page)).toHaveValue("");
  await expect(memoBox(page)).toBeFocused(); // 바로 다음 메모를 적을 수 있음
  await expect.poll(() => countInDb(`${PREFIX} 엔터 ${id}
둘째 줄`)).toBe(1);
});

test("PC에서 한글 마지막 글자를 조합하는 중에 Enter를 눌러도 저장된다", async ({ page, isMobile }) => {
  // 2026-12-08 발견: 조합 중 Enter를 무시해서 한글 메모는 Enter로 거의 저장되지 않았음.
  // 실제 한글 입력기를 쓸 수 없어, 입력기가 보내는 이벤트 순서를 그대로 흉내 냅니다.
  test.skip(isMobile, "휴대폰에서는 Enter가 줄바꿈입니다");
  const body = `${PREFIX} 한글 조합 ${randomUUID()} 안녕`;
  await memoBox(page).fill(body.slice(0, -1)); // 마지막 글자 "녕" 직전까지
  await memoBox(page).evaluate((box: HTMLTextAreaElement, last) => {
    box.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true }));
    box.value += last; // 입력기가 글자를 확정
    box.dispatchEvent(new CompositionEvent("compositionend", { data: last, bubbles: true }));
  }, body.slice(-1));
  // 조합 중 Enter 한 번만으로 저장돼야 합니다(Windows Chrome은 Enter를 한 번만 보냄).
  await expect(memoBox(page)).toHaveValue("");
  await expect.poll(() => countInDb(body)).toBe(1);

  // 브라우저에 따라 조합을 끝낸 Enter가 한 번 더 옵니다. 빈 입력창이므로 오류 없이 무시해야 합니다.
  await memoBox(page).press("Enter");
  await expect(page.locator("#memo-error")).toHaveCount(0);
  expect(await countInDb(body)).toBe(1);
});

test("고른 분류철은 저장한 뒤와 다시 연 뒤에도 유지되고, 탭마다 따로다", async ({ page, isMobile }) => {
  const id = randomUUID();
  const name = `${PREFIX} 고정 ${id.slice(0, 8)}`;
  const { data: user } = await db.auth.getUser();
  const folder = await db.from("folders").insert({ user_id: user.user!.id, space: "company", name }).select("id").single();
  expect(folder.error).toBeNull();

  // PC는 분류철 칸 줄에서, 휴대폰은 저장 옆 버튼이 여는 아래 창에서 고릅니다.
  const openButton = page.getByRole("button", { name: /^저장할 분류철:/ });
  const chips = page.getByRole("group", { name: "저장할 분류철" });
  const tab = (label: string) => page.getByRole("button", { name: label, exact: true });
  const choose = async (label: string) => {
    if (!isMobile) return chips.getByRole("button", { name: label, exact: true }).click();
    await openButton.click();
    await page.getByRole("dialog", { name: "저장할 분류철" }).getByRole("button", { name: label, exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };
  const expectChosen = async (label: string) => {
    if (isMobile) await expect(openButton).toHaveAccessibleName(`저장할 분류철: ${label}`);
    else await expect(chips.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
  };
  const save = async (body: string) => {
    await memoBox(page).fill(body);
    await page.getByRole("button", { name: "저장", exact: true }).click();
    await expect.poll(() => countInDb(body)).toBe(1);
  };
  const folderOf = async (body: string) =>
    (await db.from("memos").select("folder_id").eq("body", body).single()).data?.folder_id;

  await tab("회사").click();
  await page.reload(); // 화면을 연 뒤에 만든 분류철은 다시 읽어야 보입니다.
  await choose(name);
  await expectChosen(name);

  const first = `${PREFIX} 분류 첫째 ${id}`;
  const second = `${PREFIX} 분류 둘째 ${id}`;
  await save(first);
  await page.reload();
  await expectChosen(name);
  await save(second);
  expect(await folderOf(first)).toBe(folder.data!.id);
  expect(await folderOf(second)).toBe(folder.data!.id);

  await tab("개인").click();
  await expectChosen("미분류");

  // 분류철을 보관하면 미분류로 돌아갑니다.
  await db.from("folders").update({ archived_at: new Date().toISOString() }).eq("id", folder.data!.id);
  await tab("회사").click();
  await expectChosen("미분류");
});

test("PC에서 탭을 누르자마자 Enter로 저장해도 새 탭에 들어간다", async ({ page, isMobile }) => {
  // 2026-12-17 검토에서 발견: 탭이 분류철 칸으로 옮겨 간 뒤 서버 응답 전에는 쓰기 칸이 앞 탭이었음.
  test.skip(isMobile, "PC 분류철 칸의 탭");
  const tab = (name: string) => page.getByRole("button", { name, exact: true });
  await tab("회사").click();
  await settle(page);
  const body = `${PREFIX} 전환 중 ${randomUUID()}`;
  await tab("개인").click();
  await memoBox(page).fill(body);
  await memoBox(page).press("Enter");
  await expect.poll(async () => (await db.from("memos").select("space").eq("body", body).maybeSingle()).data?.space).toBe(
    "personal",
  );
  await tab("회사").click();
  await settle(page);
});

// 좌우 밀기 메뉴 이동은 없앴고(2026-12-20 사용자 지적), 적는 동안에는 하단 메뉴를 숨깁니다.
test("휴대폰에서 적는 중에 키보드가 올라오면 하단 메뉴를 숨기고, 내려가면 다시 보인다", async ({ page, isMobile }) => {
  test.skip(!isMobile, "화면 키보드는 휴대폰에서만");
  const nav = page.getByRole("navigation", { name: "메뉴" });
  const size = page.viewportSize()!;
  await memoBox(page).tap();
  await page.setViewportSize({ width: size.width, height: size.height - 320 }); // 키보드 높이를 흉내
  await expect(nav).toBeHidden();
  await expect(page.getByRole("button", { name: "저장", exact: true })).toBeInViewport();
  await page.setViewportSize(size);
  await expect(nav).toBeVisible();
});
