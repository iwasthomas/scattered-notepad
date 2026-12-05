# Stage 9: Implementation Readiness 리뷰 보고서

*   **대상**: `docs/designs/scattered-notepad.md` DetailedRange 378~576행 (Stage 8 재검토 반영 뒤 기준)
*   **날짜**: 2026-12-05
*   **리뷰어**: `egm-implementation-readiness`(IR), `egm-codebase-details`(CD), `egm-style`(ST). 모두 새 컨텍스트, 3명 모두 완료
*   **GoldfishContext**: `concepts_brief.md`, `tasklist.md`, `supabase/migrations/20261125000000_spike_keepalive.sql`, `supabase/config.toml`
*   **판정**: 불합격. 중복 제거 뒤 Blocker 4, Major 16, Nit 9
*   **심각도**: 리뷰어마다 다르면 높은 쪽을 적었습니다.
*   **확인 범위**: 정적 검토입니다. SQL·코드는 실행하지 않았고 라이브러리 동작은 공식 문서와 대조하지 않았습니다.

## Blocker

| ID | 내용 | 행 | 권고 | 리뷰어 |
|---|---|---|---|---|
| B1 | 게이트 범위 "파일 6~12 중 최소"로는 게이트를 실행할 수 없음. 설정(4), 입력창(14), manifest·아이콘(20)이 범위 밖이고 배포 절차가 없음 | 193, 384 | 정확한 파일 목록, 임시 입력창, 서비스 워커 포함 여부, Vercel 배포 절차 명시 | IR, CD, ST |
| B2 | 월간 완료 목록의 끝 경계 오류. `timestamptz`에 한 달을 UTC 기준으로 더하면 2026년 3월은 3월 29~31일이 빠짐 | 150, 420 | `(date_trunc(...) + interval) at time zone 'Asia/Seoul'`, 월 경계 시험 추가 | CD |
| B3 | 미분류함을 보는 화면·경로가 없음 | 191, 457, 496 | 경로, 쿼리, 탭 결정 방식 명시 | IR (CD, ST는 Major) |
| B4 | "건수와 본문 해시가 DB와 일치"를 확인할 절차가 없음. 변환 스크립트는 DB에 접속하지 않고 해시 방식도 미정 | 56, 533, 570 | export에 DB 해시를 넣거나 Goal을 "JSON 대비"로 좁힘 | ST (IR, CD는 Major) |

## Major

| ID | 내용 | 행 | 권고 | 리뷰어 |
|---|---|---|---|---|
| J1 | `memos.user_id`·`space` 등의 타입, `not null`, 기본값, FK 누락. `space`가 NULL이면 복합 FK가 검사되지 않음 | 399~401 | 네 테이블의 모든 열을 같은 형식으로 명시 | IR, ST |
| J2 | `pg_trgm` 생성문과 `norm_text` 식이 없음 | 397, 404 | `create extension if not exists ... with schema extensions`, 함수 SQL 전문 | IR, ST, CD(Nit) |
| J3 | 전송 대기 실패 처리 미정: 빈 본문, 액션 호출 reject, 계속/중단, 영구 실패 항목 | 400, 464~486 | `enqueue` 전 검사와 오류별 처리 명시 | IR, CD, ST |
| J4 | 세션 만료·로그아웃 때의 대기 목록 동작 미정 | 75, 445, 486 | 만료 감지, 로그인 안내, 대기분 처리 | IR, CD |
| J5 | 저장·이동·완료 뒤 화면 갱신 방식, 대기 건수 공유, `pending-sync` 위치 없음 | 462~486 | 액션별 갱신 호출과 마운트 위치 | IR, CD |
| J6 | 목록 함수의 필터·정렬·상한 없음. `max_rows=1000`에서 조용히 잘림. 검색 결과의 분류철 이름 경로 없음 | 419~420, 457 | 함수별 표 | IR, CD, ST |
| J7 | 할일 분류철 생성·삭제, 영구 삭제 위치와 조건이 어긋남, 메모 보관 UI, 본문 수정 여부 | 125, 144, 465, 491, 496 | 화면별 동작 표. 본문 수정은 구현 또는 Non-Goal | IR, CD, ST |
| J8 | 탭(`space`) 쿠키와 화면별 적용 규칙, URL 파라미터 미정 | 420, 481, 496 | 규칙 표 | IR |
| J9 | 구현 전 확인 항목이 계획에 없음: CSRF(Origin, `SameSite`), 세션 유지 기간, R10 10만 건 측정 | 75, 336, 364 | 단계·산출물·합격 기준 추가. Server Action 본문 크기 한도도 확인 | IR, CD, ST |
| J10 | 필수 시험의 파일 배치와 실행 방법 없음(⑧ 호출 방법, `rls.spec.ts` 선행·중단, `workers`, env 로딩). ①에 `system_status` 누락 | 543, 562~567 | 항목별 매핑표, Playwright project dependencies | IR, CD, ST |
| J11 | 시험 누락: keepalive 401, 리다이렉트, 서비스 워커, 월 경계, 이스케이프, 변환 스크립트 실패 | 538, 562 | 케이스와 기대값 추가 | IR, CD |
| J12 | 단계 구성(3단계가 "나머지 전부"), 마이그레이션 적용·`gen:types` 명령, Supabase CLI 의존성, Vercel 환경 변수 미정 | 380~452 | 3단계 분할, 명령과 실행 위치 명시 | IR, CD, ST(Nit) |
| J13 | 내보내기·keepalive 실패 계약 일부 없음(상태 코드, 스트림 중 오류, `CRON_SECRET` 미설정) | 501, 506 | 실패별 응답 명시 | IR, CD(Nit) |
| J14 | 변환 스크립트의 경로·파일명 규칙 불완전 | 533 | 경로 템플릿과 충돌 처리 | IR, ST(Nit) |
| J15 | 파일 경계: `create-next-app`의 `src/app/page.tsx`가 `(app)/page.tsx`와 충돌. `.env*` 제외 패턴이 `.env.example`도 제외할 수 있음 | 426~429, 526 | Delete 목록, `!.env.example` | CD, ST |
| J16 | 로그인 확인 "한 곳" 서술과 export의 401 확인이 충돌. `client.ts` 용도 없음. 완료 조건 목록이 387행과 50행에서 다름 | 387, 445~501 | 경로별 책임과 완료 조건 한 목록 | ST, IR(Nit) |

