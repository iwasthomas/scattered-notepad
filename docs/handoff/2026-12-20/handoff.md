# 핸드오프: 분류철 기본 조작 (2026-12-20)

다음 세션이 이 문서만 읽고 이어 갈 수 있게 썼습니다. 근거는 파일 경로와 행 번호로 남겼습니다. 이전 대화 기록은 다시 읽지 않아도 됩니다.

## 1. 지금 상태

| 항목 | 값 |
|---|---|
| 운영 주소 | https://scattered-notepad.vercel.app |
| 운영 배포 | `dpl_EpF5xwLjUndVB7ZNnVip3o7wmoGA` (함수 리전 `icn1`) |
| 직전 배포(되돌릴 곳) | `dpl_5m7FCah2yvfjYWV9F3RsuxAgxtdc` |
| `main` | `eeb74ce`, 원격(origin/main)과 같음 |
| 단위 시험 | 43개 통과 |
| 마지막 운영 측정(`npm run measure:prod`) | 저장→목록 69ms, 저장→서버 271ms, 탭 전환 35ms, 탭→목록 519ms, 한글 Enter 통과(종료 코드 0) |

이번 세션에서 `main`에 올린 커밋:

*   `950bca9` 새 분류철 유리 창(시안 B), 저장할 때 깜빡임 제거, 코드 리뷰 지적 수정
*   `eeb74ce` 분류철을 고르면 바로 옮기고 카드를 닫으며, 목록에서 사라지지 않게 고침

커밋하지 않고 남겨 둔 것(이번 세션이 만든 것이 아님, 건드리지 않음):

*   `.claude/settings.json`: context7·vercel·supabase 플러그인 줄이 지워진 변경. 누가 바꿨는지 모릅니다. 사용자에게 묻기 전에는 커밋하지 않습니다.
*   추적하지 않는 파일: `.claude/launch.json`, `.claude/skills-off/`, `.claude/skills/design-taste-frontend/`, `docs/designs/mockups/new-folder-pane-options.png`·`-v2.png`(고르지 않은 시안), `scattered-notepad/egm_lite_alternatives.md`, `session-report-20261214-2344.html`

## 2. 사용자가 지적한 문제와 확인한 사실

사용자 말(원문): "분류철 변경한거 이름 평생 못바꿈? 생성된 분류철 어떻게 지워 꾸욱 누르고 지우는거 이런 기본적인거 안되는건지?", "분류철 바꾸면 팝업 닫혀야지", "저장을 안하면 분류철이 안바뀌네", "원래 각분류철에 왼쪽에 색상같은게 있었던거같은데요 혹은 이모지나".

| 지적 | 확인한 사실(근거) | 상태 |
|---|---|---|
| 분류철을 고르면 창이 안 닫힘, 저장해야 바뀌는 것 같음 | 운영 재현: 고르면 DB는 바로 바뀌지만 메모 카드가 열린 채 남았고, 닫으면 "전체" 목록에서 메모가 사라졌다가 새로고침해야 나타남(`memo-list.tsx`의 `leave()`가 서버 목록의 메모까지 숨김) | **고침**(`eeb74ce`). 운영에서 휴대폰·PC 재현 스크립트로 다시 확인 |
| 분류철 이름을 못 바꿈 | 이름 바꾸기는 분류철 화면 `/folders/[id]`의 `folder-header.tsx:38`에만 있음. 설계 문서 `docs/designs/scattered-notepad.md` 580행이 그렇게 정함 | 남음 |
| 길게 눌러 지우기가 없음 | 삭제는 `/folders` 아래 "보관된 분류철"에서, 보관했고 비어 있는 분류철만 가능(`folder-overview.tsx:200`). 설계 문서 127행 규칙이고, DB 외래 키(`on delete no action`, 484행)가 메모가 든 분류철 삭제를 거부함 | 남음, **결정 필요** |
| 분류철 색·이모지가 예전에 있었음 | git 기록(`git log -S emoji`, 커밋 메시지), DB `folders` 스키마(`supabase/migrations/20261126000100_core_schema.sql`), 설계 문서 어디에도 없음. `folders`에는 이름만 있음. 예전 노랑은 선택된 메뉴 표시색(설계 문서 423행) | 없던 기능. 넣으려면 DB 칸 추가 |

### egm 리뷰로 왜 못 잡았나

egm은 설계 문서를 리뷰어들에게 따로 읽혀 문서 안의 빈 곳과 모순을 찾습니다. 앱을 실행하지 않습니다. 이번 문제는 문서가 빠뜨린 것이 아니라 문서가 그렇게 정한 것(580행, 127행)이라 egm 범위 밖입니다. 빠진 절차는 **실제 앱에서 기본 조작을 하나씩 해 보는 점검**입니다(아래 4절 ④).

### Obsidian과의 비교 (사용자 질문, 답은 아직 없음)

