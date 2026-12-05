"use client";

import { useActionState } from "react";
import { signIn } from "@/lib/actions/auth";

export default function LoginPage() {
  const [state, action, pending] = useActionState(signIn, null);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-4 p-6">
      <h1 className="text-xl font-bold">로그인</h1>
      <form action={action} className="flex flex-col gap-3">
        <input className="rounded border p-3" name="email" type="email" placeholder="이메일" autoComplete="username" required />
        <input className="rounded border p-3" name="password" type="password" placeholder="비밀번호" autoComplete="current-password" required />
        <button className="rounded border p-3 font-bold" disabled={pending}>
          {pending ? "로그인 중…" : "로그인"}
        </button>
      </form>
      {state?.error && <p role="alert">{state.error}</p>}
    </main>
  );
}
