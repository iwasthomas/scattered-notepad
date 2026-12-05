"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_previous: { error: string } | null, formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) return { error: error.message };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  // 이 기기의 세션만 끝냅니다. 기본값(global)은 다른 기기까지 로그아웃시킵니다.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