설계 문서 16행: 작성자는 기존 노트 도구를 먼저 써 보지 않기로 했고, 이 앱은 개발 연습을 겸하며, "기존 도구로 충분한가"는 폐기 조건이 아닙니다. 이 앱이 나은 점은 문제 정의(설계 문서 "The Problem")의 세 가지뿐입니다: 회사 PC·집·휴대폰 어디서든 설치 없이 바로 적기, 한글 부분 검색, 완료 기록(주간보고). 분류철 정리 기능은 지금 Obsidian보다 못합니다. 사용자는 "계속 다듬을지, Obsidian으로 옮길지"에 아직 답하지 않았습니다.

## 3. 사용자가 정해야 할 것 (다음 세션 시작 때 하나씩 묻기)

1.  **계속 다듬을지**: 이 앱을 계속 다듬을지, 내보내기(`/api/export` + `npm run export:md`)로 Obsidian에 옮기는 쪽을 먼저 따질지.
2.  **메모가 든 분류철을 지울 때**: 기본안은 "확인 창에 메모 N개를 보여 주고, 지우면 그 메모들은 미분류로 옮김"입니다. 설계 문서 127행 규칙("빈 분류철만 영구 삭제")을 바꾸는 일이라 사용자 결정이 필요합니다. 보관(`archived_at`) 흐름을 남길지도 함께 정합니다.
3.  **분류철 구분 표시**: 색 점(8색 정도) / 이모지 / 둘 다. 시안으로 보여 주고 고르게 합니다.

## 4. 다음 할 일 (순서대로)

시안 먼저 규칙: 화면이 바뀌는 일은 HTML 시안을 Playwright로 PNG로 그려 직접 본 뒤 보여 주고, 사용자가 고르면 그대로 만듭니다. 만든 뒤 실제 앱 캡처를 찍어 시안과 다른 점을 말합니다.

1.  **분류철 이름 바꾸기·지우기를 그 자리에서**: 휴대폰은 분류철 줄을 길게 누르면, PC는 오른쪽 클릭 또는 행 끝 "…"를 누르면 "이름 바꾸기 · 삭제"가 나옵니다. 놓일 곳: PC 왼쪽 분류철 칸(`folder-pane-view.tsx`), 쓰기 칸 아래 분류철 줄(`capture-folder.tsx`), 분류철 옮기기 창(`folder-picker.tsx`), 분류철 화면(`/folders`). 이름 바꾸기는 그 행이 바로 입력칸이 되는 방식과 유리 창(`new-folder-inline.tsx`와 같은 모양) 중 시안으로 고릅니다. 서버 액션은 이미 있습니다(`src/lib/actions/folders.ts`: `renameFolder`, `setFolderArchived`, `deleteFolderPermanently`).
2.  **분류철 색·이모지**: 3절 3번 결정 뒤. 마이그레이션은 저장소 루트 `supabase/migrations/`에 추가하고, 추가 뒤 `npm run gen:types`로 `database.types.ts`를 다시 만들고, `rls-reviewer` 에이전트로 RLS가 넓어지지 않았는지 봅니다. 큰 마이그레이션 전에는 `pg_dump` 백업을 한 번 더 합니다(`scattered-notepad/CLAUDE.md`).
3.  **메모가 든 분류철 삭제**: 3절 2번 결정 뒤. DB 규칙(외래 키)을 바꿀지, 앱에서 먼저 메모를 미분류로 옮기고 지울지 정합니다. 옮김은 트리거가 `classification_events`에 이력으로 남깁니다(설계 문서 127행).
4.  **기본 조작 점검표 e2e**: 메모와 분류철 각각에 대해 "만들기·이름 바꾸기·옮기기·지우기·되돌리기"를 사용자가 보고 있는 자리에서 할 수 있는지, 고르면 바로 적용되고 창이 닫히는지 확인하는 시험. 휴대폰(Pixel 7)과 PC 둘 다.
5.  설계 문서와 `design-system/pages/*.md`를 결정에 맞게 고칩니다(127행, 580행 등). 설계 문서의 결정과 다르게 만들게 되면 먼저 사용자에게 알립니다.

## 5. 아직 고치지 않은 것 (고칠지 사용자에게 먼저 묻기)

사용자가 처음부터 알고 있던 것:

*   글래스·카드·탭 바 값(`rounded-2xl/3xl`, `bg-white/55`, 그림자 등)이 `@theme` 토큰이 아니라 컴포넌트에 직접 들어감(`app-nav.tsx:34, 66` 등). `scattered-notepad/CLAUDE.md` 규칙 위반. 이번 세션의 새 분류철 창 값은 `globals.css` `@theme`에 토큰으로 넣었습니다.
*   하단 여백 80px이 `src/app/(app)/layout.tsx:22`, `capture-screen.tsx:25`, `app-nav.tsx`에 따로 박혀 있음.
*   iOS에서 키보드가 올라와도 `h-dvh`가 줄지 않아 쓰기 칸·저장 버튼이 가릴 수 있음.
*   검색·분류철·완료 화면은 아직 토스식 면이 아님.

코드 리뷰(이번 세션)에서 나왔지만 결정이 필요해 남긴 것:

