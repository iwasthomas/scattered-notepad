import type { ButtonHTMLAttributes } from "react";

// MASTER 4절. 기본(파랑 저장)은 한 화면에 하나만. 요청 중에도 disabled로 두지 않습니다.
// 높이는 휴대폰 44px(기본은 48px), PC 36px(기본은 40px). 누르면 1px 아래로만 움직입니다.
const VARIANTS = {
  primary: "min-h-12 px-8 text-base font-medium bg-accent text-on-accent hover:bg-accent-hover md:min-h-10",
  secondary: "min-h-11 px-4 bg-background text-foreground border border-border-strong hover:bg-surface-sunken md:min-h-9",
  danger: "min-h-11 px-4 bg-background text-danger border border-danger hover:bg-danger-surface md:min-h-9",
} as const;

export function Button({
  variant = "secondary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      className={`inline-flex cursor-pointer items-center justify-center rounded-box transition-[background-color,transform] duration-100 ease-out active:translate-y-px ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
