// 메모를 저장한 뒤 목록의 행이 언제 생기고 사라지는지 기록합니다(PC, 휴대폰). 만든 메모는 끝에 지웁니다.
import { config } from "dotenv";
import { chromium, devices, type Page } from "@playwright/test";

config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });
const base = process.argv[2] ?? "http://localhost:3000";

async function main() {
  const { signedInClient, cleanup } = await import("./tests/e2e/helpers/supabase");
  const { client: db } = await signedInClient();
  const browser = await chromium.launch();

  for (const [label, opts] of [
    ["PC", { viewport: { width: 1280, height: 720 } }],
    ["휴대폰", devices["Pixel 7"]],
  ] as const) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    await page.goto(`${base}/login`);
    await page.getByPlaceholder("이메일").fill(process.env.E2E_USER_EMAIL!);
    await page.getByPlaceholder("비밀번호").fill(process.env.E2E_USER_PASSWORD!);
    await page.getByRole("button", { name: "로그인" }).click();
    await page.waitForURL(`${base}/`);
    await page.waitForTimeout(1000);

    const marker = `[e2e] 깜빡임 ${Date.now()}`;
    await page.evaluate(`(() => {
      const marker = ${JSON.stringify(marker)};
      const log = []; window.__log = log;
      const t0 = performance.now(); let last = "";
      const check = () => {
        const rows = [...document.querySelectorAll("li")].filter((li) => li.textContent.includes(marker));
        const state = rows.length === 0 ? "없음" : rows.map((li) => li.textContent.replace(marker, "").trim()).join(" | ");
        if (state !== last) { log.push((performance.now() - t0).toFixed(0) + "ms " + state); last = state; }
        requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    })()`);
    await page.locator("#memo").fill(marker);
    await page.getByRole("button", { name: "저장", exact: true }).click();
    await page.waitForTimeout(3500);
    const log = (await page.evaluate("window.__log")) as string[];
    console.log(`--- ${label}`);
    for (const line of log) console.log(line);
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