*   설계 문서가 화면 변경을 따라가지 못함: 192행·570행("휴대폰은 목록 없이 방금 저장 줄")은 이제 틀림(휴대폰도 목록이 있음). "E2 전 확정 사항"과 423·424행도 PR #1 변경이 반영 안 됨. `capture.md`의 "최소 4줄/방금 저장 줄" 문구도 오래됨.
*   글래스 탭 바: 아이콘 22px(토스 기준 24~40px), 다크 모드 색 없음, 55% 불투명이라 11px 글자가 흐릴 수 있음.
*   `app-nav.tsx`의 `duration-200`·`active:scale-95`는 MASTER 5절(100~150ms, 1px 이동만)과 다름.
*   쓰기 칸은 아래, 새 메모는 목록 맨 위라 눈이 화면 끝에서 끝으로 움직임.
*   알약 탭이 완료·분류철·보관 화면에도 나옴, 휴대폰 목록이 주소의 `?folder=`·`?q=`를 따라가지만 휴대폰에는 그걸 보여 줄 곳이 없음.
*   작은 것: `swipe-nav.tsx`의 `ORDER`가 `app-nav.tsx`의 메뉴 목록과 중복, 쓰지 않는 `[data-no-swipe]`, 시험 도우미 `openFolders`가 `capture.spec.ts`와 `new-folder.spec.ts`에 중복.

## 6. 작업 방법과 함정

*   **배포**: `scattered-notepad/` 폴더 안에서 `npx vercel deploy --prod --yes`. 저장소 루트·Git 연동으로 배포하지 않습니다(Root Directory 설정이 없어 404). Vercel 프로젝트 설정과 `vercel.json`의 `"regions": ["icn1"]`은 바꾸지 않습니다. 배포 뒤 `npx vercel inspect scattered-notepad.vercel.app`으로 id와 `[icn1]`, curl로 `/`→307 `/login`, `/login`→200, 그리고 `npm run measure:prod`.
*   **롤백 뒤 첫 배포**는 운영 주소가 자동으로 안 바뀔 수 있습니다. 그때는 `npx vercel promote <dpl_id> --yes`.
*   **e2e 로그인 한도**: 전체 e2e는 로그인을 약 100번 해서 Supabase 로그인 한도(`Request rate limit reached`)에 걸립니다. 파일 단위로 돌리고(예: `npx playwright test tests/e2e/folders.spec.ts`), 걸리면 5~6분 기다린 뒤 `--last-failed`로 다시 돌립니다. 3000번 포트를 쓰는 서버가 있으면 먼저 끕니다.
*   **점검 스크립트**: `docs/handoff/2026-12-20/scripts/`. `scattered-notepad/` 안으로 복사해 `npx tsx ./<파일>.ts [주소]`로 돌리고 끝나면 지웁니다(가져오기가 `./tests/e2e/helpers/supabase` 상대 경로라서). 만드는 행은 `[e2e]`로 시작해 끝에 지워집니다.
    *   `observe-save.ts`: 메모 저장 직후 목록 행이 언제 생기고 사라지는지 프레임 단위로 기록(깜빡임 확인)
    *   `repro-move.ts`: 메모 카드에서 분류철을 바꾸는 흐름 재현(카드 단계는 `eeb74ce` 이후 카드가 닫히므로 고쳐 써야 함)
    *   `capture-newfolder.ts`: 새 분류철 창 실제 화면 캡처(로컬 3000번)
    *   `newfolder-mock3.html`: 시안 3차 HTML(시안을 PNG로 그리는 틀로 재사용)
    *   tsx로 돌릴 때 `page.evaluate`에 함수를 넘기면 `__name is not defined`가 납니다. 문자열로 넘깁니다.
*   **시안 참고**: Mobbin 무료 계정은 검색마다 위 2~3개 화면만 보이고 인기 앱 목록은 잠겨 있습니다. 내장 브라우저에 사용자가 로그인해 둔 상태입니다. 3차 시안에서 참고한 앱: Apple Music iOS 26(New Folder 창), Clay(목록에 바로 생기는 New Folder), StackAI(칸 위 + New Folder), Google Maps(토널 + New list), Dropbox(Create folder).

## 7. 사용자 선호 (이 세션에서 확인)

*   답변·커밋 메시지·화면 문구 모두 한국어. 커밋은 korean-commit 형식("작업:" 줄 포함).
*   토스 UX 기준: 고르면 바로 적용하고 창을 닫음, 따로 저장을 누르게 하지 않음, 필요한 그 자리에서 처리(다른 화면으로 보내지 않음).
*   기본 조작(이름 바꾸기, 지우기, 길게 누르기)이 빠지면 강하게 지적합니다. 새 기능을 만들 때 이 기본부터 갖춥니다.
*   이 세션에서는 PR 없이 `main`에 바로 커밋·푸시하라고 했고, 고친 뒤 바로 배포해 폰으로 확인하길 원했습니다. 다음 세션에서도 같은지 한 번 확인합니다.
*   오래 걸리면 불편해합니다. 진행 상황을 짧게 알리고, 기다리는 시간(e2e·빌드)은 미리 말합니다.
*   칭찬·맞장구 없이 근거로 말하기를 원합니다.