## Nit

*   **T1** 버전: `^`는 고정이 아님. `create-next-app@latest`와 어긋날 수 있고 `typescript`, `tsx`, `dotenv`, `fake-indexeddb` 버전이 없음 (380, 428)
*   **T2** `folders.updated_at`이 데이터 모델 표에 없고 `search_memos` 인자 이름이 두 곳에서 다름 (118, 134, 399, 419)
*   **T3** `revoke ... from public, anon`으로 명시 (421, CD는 Major. 원격 기본 권한 미확인)
*   **T4** manifest 이름·`theme-color` 값. 복사 원본 `scattered-notepad-spike/`는 git 제외이고 B8 삭제 대상 (476, 516)
*   **T5** `setCompleted` 시각 생성 위치, `enqueue` 시그니처 (464, 471)
*   **T6** `last_ok_at`이 NULL일 때의 표시, 내보내기 파일명의 날짜 기준 (481, 501)
*   **T7** 파일 26·27(완료된 변경 이력) 삭제, 550행 문장 정리 (545~555)
*   **T8** 검증하지 않은 동작의 단정 표현 완화 (422, 452, 521)
*   **T9** cron 확인 시간대(±59분)와 어색한 문장·용어 (491, 516, 538, 569)

## 정리자 메모

*   B2는 PostgreSQL의 `timestamptz` 덧셈 의미상 맞는 지적으로 판단합니다(세션 시간대 UTC 가정, 실행 확인은 안 함).
*   B4는 Stage 8의 M2(내보내기 방식 유지) 결정을 뒤집지 않고 Goal 문구나 해시 추가로 풀 수 있습니다.
*   J2의 `pg_trgm`, J10의 Playwright, J9의 Next.js 본문 크기 한도는 반영할 때 공식 문서 확인이 필요합니다.
*   J계열을 모두 문서에 풀어 쓰면 문서가 크게 늘어납니다. 게이트(E0)에 필요한 B1과 J9의 CSRF·세션 항목을 먼저 확정하고, 화면·시험 항목은 E1~E4 직전에 확정하는 방법도 있습니다.

## 처리 (2026-12-05, 작성자 지시: 나눠서 반영)

*   **반영**: B1(게이트 앱의 범위 절 추가), B2(끝 경계 식, 시험 ⑥-2), B3(`/folders/unclassified`), B4(DB에서 SQL로 구한 건수·해시와 대조. Goal 문구는 유지), J9 중 CSRF·쿠키·세션 유지 기간
*   **남음**: J1~J8, J9의 R10 측정 절차, J10~J16, Nit. 확정 시점은 `tasklist.md`에 적었습니다. J9의 대기 목록 만료 처리와 1MB 초과 메모는 3단계 전에 정합니다.
*   **확인하지 않은 것**: 새 SQL 두 개는 실행하지 않았습니다. 서비스 워커 없이 `standalone` 설치가 되는지는 실기기에서 확인해야 합니다. 이번 수정은 재감사하지 않았습니다.
