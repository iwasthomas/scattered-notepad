import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

// .env.local(앱 키) 다음 .env.test.local(시험 계정) 순서로 읽습니다. 시험 코드는 process.env만 봅니다.
config({ path: ".env.local", quiet: true });
config({ path: ".env.test.local", quiet: true });

export default defineConfig({
  testDir: "tests/e2e",
  // 운영 프로젝트의 시험 계정 데이터를 공유하므로 한 번에 하나씩 돌립니다.
  workers: 1,
  fullyParallel: false,
  use: { baseURL: "http://localhost:3000" },
  webServer: {
    command: "npm run build && npm run start",
    url: "http://localhost:3000",
    reuseExistingServer: false,
    timeout: 180_000,
  },
  projects: [
    // RLS가 깨졌으면 정리 코드의 보호가 성립하지 않으므로, 실패하면 나머지 프로젝트는 실행되지 않습니다.
    { name: "rls", testMatch: /rls\.spec\.ts/ },
    {
      name: "chromium",
      testIgnore: /rls\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["rls"],
    },
    {
      name: "mobile",
      testIgnore: /rls\.spec\.ts/,
      use: { ...devices["Pixel 7"] },
      dependencies: ["rls"],
    },
  ],
});
