import { expect, type Page } from "@playwright/test";
import { env } from "./supabase";

// 화면으로 시험 계정에 로그인합니다.
export async function login(page: Page) {
  await page.goto("/login");
  await page.getByPlaceholder("이메일").fill(env("E2E_USER_EMAIL"));
  await page.getByPlaceholder("비밀번호").fill(env("E2E_USER_PASSWORD"));
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL("/");
}
