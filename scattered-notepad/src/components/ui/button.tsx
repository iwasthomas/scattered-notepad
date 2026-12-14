import type { ButtonHTMLAttributes } from "react";

// MASTER 4절. 기본(검은 알약)은 한 화면에 하나만. 요청 중에도 disabled로 두지 않습니다.
const VARIANTS = {
  primary: "bg-primary text-on-primary font-medium hover:bg-primary-hover active:opacity-90",
  secondary: "bg-surface text-foreground border border-border hover:bg-surface-raised active:bg-surface-sunken",
  danger: "bg-surface text-danger border border-danger hover:bg-danger-surface active:bg-danger-surface",
} as const;

export function Button({
  variant = "secondary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) {
  return (
    <button
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-5 transition-colors duration-150 ease-out ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
