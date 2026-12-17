// 배포본 체감 속도와 한글 Enter 저장을 잽니다. 배포할 때마다 돌려 숫자로 보고합니다.
// 실행: npm run measure:prod   (다른 주소: npm run measure:prod -- https://<미리보기 주소>)
// 시험 계정(.env.test.local)으로 로그인하고, 만든 [e2e] 메모는 끝나면 지웁니다.
// 2026-12-08: 서버가 미국(iad1)에서 돌아 저장이 약 1.9초 걸린 일을 배포 뒤에야 알았기 때문에 만들었습니다.
import { chromium, type Page } from "@playwright/test";
import { config } from "dotenv";
import { cleanup, env, PREFIX, signedInClient } from "../tests/e2e/helpers/supabase";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });

const base = process.argv[2] ?? "https://scattered-notepad.vercel.app";

// 기준(ms). 넘으면 실패로 표시하고 종료 코드 1을 돌려줍니다.
const LIMIT = { shown: 300, confirmed: 1500, tab: 200, tabList: 1000 };

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function measureSave(page: Page) {
  const box = page.getByRole("textbox", { name: "메모" });
  const shown: number[] = [];
  const confirmed: number[] = [];
  for (let i = 0; i < 5; i++) {
    const body = `${PREFIX} 속도 ${Date.now()}`;
    await box.fill(body);
    const start = Date.now();
    await page.getByRole("button", { name: "저장" }).click();
    const item = page.getByRole("listitem").filter({ hasText: body });
    await item.first().waitFor();
    shown.push(Date.now() - start);
    await item.filter({ hasText: "미분류" }).waitFor(); // "전송 대기" 표시가 서버 확인으로 바뀜
    confirmed.push(Date.now() - start);
  }
  return { shown, confirmed };
}

async function measureTabs(page: Page) {
  const tab: number[] = [];
  const tabList: number[] = [];
  for (const name of ["개인", "회사", "개인", "회사"]) {
    const button = page.getByRole("button", { name, exact: true });
    const start = Date.now();
    await button.click();
    await button.and(page.locator("[aria-current=true]")).waitFor();
    tab.push(Date.now() - start);
    await page.locator("section[aria-busy='false']").waitFor();
    // 탭 값이 맞춰진 뒤에도 목록 칸은 새 목록을 따로 받으므로 "불러오는 중…"이 사라질 때까지 잽니다(2026-12-17 TS1).
    await page.getByText("불러오는 중…").waitFor({ state: "hidden" });
    tabList.push(Date.now() - start);
  }
  return { tab, tabList };
}

// 한글 마지막 글자를 조합하는 중의 Enter(Windows Chrome은 한 번만 보냄)로 저장되는지.
async function koreanEnterSaves(page: Page, db: Awaited<ReturnType<typeof signedInClient>>["client"]) {
  const body = `${PREFIX} 한글 엔터 ${Date.now()} 안녕`;
  const box = page.getByRole("textbox", { name: "메모" });
  await box.fill(body.slice(0, -1));
  await box.evaluate((el, last) => {
    el.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true, cancelable: true }));
    (el as HTMLTextAreaElement).value += last;
    el.dispatchEvent(new CompositionEvent("compositionend", { data: last, bubbles: true }));
  }, body.slice(-1));
  for (let i = 0; i < 20; i++) {
    const { count } = await db.from("memos").select("id", { count: "exact", head: true }).eq("body", body);
    if (count === 1) return true;
    await page.waitForTimeout(250);
  }
  return false;
}

async function main() {
  const { client: db } = await signedInClient();
  const browser = await chromium.launch();
  let failed = false;
  try {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${base}/login`);
    await page.getByPlaceholder("이메일").fill(env("E2E_USER_EMAIL"));
    await page.getByPlaceholder("비밀번호").fill(env("E2E_USER_PASSWORD"));
    await page.getByRole("button", { name: "로그인" }).click();
    await page.waitForURL(`${base}/`);

    const save = await measureSave(page);
    const tabs = await measureTabs(page);
    const enter = await koreanEnterSaves(page, db);

    const row = (label: string, values: number[], limit: number) => {
      const ok = median(values) <= limit;
      failed ||= !ok;
      console.log(`${ok ? "통과" : "실패"}  ${label}: 중간값 ${median(values)}ms (기준 ${limit}ms) [${values.join(", ")}]`);
    };
    console.log(`대상: ${base}`);
    row("저장 → 목록에 보임", save.shown, LIMIT.shown);
    row("저장 → 서버 확인", save.confirmed, LIMIT.confirmed);
    row("탭 누름 → 탭 바뀜", tabs.tab, LIMIT.tab);
    row("탭 누름 → 목록 도착", tabs.tabList, LIMIT.tabList);
    failed ||= !enter;
    console.log(`${enter ? "통과" : "실패"}  한글 조합 중 Enter로 저장`);
  } finally {
    await browser.close();
    await cleanup(db);
    await db.auth.signOut();
  }
  process.exit(failed ? 1 : 0);
}

void main();
