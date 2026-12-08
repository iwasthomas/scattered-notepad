// 추가 ⑬: Authorization이 없거나 틀리면 401, 맞으면 200. 500(설정 누락)은 단위 시험에서 봅니다.
// 브라우저 없이 요청만 보내므로 한 프로젝트(chromium)에서만 돌립니다.
import { test, expect } from "@playwright/test";

test("keepalive: 헤더가 없거나 틀리면 401, 맞으면 200", async ({ request }) => {
  test.skip(test.info().project.name !== "chromium", "요청 시험이라 한 번만 실행");
  const secret = process.env.CRON_SECRET;
  if (!secret) throw new Error("CRON_SECRET가 없습니다(.env.local).");

  expect((await request.get("/api/keepalive")).status()).toBe(401);
  expect(
    (await request.get("/api/keepalive", { headers: { authorization: "Bearer wrong" } })).status(),
  ).toBe(401);

  const ok = await request.get("/api/keepalive", {
    headers: { authorization: `Bearer ${secret}` },
  });
  expect(ok.status()).toBe(200);
  const body = await ok.json();
  expect(Number.isNaN(Date.parse(body.last_ok_at))).toBe(false);
});
