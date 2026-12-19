// 메모 수정 카드에서 분류철을 바꾸고 저장 없이 닫았을 때 무슨 일이 생기는지 재현합니다(운영, 휴대폰·PC).
import { config } from "dotenv";
import { chromium, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });
const base = process.argv[2] ?? "https://scattered-notepad.vercel.app";

async function main() {
  const { signedInClient, cleanup } = await import("./tests/e2e/helpers/supabase");
  const { client: db, userId } = await signedInClient();
  await cleanup(db);
  const folderName = `[e2e] 옮길곳 ${Date.now() % 100000}`;
  const { data: folder, error: fe } = await db
    .from("folders")
    .insert({ user_id: userId, space: "company", name: folderName })
    .select("id")
    .single();
  if (fe) throw fe;
  const browser = await chromium.launch();

  for (const [label, opts] of [
    ["휴대폰", devices["Pixel 7"]],
    ["PC", { viewport: { width: 1280, height: 720 } }],
  ] as const) {
    const memoId = randomUUID();
    const body = `[e2e] 옮기기 재현 ${label} ${Date.now() % 100000}`;
    const { error } = await db.from("memos").insert({ id: memoId, user_id: userId, space: "company", body });
    if (error) throw error;

    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    await page.goto(`${base}/login`);
    await page.getByPlaceholder("이메일").fill(process.env.E2E_USER_EMAIL!);
    await page.getByPlaceholder("비밀번호").fill(process.env.E2E_USER_PASSWORD!);
    await page.getByRole("button", { name: "로그인" }).click();
    await page.waitForURL(`${base}/`);
    const row = page.getByRole("listitem").filter({ hasText: body });
    await row.waitFor();
    console.log(`--- ${label}`);
    console.log("1. 목록 행:", (await row.textContent())?.replace(body, "").trim());
    await row.getByRole("button").click();
    const card = page.locator("dialog[open]").first();
    await card.getByRole("button", { name: /^분류철:/ }).click();
    const picker = page.getByRole("dialog", { name: "분류철 옮기기" });
    await picker.getByRole("button", { name: new RegExp(folderName.replace(/[[\]]/g, "\\$&")) }).click();
    await picker.waitFor({ state: "hidden" });
    await page.waitForTimeout(800);
    const db1 = (await db.from("memos").select("folder_id").eq("id", memoId).single()).data?.folder_id;
    console.log("2. 분류철 고른 뒤: 열린 창 수 =", await page.locator("dialog[open]").count(), "/ DB 분류철 바뀜 =", db1 === folder.id);
    console.log("   수정 카드의 분류철 버튼:", await card.getByRole("button", { name: /^분류철:/ }).getAttribute("aria-label"));
    await page.screenshot({ path: `C:/Users/wjstk/AppData/Local/Temp/claude/s/150763207108/scratchpad/repro-${label}.png` });
    await card.getByRole("button", { name: "닫기" }).click();
    await page.waitForTimeout(800);
    console.log("3. 저장 없이 닫은 뒤 목록 행:", (await row.count()) ? (await row.textContent())?.replace(body, "").trim() : "목록에서 사라짐");
    await page.reload();
    await page.waitForTimeout(1500);
    console.log("4. 새로고침 뒤 목록 행:", (await row.count()) ? (await row.textContent())?.replace(body, "").trim() : "목록에 없음");
    await ctx.close();
  }
  await browser.close();
  await cleanup(db);
  await db.auth.signOut();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
