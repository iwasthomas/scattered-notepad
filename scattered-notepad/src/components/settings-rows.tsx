"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { flushPending } from "@/components/pending-sync";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/actions/auth";
import { pendingCount } from "@/lib/pending-queue";

// 설정 화면의 구분선 행: 왼쪽에 제목과 보조 설명, 오른쪽에 버튼 또는 상태.
export function SettingsRow({
  title,
  description,
  children,
  warn = false,
}: {
  title: string;
  description: ReactNode;
  children?: ReactNode;
  warn?: boolean;
}) {
  return (
    <li
      className={`flex flex-wrap items-center justify-between gap-3 border-b border-border py-3 ${warn ? "bg-warning-surface px-3 text-accent" : ""}`}
    >
      <div>
        <p className="font-medium">{title}</p>
        <p className={`text-sm ${warn ? "" : "text-muted-foreground"}`}>{description}</p>
      </div>
      {children}
    </li>
  );
}

const usePending = () => useSyncExternalStore(pendingCount.subscribe, pendingCount.get, () => 0);

export function ExportRow() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch("/api/export");
      if (!response.ok) throw new Error(String(response.status));
      // 중간에 끊긴 응답은 blob()에서 실패하므로 반쪽 파일은 저장되지 않습니다.
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download =
        response.headers.get("content-disposition")?.match(/filename="(.+)"/)?.[1] ?? "scattered-notepad.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsRow
      title="내보내기"
      description={
        failed ? (
          <span role="alert" className="text-danger">
            내려받지 못했습니다. 다시 시도해 주세요.
          </span>
        ) : (
          "모든 메모를 JSON 파일 하나로 받습니다."
        )
      }
    >
      <Button onClick={download}>{busy ? "받는 중…" : "받기"}</Button>
    </SettingsRow>
  );
}

export function PendingRow() {
  const count = usePending();
  return (
    <SettingsRow title="전송 대기" description={`${count}건`}>
      {count > 0 && <Button onClick={() => void flushPending()}>지금 보내기</Button>}
    </SettingsRow>
  );
}

export function LogoutRow() {
  const count = usePending();
  const [confirming, setConfirming] = useState(false);
  const ask = confirming && count > 0;

  return (
    <SettingsRow
      title="로그아웃"
      description={
        ask ? (
          <span role="alert" className="text-danger">
            전송하지 않은 메모 {count}건이 이 기기에 남아 있습니다. 다시 로그인하면 전송됩니다.
          </span>
        ) : (
          "이 기기에서만 로그아웃합니다."
        )
      }
    >
      {ask ? (
        <div className="flex gap-2">
          <Button onClick={() => setConfirming(false)}>취소</Button>
          <Button variant="danger" onClick={() => void signOut()}>
            그래도 로그아웃
          </Button>
        </div>
      ) : (
        <Button onClick={() => (count > 0 ? setConfirming(true) : void signOut())}>로그아웃</Button>
      )}
    </SettingsRow>
  );
}
