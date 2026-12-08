// 회사/개인 탭. 선택한 탭은 쿠키 space에 두어 새로고침해도 유지합니다.
export const SPACES = ["company", "personal"] as const;
export type Space = (typeof SPACES)[number];
export const SPACE_LABEL: Record<Space, string> = { company: "회사", personal: "개인" };
export const SPACE_COOKIE = "space";

export function toSpace(value: string | undefined): Space {
  return value === "personal" ? "personal" : "company";
}
