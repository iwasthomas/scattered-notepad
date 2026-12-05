import { signOut } from "@/lib/actions/auth";

// 게이트용 임시 화면: 저장하지 않고 DB를 조회하지 않습니다.
export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-6">
      <textarea className="min-h-40 rounded border p-3" placeholder="메모 입력 (시험용, 저장되지 않음)" />
      <form action={signOut}>
        <button className="rounded border px-4 py-2">로그아웃</button>
      </form>
    </main>
  );
}
