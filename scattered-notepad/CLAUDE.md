# scattered-notepad 작업 규칙

@AGENTS.md

*   **화면(페이지)이나 UI 컴포넌트를 만들거나 고치기 전에** `design-system/MASTER.md`를 먼저 읽습니다. 만들려는 화면에 `design-system/pages/<화면>.md`가 있으면 그 파일도 읽고, 그 파일의 규칙이 MASTER보다 우선합니다.
*   색, 글꼴, 간격, 모서리 값은 MASTER의 값만 씁니다(`globals.css`의 `@theme` 변수로 두고 컴포넌트에서 값을 직접 쓰지 않음). 새 화면에서만 다른 규칙이 필요하면 MASTER를 고치지 말고 `design-system/pages/`에 그 화면 파일을 새로 만듭니다.
*   화면 틀(메뉴 위치, 화면 목록, 이동 경로)은 `../docs/designs/scattered-notepad.md`의 "E2 전 확정 사항"이 기준입니다. 디자인 시스템이 틀을 바꾸자고 하면 적용하지 말고 먼저 사용자에게 묻습니다.
*   설계 문서(`../docs/designs/scattered-notepad.md`)의 결정이 이 폴더의 파일과 다르면 사용자에게 알립니다.
*   화면 작업은 taste-skill(`../.claude/skills/design-taste-frontend`) 기준입니다. frontend-design은 이 프로젝트에서 껐고(`../.claude/settings.json`), ui-ux-pro-max도 꺼 둡니다.

## 명령 (이 폴더에서)

*   `npm run dev` / `build` / `lint` / `typecheck`
*   `npm test`(vitest, `tests/unit`), `npm run test:e2e`(Playwright, 아래 "실행·배포"와 "함정" 참고)
*   `npm run gen:types`: 원격 Supabase에서 `src/lib/database.types.ts`를 다시 만듭니다. 손으로 고치지 않습니다.
*   `npm run export:md`: 메모를 Markdown으로 내보내는 스크립트

## 구조

*   `src/app/(app)/`: 로그인 뒤 화면(입력 `/`, search, folders, done, archive, settings). `src/app/api/`: `export`, `keepalive`(Vercel cron이 하루 1회 호출, `CRON_SECRET`으로 보호)
*   `src/lib/actions/`: 서버 액션. 모두 `run.ts`의 `run()`을 거쳐 `Result`를 돌려주고, 쓰기에 성공하면 화면들을 `revalidatePath`로 갱신합니다.
*   `src/lib/*-ops.ts`: DB 읽기·쓰기 로직, `src/lib/pending-queue.ts`: 오프라인 전송 대기
*   `src/proxy.ts`: 로그인 확인(Next의 proxy, 예전 middleware). 데이터 보호는 RLS가 맡습니다.
*   DB 마이그레이션은 저장소 루트의 `../supabase/migrations/`, 백업은 `../backup/`(git 제외, `pg_dump` 주 1회, 큰 마이그레이션 전 한 번 더)

## 환경 변수

*   `.env.local`(앱 키)과 `.env.test.local`(시험 계정). 필요한 이름은 `.env.example`에 있습니다. 둘 다 git에서 제외됩니다.

## 실행·배포

*   배포는 `npx vercel deploy --prod --yes`(scattered-notepad 폴더에서). Vercel CLI는 전역 설치돼 있지 않습니다.
*   배포가 끝나면 `npm run measure:prod`로 실제 사이트의 저장·탭 전환 속도와 한글 Enter 저장을 재고 숫자를 보고합니다. 기준을 넘으면 종료 코드 1입니다.
*   `vercel.json`의 `"regions": ["icn1"]`을 지우지 않습니다. Supabase가 서울이라, 빠지면 미국(iad1)에서 돌아 저장이 약 1.9초로 느려집니다(2026-12-08 측정).
*   e2e(`npx playwright test`)는 빌드한 뒤 3000번 포트에 서버를 띄웁니다. 3000번을 이미 쓰는 서버가 있으면 먼저 끕니다. 시험 계정은 `.env.test.local`에 있고, 만드는 행은 `[e2e]`로 시작해야 정리됩니다.

## 함정

*   e2e는 `rls.spec.ts`가 먼저 돌고, 실패하면 나머지(chromium, Pixel 7 mobile)는 실행되지 않습니다. 운영 DB의 시험 계정을 공유하므로 한 번에 하나씩(`workers: 1`) 돌립니다.
*   입력창의 Enter 처리에서 `event.nativeEvent.isComposing`인 Enter를 그냥 무시하면 한글 메모는 Enter로 거의 저장되지 않습니다(마지막 글자가 늘 조합 중). 조합이 끝난 뒤(`compositionend`) 처리합니다. e2e의 `keyboard.type`은 조합을 만들지 않으므로 이벤트를 직접 보내 시험합니다.
*   e2e에서 오류 문구는 `getByRole("alert")`가 아니라 id로 찾습니다. Next.js 화면 이동 안내도 `role="alert"`입니다.
*   psql로 한글 SQL을 실행할 때는 UTF-8 파일로 저장해 `-f`로 넘기고 `PGCLIENTENCODING=UTF8`을 줍니다. 명령줄 인자로 넘기면 CP949로 깨집니다.
