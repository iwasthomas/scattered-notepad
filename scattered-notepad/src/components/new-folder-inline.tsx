"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createFolder } from "@/lib/actions/folders";
import { DUPLICATE_FOLDER_NAME } from "@/lib/folder-ops";
import type { Space } from "@/lib/space";

export type NewFolder = { id: string; name: string };

const OFFLINE = "연결이 끊겨서 만들지 못했어요. 연결되면 다시 해 주세요.";
const GAP = 6; // "+ 새 분류철"과 창 사이
const EDGE = 12; // 화면 가장자리와 창 사이

// 분류철 바로 만들기(pages/capture.md). 분류철이 필요한 그 자리에서 이름만 적으면 만들어집니다(토스 원칙 Context Based·Easy to Answer).
// 평소에는 "+ 새 분류철" 버튼이고, 누르면 바로 아래(자리가 없으면 위)에 작은 유리 창이 떠서 이름만 묻습니다(2026-12-20 사용자 선택 시안 B).
// 창은 브라우저 popover라 좁은 왼쪽 칸이나 옮기기 창 밖으로 나와도 잘리지 않고, Esc·바깥 누르기로 닫힙니다.
// 할일 분류철인지는 묻지 않습니다(관리 화면에서만 만듦). place: 오류 문구 id 등에 쓰는 자리 이름(capture·pane·picker).
export function NewFolderInline({
  space,
  place,
  className,
  onCreated,
}: {
  space: Space;
  place: "capture" | "pane" | "picker";
  className: string;
  onCreated: (folder: NewFolder) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false); // 같은 Enter가 두 번 와도 한 번만 만듭니다
  const madeIt = useRef(false); // 만들어서 닫을 때는 초점을 만든 쪽(onCreated)에 맡깁니다
  const enterWhileComposing = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const popoverId = useId();
  const errorId = `new-folder-error-${place}`;

  // 그리기 전에 창을 띄우고 자리를 잡아, 화면 가운데에 잠깐 보였다가 옮겨지지 않게 합니다.
  useLayoutEffect(() => {
    const box = sheet.current;
    if (!open || !box) return;
    box.showPopover();
    const at = trigger.current!.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h } = box;
    const left = Math.min(Math.max(at.left, EDGE), window.innerWidth - w - EDGE);
    const below = at.bottom + GAP;
    const top = below + h <= window.innerHeight - EDGE ? below : Math.max(EDGE, at.top - GAP - h);
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    input.current?.focus();
  }, [open]);

  // Esc·바깥 누르기로 브라우저가 창을 닫으면 적던 이름을 비우고, 초점을 "+ 새 분류철"로 돌려줍니다.
  useEffect(() => {
    const box = sheet.current;
    if (!box) return;
    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState !== "closed") return;
      const hadFocus = box.contains(document.activeElement) || document.activeElement === document.body;
      const returnFocus = hadFocus && !madeIt.current;
      madeIt.current = false;
      setOpen(false);
      setName("");
      setError("");
      if (returnFocus) setTimeout(() => trigger.current?.focus(), 0);
    };
    box.addEventListener("toggle", onToggle);
    return () => box.removeEventListener("toggle", onToggle);
  }, []);

  const close = () => sheet.current?.hidePopover();

  async function submit() {
    if (busyRef.current) return;
    const value = input.current?.value.trim() ?? "";
    if (value === "") return close(); // 빈 이름이면 묻지 않고 닫습니다
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await createFolder(space, value, false);
      if (!result.ok) {
        setError(result.error === DUPLICATE_FOLDER_NAME ? "같은 이름이 있어요" : result.error);
        input.current?.focus();
        return;
      }
      // 만든 쪽(onCreated)이 초점을 옮기므로 초점을 돌려주지 않고 닫습니다.
      madeIt.current = true;
      close();
      onCreated(result.folder);
    } catch {
      setError(OFFLINE);
      input.current?.focus();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  // 이름이 비었거나 오류를 고치기 전에는 "만들기"를 흐리게 둡니다(만드는 중에는 막지 않음, MASTER 4절).
  const ready = name.trim() !== "" && !error;

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={() => setOpen(true)}
        className={`${className} aria-expanded:bg-accent-tint`}
      >
        + 새 분류철
      </button>
      <div
        ref={sheet}
        id={popoverId}
        popover="auto"
        role="dialog"
        aria-label="새 분류철"
        className="inset-auto m-0 w-[268px] max-w-[calc(100vw-24px)] rounded-sheet bg-glass px-4 pt-[18px] pb-4 text-foreground shadow-glass backdrop-blur-xl backdrop-saturate-[1.8] backdrop:bg-black/5"
      >
        {open && (
          <>
            <p className="text-center text-base font-semibold">새 분류철</p>
            <p className="mt-1 text-center text-[13px] text-muted-foreground">이름만 적으면 바로 만들어요</p>
            <input
              ref={input}
              value={name}
              readOnly={busy}
              placeholder="이름"
              aria-label="새 분류철 이름"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              enterKeyHint="done"
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError("");
              }}
              // 쓰기 칸과 같은 이유로, 한글 조합 중 Enter는 조합이 끝난(글자가 확정된) 뒤에 만듭니다.
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                if (event.nativeEvent.isComposing) enterWhileComposing.current = true;
                else void submit();
              }}
              onCompositionEnd={() => {
                if (!enterWhileComposing.current) return;
                enterWhileComposing.current = false;
                setTimeout(() => void submit(), 0);
              }}
              className={`mt-3.5 h-[42px] w-full rounded-full px-4 text-base outline-none placeholder:text-muted-foreground ${
                error ? "bg-danger-surface ring-[1.5px] ring-danger/50 ring-inset" : "bg-fill"
              }`}
            />
            {error && (
              <p id={errorId} aria-live="polite" className="mt-2 text-center text-[13px] text-danger">
                {error}
              </p>
            )}
            <div className={`grid grid-cols-2 gap-2 ${error ? "mt-2.5" : "mt-3.5"}`}>
              <button
                type="button"
                onClick={close}
                className="h-[42px] cursor-pointer rounded-full bg-fill font-medium transition-transform duration-100 ease-out active:translate-y-px"
              >
                닫기
              </button>
              <button
                type="button"
                disabled={!ready}
                onClick={() => void submit()}
                className="h-[42px] cursor-pointer rounded-full bg-accent font-semibold text-on-accent transition-[background-color,transform] duration-100 ease-out hover:bg-accent-hover active:translate-y-px disabled:cursor-default disabled:bg-accent-soft disabled:text-accent-faint disabled:active:translate-y-0"
              >
                {busy ? "만드는 중…" : "만들기"}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
