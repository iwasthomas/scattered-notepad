// 분류철 바로 만들기 창(B)의 실제 화면을 캡처합니다. 시험 계정으로 로그인하고, 중복 오류용 [e2e] 분류철은 끝에 지웁니다.
import { config } from "dotenv";
import { chromium, devices, type Page } from "@playwright/test";

const root = "C:/mygit/pjy-dir/scattered-notepad";
config({ path: `${root}/.env.local`, quiet: true });
config({ path: `${root}/.env.test.local`, quiet: true });
const out = process.argv[2];

async function main() {
  const { signedInClient, cleanup } = await import("./tests/e2e/helpers/supabase");
  const { client: db, userId } = await signedInClient();
  await cleanup(db);
  const dup = "[e2e] 회의록";

  const browser = await chromium.launch();
  const login = async (page: Page) => {
    await page.goto("http://localhost:3000/login");
    await page.getByPlaceholder("이메일").fill(process.env.E2E_USER_EMAIL!);
    await page.getByPlaceholder("비밀번호").fill(process.env.E2E_USER_PASSWORD!);
    await page.getByRole("button", { name: "로그인" }).click();
    await page.waitForURL("http://localhost:3000/");
  };

  // PC 왼쪽 칸
  const pc = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await login(pc);
  await pc.getByRole("button", { name: "개인", exact: true }).first().click();
  await pc.waitForTimeout(800);
  const { error } = await db.from("folders").insert({ user_id: userId, space: "personal", name: dup });
  if (error) throw error;
  await pc.reload();
  await pc.waitForTimeout(800);
  const pane = pc.getByRole("navigation", { name: "분류철 칸" });
  const clip = { x: 0, y: 0, width: 560, height: 460 };
  await pane.getByRole("button", { name: "+ 새 분류철" }).click();
  await pc.waitForTimeout(250);
  await pc.screenshot({ path: `${out}/real-pc-1-open.png`, clip });
  await pc.getByRole("textbox", { name: "새 분류철 이름" }).fill("회의록");
  await pc.screenshot({ path: `${out}/real-pc-2-typed.png`, clip });
  await pc.getByRole("textbox", { name: "새 분류철 이름" }).fill(dup);
  await pc.getByRole("textbox", { name: "새 분류철 이름" }).press("Enter");
  await pc.locator("#new-folder-error-pane").waitFor();
  await pc.screenshot({ path: `${out}/real-pc-3-error.png`, clip });

  // 휴대폰 입력 화면의 분류철 줄
  const ctx = await browser.newContext({ ...devices["Pixel 7"] });
  const phone = await ctx.newPage();
  await login(phone);
  await phone.getByRole("button", { name: /^분류:.*바꾸기$/ }).click();
  await phone.getByRole("group", { name: "저장할 분류철" }).getByRole("button", { name: "+ 새 분류철" }).click();
  await phone.waitForTimeout(250);
  await phone.getByRole("textbox", { name: "새 분류철 이름" }).fill("회의록");
  await phone.screenshot({ path: `${out}/real-phone-typed.png` });

  await browser.close();
  await cleanup(db);
  await db.auth.signOut();
  console.log("ok");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
