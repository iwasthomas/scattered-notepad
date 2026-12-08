// 각 화면 맨 위의 세리프 제목 하나(MASTER 4절). 위 16px, 아래 12px.
export function PageTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="mt-4 mb-3 font-serif text-[28px] leading-[1.2] font-medium">{children}</h1>;
}
