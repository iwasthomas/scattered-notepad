import { Check } from "lucide-react";

// 완료 체크 상자(design-system/pages/done.md). 눌리는 영역 44px 안에 20px 상자.
// 체크되면 기본 채움(검정) 위에 흰 체크 SVG, 아니면 흰 면에 입력 테두리. 색만이 아니라 체크 모양으로도 구분합니다.
export function CheckBox({
  checked,
  label,
  onClick,
  describedBy,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      onClick={onClick}
      className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-surface-sunken"
    >
      <span
        aria-hidden="true"
        className={`flex size-5 items-center justify-center rounded-[var(--radius-check)] border transition-colors duration-150 ease-out ${
          checked ? "border-primary bg-primary text-on-primary" : "border-border-strong bg-surface"
        }`}
      >
        {checked && <Check size={14} strokeWidth={2.5} />}
      </span>
    </button>
  );
}
