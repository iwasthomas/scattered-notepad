import Link from "next/link";
import { ChevronLeft } from "lucide-react";

// 분류철 안·미분류함 맨 위의 "분류철" 목록으로 돌아가는 링크.
export function BackToFolders() {
  return (
    <Link
      href="/folders"
      aria-label="분류철 목록으로"
      className="-mb-4 inline-flex min-h-11 cursor-pointer items-center gap-1 pr-3 text-sm text-muted-foreground hover:text-foreground hover:underline"
    >
      <ChevronLeft aria-hidden="true" size={18} strokeWidth={1.75} />
      분류철
    </Link>
  );
}
