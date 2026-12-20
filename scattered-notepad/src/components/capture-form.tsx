"use client";

import { ChevronRight, Folder } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  CaptureFolderChips,
  forgetFolder,
  rememberFolder,
  rememberNew,
  useCaptureFolder,
  type CaptureFolders,
} from "@/components/capture-folder";
import { FolderSheet } from "@/components/folder-picker";
import { PendingCount, flushPending } from "@/components/pending-sync";
import { Button } from "@/components/ui/button";
import { enqueue, pendingItems, type PendingMemo } from "@/lib/pending-queue";
import type { Space } from "@/lib/space";

const none: PendingMemo[] = [];

// 쓰기 칸(MASTER 4절 "쓰기 칸", pages/capture.md).
// 저장하면 전송 대기 목록에 먼저 쓰고, 쓰기에 성공하면 서버 응답을 기다리지 않고 쓰기 영역을 비웁니다.
export function CaptureForm({ space, folders }: { space: Space; folders: CaptureFolders | null }) {
  const [error, setError] = useState("");
  const [showFolders, setShowFolders] = useState(false);
  const [last, setLast] = useState<{ id: string; text: string } | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const saving = useRef(false);
  const folder = useCaptureFolder(space);
  const pending = useSyncExternalStore(pendingItems.subscribe, pendingItems.get, () => none);

  // PC(마우스·넓은 화면)는 화면이 열리면 커서가 쓰기 영역에 있습니다. 휴대폰은 키보드가 갑자기 올라오지 않게 두지 않습니다.
  useEffect(() => {
    if (window.matchMedia("(min-width: 48rem) and (pointer: fine)").matches) ref.current?.focus();
  }, []);

  async function save() {
    const box = ref.current!;
    if (saving.current) return; // 저장 중에 다시 누르면 같은 메모가 두 번 들어감
    if (box.value.trim() === "") {
      setError("메모를 적은 뒤 저장해 주세요.");
      return;
    }
    // 기기 저장소에 쓰는 동안 입력을 막습니다. 막지 않으면 그사이 새로 적은 내용을 아래에서 비워 버립니다.
    saving.current = true;
    box.readOnly = true;
    try {
      const body = box.value;
      const { id } = await enqueue({ space, body, folderId: folder?.id });
      setLast({ id, text: `${body.trim().split("\n", 1)[0].slice(0, 24)} (${folder?.name ?? "미분류"})` });
      box.value = "";
      setError("");
      void flushPending();
    } catch {
      setError("이 기기에 임시 저장하지 못했어요. 적은 내용은 그대로 있어요.");
    } finally {
      box.readOnly = false;
      saving.current = false;
    }
  }

  const enterWhileComposing = useRef(false);

  // Enter 저장. 빈 쓰기 영역에서는 오류를 띄우지 않고 무시합니다(버튼으로 저장할 때만 이유를 보여 줌).
  function saveByKey() {
    if (ref.current!.value.trim() === "") return;
    void save();
  }

  const lastWaiting = last !== null && pending.some((item) => item.id === last.id);

  return (
    <form
      className="flex min-h-0 flex-1 flex-col max-md:order-3 max-md:mx-3 max-md:mb-2 max-md:flex-none max-md:rounded-3xl max-md:bg-background max-md:p-4 max-md:shadow-[0_2px_16px_rgba(0,0,0,0.06)]"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {/* 화면에는 보이지 않고 화면 읽기 프로그램만 읽는 이름입니다(안내 문구와 뜻이 겹쳐서 화면에서는 뺌). */}
      <label htmlFor="memo" className="sr-only">
        새 메모
      </label>
      <textarea
        id="memo"
        ref={ref}
        placeholder="메모를 적어 주세요"
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "memo-error" : undefined}
        // 카카오톡 PC처럼 Enter는 저장, Shift+Enter는 줄바꿈(Ctrl+Enter도 저장). 휴대폰(손가락 입력)에서는 Enter가 줄바꿈이고 버튼으로 저장합니다.
        // 한글은 마지막 글자가 조합 중일 때 Enter를 누르게 되므로, 그때는 조합이 끝난(글자가 확정된) 뒤에 저장합니다.
        // 브라우저에 따라 조합을 끝낸 Enter가 한 번 더 오는데, 그때는 쓰기 영역이 이미 비어 있으므로 조용히 무시합니다.
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey) return;
          if (!window.matchMedia("(pointer: fine)").matches) return;
          event.preventDefault();
          if (event.nativeEvent.isComposing) enterWhileComposing.current = true;
          else saveByKey();
        }}
        onCompositionEnd={() => {
          if (!enterWhileComposing.current) return;
          enterWhileComposing.current = false;
          setTimeout(saveByKey, 0); // 확정된 글자가 쓰기 영역 값에 들어간 뒤
        }}
        onInput={() => {
          if (error) setError("");
        }}
        // 상자로 두르지 않고 위 굵은 선·아래 옅은 선 사이에 씁니다. 초점은 파랑 커서로 보입니다.
        // PC는 위 굵은 선을 목록 칸 검색 줄(53px)의 아래 선과 같은 높이에 둡니다(52px 내려 1px 선).
        className="mt-3 min-h-[calc(4lh+2rem)] w-full flex-1 resize-none max-md:mt-0 max-md:min-h-[calc(2lh+1.5rem)] max-md:max-h-40 max-md:flex-none max-md:rounded-2xl max-md:bg-canvas max-md:px-4 max-md:py-3 max-md:[field-sizing:content] max-md:border-b-0 border-b border-b-border md:border-t md:border-t-foreground bg-transparent py-4 text-lg leading-[1.8] whitespace-pre-wrap caret-accent placeholder:text-muted-foreground focus-visible:outline-none md:mt-[52px]"
      />
      {error && (
        <p id="memo-error" role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      {/* 휴대폰은 위 목록에 바로 나타나므로 화면 읽기 프로그램에만 알립니다. */}
      <p aria-live="polite" className="sr-only">
        {last && `방금 저장: ${last.text}${lastWaiting ? " (전송 대기)" : ""}`}
      </p>
      {/* PC는 분류철 칸 줄을 펼쳐 둡니다. 휴대폰은 저장 옆 버튼 하나로 아래 창에서 고릅니다(2026-12-20 사용자 선택 시안 A). */}
      <div className="mt-4 hidden md:block">
        <CaptureFolderChips space={space} folder={folder} folders={folders} />
      </div>
      <div className="mt-3 flex items-center gap-2 md:mt-4 md:justify-end md:gap-4">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`저장할 분류철: ${folder?.name ?? "미분류"}`}
          onClick={() => setShowFolders(true)}
          className="flex min-h-14 max-w-[45%] shrink-0 cursor-pointer items-center gap-1 rounded-2xl bg-canvas px-3 text-[14px] md:hidden"
        >
          <Folder aria-hidden="true" size={24} strokeWidth={1.75} className="shrink-0 text-muted-foreground" />
          <span className="truncate">{folder?.name ?? "미분류"}</span>
          <ChevronRight aria-hidden="true" size={24} strokeWidth={1.75} className="shrink-0 text-muted-foreground" />
        </button>
        <PendingCount />
        <kbd className="hidden font-sans text-[13px] text-muted-foreground md:inline">Enter</kbd>
        <Button variant="primary" type="submit" className="flex-1 max-md:min-h-14 max-md:rounded-2xl max-md:text-[17px] md:flex-none">
          저장
        </Button>
      </div>
      {showFolders && (
        <FolderSheet
          space={space}
          title="저장할 분류철"
          currentId={folder?.id ?? null}
          onClose={() => setShowFolders(false)}
          onPick={async (picked, created) => {
            if (created && picked) rememberNew(space, picked);
            else rememberFolder(space, picked);
            return "";
          }}
          onRenamed={(renamed) => renamed.id === folder?.id && rememberFolder(space, renamed)}
          onDeleted={(id) => forgetFolder(space, id)}
        />
      )}
    </form>
  );
}
