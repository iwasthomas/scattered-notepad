// 추가 ⑬의 500: CRON_SECRET이 없는 서버는 빈 Bearer를 받아들이지 않고 500을 돌려줍니다.
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../src/app/api/keepalive/route";

const call = (authorization?: string) =>
  GET(
    new Request("http://localhost/api/keepalive", {
      headers: authorization ? { authorization } : {},
    }),
  );

describe("GET /api/keepalive", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("CRON_SECRET이 없으면 500", async () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await call("Bearer ");
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "cron_secret_not_configured" });
  });

  it("헤더가 없거나 틀리면 DB를 부르지 않고 401", async () => {
    vi.stubEnv("CRON_SECRET", "right");
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect((await call("right")).status).toBe(401);
  });
});
