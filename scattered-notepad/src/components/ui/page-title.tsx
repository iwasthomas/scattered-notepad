// 단독 화면(분류철·완료·보관·설정 등) 맨 위의 제목 하나(MASTER 4절). 18px, 굵기 500.
export function PageTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="mt-4 mb-3 text-lg leading-[1.3] font-medium">{children}</h1>;
}
