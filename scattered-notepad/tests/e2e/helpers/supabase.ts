// 시험 계정으로 로그인한 supabase-js 클라이언트와 [e2e] 행 정리. RLS 때문에 운영 계정의 행에는 닿지 않습니다.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../src/lib/database.types";

export const PREFIX = "[e2e]";

export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name}가 없습니다(.env.local 또는 .env.test.local).`);
  return value;
}

export function newClient(): SupabaseClient<Database> {
  return createClient<Database>(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function signedInClient() {
  const client = newClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: env("E2E_USER_EMAIL"),
    password: env("E2E_USER_PASSWORD"),
  });
  if (error) throw error;
  return { client, userId: data.user.id };
}

// 메모를 먼저 지워야 분류철을 지울 수 있습니다(외래 키). 분류 이력은 메모와 함께 지워집니다.
export async function cleanup(client: SupabaseClient<Database>) {
  const memos = await client.from("memos").delete().like("body", `${PREFIX}%`);
  if (memos.error) throw memos.error;
  const folders = await client.from("folders").delete().like("name", `${PREFIX}%`);
  if (folders.error) throw folders.error;
}
