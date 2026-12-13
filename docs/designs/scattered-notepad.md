# 널브러진 메모장 (Scattered Notepad)

*   **Author:** iwasthomas
*   **Status:** Draft
*   **Date:** 2026-11-23
*   **Last Updated:** 2026-12-05 (Stage 8 재검토 지적 반영)

--------------------------------------------------------------------------------

## Overview

개인 한 명이 쓰는 웹 메모장입니다. PC 브라우저와 휴대폰 홈 화면(PWA)에서 같은 메모를 쓰고, 읽고, 검색합니다. 메모는 Supabase(Postgres)에 저장하고, 화면은 Vercel에 올립니다. 둘 다 무료 플랜만 씁니다. LLM과 유료 API는 쓰지 않습니다.

한 계정 안에 **회사 탭**과 **개인 탭**이 있습니다. 메모를 쓰면 질문 없이 바로 저장하고, 분류는 저장한 뒤에 합니다. 사용자는 분류철(예: 할일, 개발환경, 참조사항)을 직접 만들고, 분류하지 않은 메모는 미분류함에 남습니다. 메모마다 완료 시각을 비워 둘 수 있어서, 체크하면 시각이 남고 일간·주간·월간 완료 목록을 읽기 전용으로 볼 수 있습니다.

작성자는 기존 노트 도구(Keep, Joplin, Obsidian, Notion)를 먼저 써 보는 사전 시험을 하지 않기로 했습니다(2026-11-25 결정). 이 앱은 개발 연습을 겸해 직접 만들어 쓰는 것이고, 필요 없어지면 전체 내보내기로 다른 도구에 옮겨 관리할 계획입니다. 그래서 "기존 도구로 충분한가"는 이 설계의 폐기 조건이 아닙니다. 대신 내보내기가 실제로 동작하는 것이 필수 조건입니다.

### 검증 현황

시험으로 확인한 것:

*   (2026-11-23) 한국어 부분 일치 검색이 정규화 컬럼 + `ILIKE`로 동작합니다(메모 24건 시험).
*   (2026-11-23) 가입 차단이 외부 가입 요청을 거부하고, RLS가 비로그인 읽기·쓰기·삭제를 거부하며 로그인 사용자는 자기 행만 읽고 쓰는 것을 확인했습니다. 이 프로젝트는 새 테이블에 `anon`·`authenticated` 권한이 기본으로 없어서 `GRANT`를 명시해야 합니다.
*   (2026-11-23) Android에서 시험 페이지(클라이언트 세션)를 홈 화면에 설치하고 로그인, 저장, 같은 날 다시 열었을 때 세션 유지를 확인했습니다. 설치 2일 뒤(2026-11-25)와 9일 뒤(2026-12-02)에 열었을 때 로그인이 유지됐고(tasklist A4, 1일·3일·7일째에만 연다는 규칙에 맞춘 기록은 아님), iPhone은 시험하지 않았습니다.
*   (2026-11-25) `pg_dump`로 받은 덤프를 임시 스키마에 복원했을 때 29건의 내용이 원본과 일치했고 인덱스·RLS 정책도 복원됐습니다. `supabase db dump`는 Docker가 필요해서 이 PC에서는 쓸 수 없습니다.
*   (2026-11-25) Vercel 함수가 Supabase RPC `keepalive()`를 호출해 DB 시각을 받아 옵니다.
*   (2026-11-28) 시험 페이지의 Vercel cron이 스스로 실행됐습니다(Supabase API 로그의 12:02 KST `POST /rest/v1/rpc/keepalive` 200). Vercel Hobby 런타임 로그는 약 1시간, Supabase 무료 플랜 로그는 24시간만 남습니다.

공식 문서로 확인한 것(2026-11-23): Supabase Free 플랜은 자동 백업이 없고, 7일간 활동이 적으면 프로젝트가 정지됩니다.

## The Problem

메모가 세 곳에 흩어져 있습니다. 회사에서는 Notepad++ 파일, 집에서는 카카오톡 "나에게 보내기", 휴대폰에서는 삼성 Notes를 씁니다. 세 곳을 한꺼번에 검색할 수 없어서 "리포트클립 개발 방법이 어디 있더라?"를 찾지 못합니다. 회사 PC의 로컬 파일은 집이나 휴대폰에서 볼 수도 없습니다.

할 일을 끝내면 지워 버리기 때문에 이번 주에 무슨 일을 했는지 기록이 남지 않습니다. 주간보고를 쓸 때 기억에 의존합니다.

작성자는 9년 동안 메모를 정리하지 않았습니다. 병목은 정리 부족이 아니라 저장 위치가 흩어져 있고 검색이 안 되는 것입니다. 그래서 이 설계는 정리를 요구하지 않습니다. 저장과 검색, 완료 기록을 먼저 만들고, 분류는 사용자가 나중에 원할 때 하는 선택 기능으로 둡니다.

## Goals

성공 기준: 슬라이스 0(저장 코어)을 쓰기 시작하고 한 달 뒤에 아래 두 가지를 확인합니다.

*   Notepad++, 카카오톡 나에게 보내기, 삼성 Notes 세 곳에 새로 적은 메모가 주 1건 이하입니다.
*   주간 완료 목록을 주간보고를 쓸 때 1회 이상 참고했습니다.

측정: 작성자가 한 달 동안 매주 금요일에 세 곳에 새로 적은 메모 수와 완료 목록 참고 여부를 `tasklist.md`에 직접 기록합니다.

이를 위해 다음을 만듭니다.

*   **한 곳에 저장**: PC 웹과 휴대폰(Android, iPhone)의 홈 화면 앱에서 같은 메모를 읽고 씁니다. Android 홈 화면 앱에서 며칠 뒤에도 로그인 화면 없이 입력창이 열리는 것을 슬라이스 0의 통과 조건으로 둡니다. iPhone은 작성자에게 기기가 없어서 슬라이스 0의 통과 조건에서 빼고, 사용자 테스트 때 확인합니다(2026-12-02 결정. 브리프의 "사용 기기: Android와 iOS 둘 다"는 지원 대상으로 유지하되, 확인 전까지는 미검증). iOS는 아직 시험하지 않았습니다(Open Questions).
*   **1탭 저장**: 저장 버튼 한 번으로 저장합니다. 누르면 내용을 브라우저의 전송 대기 목록에 넣고 입력창을 바로 비웁니다(2026-12-02 작성자 결정). 서버에 저장이 확인될 때까지 목록에 남겨 두고, 실패하면 다시 보냅니다.
*   **한국어 부분 일치 검색**: "리포트클립"이 "리포트클립로"와 "리포트 클립"을 모두 찾습니다. 소문자, NFC 정규화, 공백 제거를 거친 검색용 컬럼에 `ILIKE`를 씁니다. 회사·개인 탭을 합쳐서 검색하고 탭 필터를 제공합니다. 보관한 메모도 검색에 포함하고 표시로 구분합니다.
*   **완료 기록**: 메모마다 비워 둘 수 있는 완료 시각을 두고, 체크하면 시각이 찍힙니다. 체크박스는 "할일" 분류철에서만 보입니다. 일간·주간·월간 완료 목록은 읽기 전용이고 KST 기준, 주는 월요일에 시작합니다. 완료는 취소할 수 있고 시각을 고치는 화면은 없습니다.
*   **분류철**: 사용자가 만든 분류철과 미분류함이 있습니다. 회사 탭과 개인 탭은 분류철과 분류 이력(`classification_events`, 메모를 통해 탭이 정해짐)을 따로 갖습니다. 저장한 뒤에 탭해서 분류철을 바꿉니다(폰·PC 동일). 미분류 개수와 방치 일수를 화면에 보여 줍니다. 방치 일수는 가장 오래된 미분류 활성 메모의 `created_at`부터 오늘(KST)까지의 일수입니다.
*   **데이터 보호**: 이메일+비밀번호 로그인, 모든 테이블에 RLS, 가입 차단을 둡니다. 삭제 대신 보관하고, 영구 삭제는 보관함 안에서 확인 뒤에만 가능합니다.
*   **전체 내보내기 (필수)**: 이 앱은 필요 없어지면 다른 도구로 옮겨 관리하는 것을 전제로 만듭니다. 그래서 내보내기는 백업 수단이 아니라 탈출 경로입니다. 모든 메모를 앱 없이 읽을 수 있는 형식으로 내려받습니다. 슬라이스 0의 완료 조건에 "내보낸 JSON을 Markdown으로 변환해 다른 노트 도구에서 열리고, 건수와 본문 해시가 DB와 일치하는지 확인하는 시험"을 포함합니다(Technical Plan의 내보내기). 앱 DB를 되살리는 백업과 복원은 내보내기가 아니라 `pg_dump`가 맡습니다.
*   **접속 유지**: 실제 DB 쿼리로 하는 접속 유지(Vercel cron 하루 1회)를 하고, 마지막 성공 시각을 설정 화면에 표시합니다. Supabase Free는 자동 백업이 없으므로 DB 백업은 PC에서 `pg_dump`로 합니다(Risks R1).
*   **가져오기**: 사용자가 고른 메모를 txt 하나로 합쳐 한 번에 가져옵니다. 앱 밖의 일회성 스크립트로 하고, dry-run, 되돌리기, 정규화 해시 중복 제거를 포함합니다. 날짜가 있는 메모는 2026-09 이후 것만 가져오고, 날짜가 없는 메모는 모두 가져오되 작성일을 비워 둡니다(`written_at_source = 'none'`). 날짜를 내용에서 추정한 경우만 `'estimated'`로 표시합니다. 가져온 과거 할일에 완료 시각을 만들어 넣지 않습니다.

## Non-Goals

*   파일·사진 저장
*   LLM 기반 분류와 새 분류철 이름 자동 생성. 외부 LLM·무료 AI 서비스도 쓰지 않습니다.
*   카카오톡·삼성 Notes 자동 불러오기, 공유 시트(Web Share Target) 연동
*   포트폴리오 생성, agent 작업 분석, 주간보고 자동 작성·복사
*   여러 사용자, 동료와의 공유
*   완전한 오프라인 큐와 충돌 처리. 서버 저장 확인 전 입력 유지와 재전송까지만 합니다.
*   완료 시각 편집 화면
*   `project` 필드. 필요할 때 추가합니다.
*   Blender 등 별도 UI 제작 도구. 웹 UI는 CSS/JS로 구현합니다.
*   슬라이스 0의 분류 제안(Technical Plan의 슬라이스 순서)

## Open Questions

*   **세션 유지 기간**: Android 홈 화면 앱은 같은 날 다시 열었을 때 세션이 유지됐습니다. 설치 9일 뒤(2026-12-02)에도 유지됐습니다(tasklist A4, 클라이언트 세션). 1일·3일·7일째에만 연다는 규칙에 맞춘 기록은 아닙니다. 유지 기간은 따로 제한하지 않습니다. Supabase 세션은 기본적으로 로그아웃 같은 종료 동작 전까지 유지되고, 기간 제한(time-box, 비활동 만료)은 Pro 이상 기능입니다(2026-12-05 공식 문서 확인). 세션이 없거나 갱신에 실패하면 `/login`으로 보냅니다. 이때 전송 대기 목록을 어떻게 다룰지는 3단계 전에 정합니다.
*   **iOS**: 시험하지 않았습니다. 작성자에게 iPhone이 없어서 사용자 테스트 때 확인합니다(2026-12-02 작성자 결정). iOS는 홈 화면 앱과 Safari의 저장소가 분리될 수 있어서, 홈 화면에서 다시 로그인해야 할 가능성이 있습니다. iPhone 홈 화면 앱 지원은 MVP 대상이므로, 사용자 테스트에서 서버 쿠키 세션에서 7일 안에 로그인 화면이 다시 뜬다면 이 앱의 iOS 전제를 다시 정해야 합니다. 두 방식 모두 iOS에서 로그인이 풀리는지는 시험하지 않았습니다.
*   **많은 메모에서의 검색 속도**: 시험은 24건으로 했습니다. 두 글자 이하 검색어는 인덱스를 쓰지 못하므로 메모가 쌓였을 때 느려지는지 측정하지 못했습니다. 예상 메모 건수는 예측할 수 없어(편하면 계속 쓸 것이라는 작성자 판단, 주로 PC에서 쓸 가능성) 합성 메모 10만 건으로 측정했습니다. 약 0.4초로 합격선(1초) 안입니다(2026-12-06, Risks R10).

## Technical Plan (Architecture)

### 결정 요약 (2026-11-25, 작성자 선택)

*   **화면**: Next.js(App Router)와 React. 작성자가 React와 Next.js를 공부 중이고 포트폴리오로도 쓸 계획입니다. 시험 페이지(정적 파일 + 바닐라 JS)에서 구성이 바뀝니다.
*   **로그인 세션**: 서버 쿠키 세션(`@supabase/ssr`). 시험 페이지는 `localStorage` 세션이었고, 쿠키 세션은 홈 화면 앱에서 시험한 적이 없습니다. 아래 "슬라이스 0의 첫 단계"에 시험 조건을 둡니다.
*   **본문 표시** (2026-12-02): 메모 `body`는 평문으로만 보여 주고 HTML이나 Markdown으로 해석하지 않습니다(XSS 대책).
*   **내보내기**: JSON 한 파일. 다른 노트 도구로 옮기는 변환(JSON → Markdown)은 앱 밖 스크립트로 슬라이스 0에 만들고, 이것으로 완료 시험을 합니다.
*   **접속 유지 상태 표시** (2026-11-29 변경): DB 함수 `keepalive()`가 실제 쿼리를 겸해 상태 테이블에 마지막 성공 시각을 직접 기록합니다. cron은 `anon` 키로 이 함수를 부릅니다. RLS를 우회하는 키는 쓰지 않습니다(기각한 방식은 Alternative L1~L3).
*   **스타일링**: Tailwind CSS 단독(2026-11-25 작성자 결정). 대화상자와 선택창은 브라우저 기본 요소(`<dialog>`, `<select>`)로 만들고, 컴포넌트 라이브러리는 쓰지 않습니다. 슬라이스 3의 포스트잇 테마를 기본 모양을 덮어쓰지 않고 처음부터 만들 수 있습니다. 대신 탭, 대화상자, 선택창의 키보드·스크린 리더 동작을 직접 확인해야 합니다.
*   **시험 구성**: Vitest(단위)와 Playwright(브라우저 e2e)를 쓰고, e2e는 운영 Supabase 프로젝트의 시험용 계정으로 합니다. 이 PC에는 Docker가 없어서 로컬 Supabase를 쓸 수 없습니다. 운영 데이터를 지킬 규칙은 Risks R8과 Verification Plan에 둡니다.

### 구성

```text
 휴대폰(홈 화면 앱) / PC 브라우저
            │  쿠키 세션
            ▼
 ┌─ Vercel: Next.js 프로젝트 하나
 │   - 서버 컴포넌트: 로그인한 사용자로 DB를 읽음
 │   - 서버 액션: 메모 저장·체크·분류 변경
 │   - /api/export : 전체 내보내기(JSON, 스트리밍)
 │   - /api/keepalive : cron 전용(하루 1회)
 └──────┬─────────────
        │ anon 키 + 사용자 쿠키(RLS 적용)
        │ /api/keepalive: anon 키로 keepalive()만 호출
        ▼
 ┌─ Supabase: Auth, Postgres(RLS), pg_trgm 인덱스
 └────────────────────
```

서버 컴포넌트는 쿠키를 쓸 수 없으므로, 요청마다 쿠키의 토큰을 갱신하는 코드를 요청 가로채기 단계에 둡니다. Next.js 16에서는 이 파일이 `middleware.ts`가 아니라 `src/proxy.ts`(`export function proxy`)입니다(2026-11-25 공식 문서 확인). 공식 문서로 확인한 것은 Next.js 16의 `proxy.ts` 이름입니다. 15 이하에서는 호출되지 않아 세션이 갱신되지 않고 로그아웃될 것으로 보이므로(추정), Next.js 16 이상을 씁니다. 서버에서 로그인 여부를 판단할 때는 쿠키 값을 그대로 믿지 않고 `supabase.auth.getClaims()`로 토큰을 검증합니다. 토큰을 갱신한 응답에는 Supabase가 주는 `Cache-Control`, `Expires`, `Pragma` 헤더를 그대로 붙여서 CDN이 세션 쿠키를 캐시해 다른 사용자에게 주는 일이 없게 합니다.

### 데이터 모델

`system_status`를 뺀 모든 테이블에 `user_id`가 있고, 접근은 `user_id`가 로그인한 사용자와 같을 때만 허용합니다. `system_status`는 사용자별 데이터가 아니라 서비스 전체의 상태 한 줄이라서 `user_id`가 없고, 로그인한 사용자가 읽기만 합니다. 쓰기는 `keepalive()` 함수만 합니다. 사용자는 한 명이지만 RLS는 그대로 둡니다. 가입 차단과 함께 이중 방어입니다.

| 테이블 | 열 | 설명 |
|---|---|---|
| `folders` | `id`, `user_id`, `space`('company'·'personal'), `name`, `is_todo`, `sort_order`, `archived_at`, `created_at`, `updated_at` | 분류철. 탭마다 따로 갖습니다. `is_todo`가 참인 분류철만 체크박스를 보여 주고, 탭마다 하나만 허용합니다. `memos.folder_id`가 가리키는 분류철은 그 메모와 같은 `space`여야 하고, DB 제약으로 강제합니다(앱 코드만 믿지 않음). |
| `memos` | `id`, `user_id`, `space`, `folder_id`(비어 있으면 미분류), `body`, `body_norm`(자동 계산), `written_at`(비울 수 있음), `written_at_source`('original'·'estimated'·'none'), `completed_at`(비울 수 있음), `archived_at`(비울 수 있음), `created_at`, `updated_at` | 메모. `written_at`은 가져온 메모의 원래 작성일이고, `created_at`은 이 앱에 저장된 시각입니다. |
| `classification_events` | `id`, `user_id`, `memo_id`, `from_folder_id`, `to_folder_id`, `created_at` | 분류철을 바꿀 때마다 한 줄 기록합니다. 앱 코드가 아니라 `memos`의 트리거가 같은 트랜잭션 안에서 넣으므로, 어느 경로로 분류철을 바꿔도 빠지지 않습니다. 슬라이스 0부터 쌓고, 분류 제안(슬라이스 2)의 근거가 됩니다. 확정 방식(제안 수락·수정·직접 선택) 열은 슬라이스 0에 "직접 선택"만 있으므로, 슬라이스 2에서 기본값 `'manual'`로 추가합니다. 트리거는 분류철 변경(`update`)에서만 동작하므로, 처음부터 분류철을 지정해 넣는 가져오기(슬라이스 1)는 이력을 남기지 않습니다. 가져온 뒤의 일괄 정리를 이력에서 구분하는 방법은 슬라이스 2 설계에서 정합니다. |
| `system_status` | `key`, `last_ok_at`, `updated_at` | 접속 유지 결과 한 줄(`key = 'keepalive'`). 로그인한 사용자는 읽기만 합니다. 실패는 따로 기록하지 않고 `last_ok_at`이 오래된 것으로 알아챕니다. |

*   **권한**: 이 프로젝트는 새 테이블에 `anon`과 `authenticated`의 권한이 기본으로 없습니다(2026-11-23 시험). 모든 테이블마다 마이그레이션에 `authenticated`에게 필요한 권한(`SELECT`, `INSERT`, `UPDATE`, `DELETE`)을 명시하고, `anon`에게는 아무것도 주지 않습니다. `system_status`는 `authenticated`에게 `SELECT`만 줍니다.
*   **상태 모델**: 메모의 상태는 세 축입니다. 분류(`folder_id`가 비었는가) × 완료(`completed_at`이 비었는가) × 활성(`archived_at`이 비었는가). 상태 값을 따로 저장하지 않고 이 세 열에서 계산합니다.
*   **삭제**: 메모와 분류철은 `archived_at`만 채우고 지우지 않습니다. 영구 삭제는 보관함 화면에서 확인을 거친 뒤에만 `DELETE`를 실행합니다.
*   **분류철 보관과 삭제**: 분류철을 보관하면 분류철 목록과 선택창에서만 빠집니다. 안의 메모는 그 분류철에 그대로 남고(`folder_id`가 바뀌지 않음), 보관된 분류철 목록에서 열어 볼 수 있으며, 검색 결과에는 분류철 이름과 "보관" 표시가 함께 나옵니다. `is_todo` 분류철은 보관할 수 없습니다(탭마다 하나뿐이고 체크박스가 여기에 달려 있음). 분류철 영구 삭제는 안에 메모가 하나도 없을 때만 허용합니다. 메모가 있으면 먼저 다른 분류철이나 미분류로 옮기고, 그 이동은 트리거가 이력으로 남깁니다.
*   **시간**: 모든 시각은 `timestamptz`로 저장합니다. 일·주·월 경계는 `Asia/Seoul` 기준으로 계산하고, 주는 월요일에 시작합니다(PostgreSQL의 `date_trunc('week')`가 이미 월요일 시작입니다).

### 검색

검색 정규화 규칙은 한 곳에 둡니다. DB 함수 `norm_text(text)`(소문자, NFC 정규화, 모든 공백 제거)를 만들고, 두 곳이 이 함수만 씁니다.

1.  `memos.body_norm`은 `norm_text(body)`로 자동 계산되는 열입니다. 시험에서 같은 계산을 자동 계산 열로 만들어 통과했습니다(24건).
2.  검색 함수 `search_memos(p_query, p_space, p_include_archived)`가 검색어에 같은 `norm_text`를 적용하고, `%`·`_`·`\`를 이스케이프한 뒤 `body_norm ILIKE '%…%'`로 찾습니다.

앱은 검색할 때 이 함수만 호출하므로 정규화 규칙이 앱과 DB에 두 벌 생기지 않습니다. `body_norm`에는 `pg_trgm` GIN 인덱스를 둡니다. 검색어가 두 글자 이하이면 인덱스를 쓰지 못해 전체 스캔이 됩니다. 보관한 메모도 기본으로 검색에 포함하고 화면에서 표시로 구분하며, 필터로 뺄 수 있습니다.

### 저장 흐름과 임시 저장

1.  저장 버튼을 누르면 브라우저가 메모의 `id`(UUID)를 직접 만들고, 입력 내용을 브라우저 저장소(IndexedDB)의 "전송 대기" 목록에 먼저 씁니다. 목록에 쓰는 데 성공하면 서버 응답을 기다리지 않고 입력창을 비웁니다. 쓰지 못하면 입력창을 비우지 않고 오류를 보여 줍니다.
2.  같은 화면이 바로 전송 대기 목록을 보냅니다. 서버 액션은 같은 `id`로 `memos`에 넣습니다(이미 있으면 그대로 두고 성공으로 봄). 서버로 보내는 곳은 전송 대기 목록 하나뿐이며, 저장 버튼도 이 목록을 거칩니다.
3.  서버가 성공을 응답하면 전송 대기 목록에서 지웁니다. 실패하거나 응답이 없으면 남겨 두고 "전송 대기 N건"을 보여 줍니다. 앱을 열 때와 네트워크가 돌아올 때 다시 보냅니다.

`id`를 브라우저가 정하므로, 응답만 늦고 저장은 됐던 경우에 다시 보내도 같은 메모가 두 번 생기지 않도록 설계했습니다(시험 전). 이미 있는 메모를 갱신하지 않기 때문에, 늦게 도착한 재전송이 그사이에 바꾼 분류철을 되돌리지도 않습니다. 슬라이스 0의 임시 저장은 새 메모 생성만 다룹니다. 저장 뒤에는 아무 창도 띄우지 않고, 분류는 나중에 메모 목록에서 합니다. 오프라인에서 앱을 새로 열면 입력창 없이 오프라인 안내 페이지만 보입니다(Risks R5). 임시 저장은 이미 열린 화면에서 전송이 실패한 경우만 다룹니다. 드물게, 저장은 됐지만 응답을 잃은 메모를 사용자가 영구 삭제한 뒤 재전송이 도착하면 그 메모가 다시 생깁니다. 받아들이는 한계입니다. 수정·체크·분류 변경은 온라인일 때만 하고, 완전한 오프라인 큐와 충돌 처리는 Non-Goal입니다.

### 완료 목록

*   체크하면 `completed_at = now()`, 취소하면 `completed_at = NULL`입니다. 시각을 고치는 화면은 없습니다.
*   체크박스는 `is_todo` 분류철에서만 보이므로, 다른 분류철의 메모를 완료로 기록하려면 먼저 할일 분류철로 옮깁니다. 완료한 메모를 다른 분류철로 옮겨도 `completed_at`은 그대로이고 완료 목록에 남습니다(Alternative G의 절충). 완료 취소는 할일 분류철에서만 할 수 있으므로, 할일 밖으로 옮긴 완료 메모는 취소하지 못합니다.
*   일간·주간·월간 목록은 `completed_at`이 해당 기간(KST) 안에 있는 메모를 최신순으로 읽기만 합니다. `is_todo` 분류철이 아닌 메모도 `completed_at`이 있으면 목록에 포함됩니다.
*   가져온 과거 할일에는 `completed_at`을 넣지 않습니다.

### 접속 유지

Vercel cron이 하루 1회 `/api/keepalive`를 부릅니다. 이 경로는 Vercel이 `CRON_SECRET` 값으로 보내는 `Authorization: Bearer` 헤더가 맞을 때만 실행합니다. 실행하면 `anon` 키로 DB 함수 `keepalive()`를 부릅니다. 이 함수(`security definer`)는 `system_status`의 `last_ok_at`을 지금 시각으로 바꾸고 그 값을 돌려줍니다. 이 쓰기 자체가 접속 유지를 위한 실제 쿼리입니다. 실패는 DB에 기록하지 않습니다. DB가 멈추면 같은 DB에 실패를 쓸 수 없고, 그 밖의 실패(`CRON_SECRET` 불일치, 함수 오류)는 원인을 DB에 남기지 않고 `last_ok_at`이 오래된 것으로만 알아챕니다. 다만 시험 페이지 cron이 있는 동안에는 그쪽이 `last_ok_at`을 갱신하므로, 새 cron의 실패는 Supabase API 로그로만 보입니다. Vercel Hobby 런타임 로그는 약 1시간만 남으므로 원인 확인은 실패 직후에만 가능합니다. 설정 화면에 마지막 성공 시각을 보여 주고, 경과 시간이 기준을 넘으면 경고합니다. 다른 화면에서는 이 값을 조회하지 않습니다(Risks R4). 경고 기준은 초안 값으로 48시간으로 두고, Supabase Free 플랜이 7일간 활동이 적으면 프로젝트를 정지한다는 점(2026-11-23 공식 문서)을 근거로 슬라이스 0에서 확정합니다.

`keepalive()`는 `anon`에게도 열어 둡니다. `anon` 키를 아는 사람이 이 함수를 불러도 실제 DB 쿼리가 실행되므로, 화면에 보이는 마지막 성공 시각이 가리키는 "DB가 쿼리를 받았다"는 사실은 거짓이 되지 않습니다. 따라서 `last_ok_at`은 DB 활동 기록이며 누가 불렀는지는 증명하지 않습니다. Supabase API 로그로는 최근 24시간 안에서만 호출자를 확인할 수 있습니다. 그래서 새 앱 cron은 시험 페이지의 cron(`0 3 * * *`)과 다른 시각(`30 15 * * *`, 한국 시간 00:30)에 두고, 배포 다음 날 Supabase API 로그에서 한 번 확인합니다. 시험 페이지의 cron은 정리(tasklist B8) 때까지 둡니다(2026-12-03 작성자 결정, Verification Plan). 앱은 `service_role` 키를 쓰지 않습니다.

### 내보내기

로그인한 사용자가 `/api/export`를 열면, 사용자 쿠키(RLS 적용)로 읽은 모든 데이터를 JSON 한 파일로 내려받습니다. 내용은 `format_version`, `exported_at`, `folders`, `memos`, `classification_events`, 그리고 모든 배열을 보낸 다음 마지막에 넣는 `counts`(DB에서 센 테이블별 건수)입니다. 응답이 중간에 끊기면 JSON이 닫히지 않아 변환 스크립트가 읽기에서 실패합니다. `body_norm`은 `body`에서 다시 계산되므로 넣지 않습니다.

*   **크기 한도**: Vercel 함수의 응답 본문은 4.5MB를 넘을 수 없지만, 스트리밍 응답에는 이 한도가 적용되지 않습니다([Vercel Functions limitations](https://vercel.com/docs/functions/limitations), 2026-11-29 확인). 그래서 서버는 JSON을 스트리밍으로 보냅니다. 남는 한도는 함수 실행 시간이며, 슬라이스 0 사용 중 실제 내보내기 시간을 재서 확인합니다(Risks R7).
*   **누락 검사**: DB는 한 번에 1,000행까지만 돌려주므로(PostgREST `max_rows`, `supabase/config.toml`), 서버는 `id` 순서로 마지막 `id` 뒤부터 1,000건씩(keyset 방식) 모두 읽습니다. 나눠 읽기에 실수가 있으면 JSON이 DB보다 적게 담기므로, 변환 스크립트가 `counts`와 실제 배열 길이를 비교해 누락을 잡습니다. 내보내는 동안 새 행이 들어오면 둘이 어긋날 수 있고, 이 경우 변환 스크립트가 불일치로 실패하며 다시 내려받으면 됩니다(페이지 사이의 단일 스냅샷은 만들지 않습니다).

내보낸 JSON을 메모마다 Markdown 파일(분류철별 폴더)로 바꾸는 변환 스크립트를 앱 밖에 만듭니다. 슬라이스 0의 내보내기 완료 시험은 변환 스크립트가 `counts`, JSON 배열 길이, 생성한 파일 수, 본문 해시를 대조해 일치하고, 건수와 본문 해시가 DB에서 SQL로 직접 구한 값과 같으며(Verification Plan의 내보내기 완료 시험), 결과 폴더를 다른 노트 도구(예: Obsidian)로 열어 보는 것입니다. 앱 DB로 되돌리는 복원은 만들지 않습니다. 그 역할은 `pg_dump`가 맡고, 2026-11-25에 검증했습니다.

### 환경 변수와 비밀

| 이름 | 공개 여부 | 쓰는 곳 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 공개용(화면 코드에 들어감) | 브라우저와 서버, `/api/keepalive` |
| `CRON_SECRET` | 비밀 | `/api/keepalive`의 호출자 확인 |
| `E2E_USER_EMAIL`, `E2E_USER_PASSWORD` | 비밀 | e2e 시험(시험 계정 전용) |

비밀과 백업 파일은 다음 위치에 두고 모두 git에서 제외합니다. DB 비밀번호는 앱이 쓰지 않고 `pg_dump` 같은 PC 작업에만 필요합니다.

| 파일 | 위치 | 내용 |
|---|---|---|
| `.env` | `C:\mygit\pjy-dir\` | `PGPASSWORD`(`pg_dump`용) |
| `backup/` | `C:\mygit\pjy-dir\` | `pg_dump` 덤프 파일 |
| `.env.local` | `scattered-notepad\` | `NEXT_PUBLIC_SUPABASE_*`, `CRON_SECRET` |
| `.env.test.local` | `scattered-notepad\` | `E2E_USER_EMAIL`, `E2E_USER_PASSWORD` |

### 슬라이스 순서

얇은 수직 슬라이스로 만듭니다. 슬라이스 0(저장 코어) → 1(가져오기) → 2(키워드 규칙 기반 분류 제안) → 3(새 분류철 제안, 애니메이션, 드래그 다듬기)입니다. 슬라이스 0에서는 분류 제안을 하지 않습니다.

### 슬라이스 0의 구성과 첫 단계

화면은 `/login`, `/`(입력창, 최근 메모, 회사·개인 탭 전환), `/search`, `/folders`(분류철 목록, 미분류 개수와 방치 일수, 보관된 분류철), `/folders/unclassified`(현재 탭의 미분류 메모), `/folders/[id]`, `/done`(일·주·월), `/archive`, `/settings`(내보내기, 접속 유지 상태)입니다.

**첫 단계는 쿠키 세션 시험입니다.** 로그인과 쿠키 세션만 있는 최소한의 Next.js 앱을 Vercel에 올리고, Android에서 홈 화면에 설치해 1일·3일·7일 뒤에 로그인 화면 없이 입력창이 열리는지 기록합니다. 설치한 날 로그인하고, 그 뒤에는 1일·3일·7일째에만 엽니다(중간에 열지 않음). 열 때마다 홈 화면 아이콘을 누른 뒤 입력창이 보일 때까지 걸린 시간(앱을 완전히 닫은 상태에서)도 기록해 시험 페이지와 비교합니다. 기준값을 정할 측정치가 없으므로 게이트 판정에는 넣지 않습니다(Risks R4). Android에서 7일 안에 로그인 화면이 다시 뜨면 이 결정(서버 쿠키 세션)을 취소하고 클라이언트 세션(`supabase-js` + `localStorage`)으로 바꿉니다. 전환 근거는 A4 결과이며 다시 시험하지 않습니다(전환 뒤 로그인이 풀린 경우의 재시험은 아래 A4 설명 참고). iPhone은 기기가 없어 이 시험에서 빼고 사용자 테스트 때 확인합니다(Open Questions의 iOS 항목). ~~이 시험이 끝나기 전에는 나머지 화면을 만들지 않습니다.~~ **2026-12-08 변경(작성자 결정)**: 1일·3일째 통과와 A4(클라이언트 세션 9일 유지)를 근거로 7일째(12-12)를 기다리지 않고 개발을 진행합니다. 세션 방식과 무관한 작업(접속 유지 라우트·cron, 변환 스크립트, 전송 대기 목록, 디자인 토큰과 `ui/*`, 데이터 함수)은 바로 만들고, 화면은 아래 조건으로 만듭니다. 데이터 함수는 Supabase 클라이언트를 인자로 받고(`fn(client, ...)`), 서버 액션은 클라이언트를 만들어 이 함수를 부르기만 합니다. 7일째에 실패하면 `lib/supabase/server.ts`·`proxy.ts`, `src/proxy.ts`, `(app)/layout.tsx`의 로그인 확인, 서버 액션 껍데기만 바꾸고 데이터 함수·화면·전송 대기 목록은 그대로 씁니다. **2026-12-13 결과**: 7일째에도 Android 로그인이 유지돼(작성자 확인) 게이트를 통과했고 서버 쿠키 세션을 유지합니다. 콜드 스타트 시간은 기록이 없습니다.

클라이언트 세션 쪽 기록은 지금 Android만 있습니다. 시험 페이지(`scattered-notepad-spike`)가 바로 클라이언트 세션이고, 그 기록(tasklist A4)에서는 설치 9일 뒤(2026-12-02)에도 로그인이 유지됐습니다(2026-11-25에도 열었으므로 1일·3일·7일째에만 연 기록은 아님). iPhone은 아직 시험하지 않았습니다.

*   **Android**: 쿠키 세션이 실패하면 A4 결과로 바로 전환하고 다시 시험하지 않으므로 최대 7일입니다.
*   **iPhone**: 클라이언트 세션 기록이 없습니다. 기기가 없어서 사용자 테스트 때 확인하고(2026-12-02 작성자 결정), 그 전까지는 미검증입니다. 슬라이스 0의 완료 조건에는 넣지 않습니다.

A4는 바닐라 JS 시험 페이지라서, Next.js 앱의 클라이언트 세션 구현과 저장소 사용 방식이 완전히 같지는 않습니다. 이 차이는 받아들입니다. 쿠키 세션이 실패해 클라이언트 세션으로 바꾼 뒤 Android에서 로그인이 풀리면, 그때 Next.js 빌드로 1일·3일·7일 시험을 한 번 더 합니다.

## Alternatives Considered

### 제품 방향에 대한 대안 (concepts brief, 2026-11-21~23)

#### Alternative A: Notepad++ 습관을 유지하고 백업 폴더만 읽어서 분류

*   **Pros**: 새로 만들 것이 없고, 지금 쓰는 도구를 바꾸지 않습니다.
*   **Cons**: 메모를 집과 휴대폰에서 볼 수 없습니다.
*   **Reason for Rejection**: Rejected by author: 집과 휴대폰에서 메모를 확인할 수 없어서 성공 기준을 채우지 못합니다.

#### Alternative B: 설치형 데스크톱 앱

*   **Pros**: 오프라인에서 동작하고 PC에서 빠릅니다.
*   **Cons**: 기기 사이에서 메모가 동기화되지 않습니다.
*   **Reason for Rejection**: Rejected by author: 기기 간 접근이 필요한데 설치형은 해결하지 못합니다. 웹 기반 동기화가 필수입니다.

#### Alternative C: 외부 LLM 또는 무료 AI 서비스로 자동 분류

*   **Pros**: 키워드 규칙보다 분류 정확도가 높을 수 있습니다.
*   **Cons**: 무료 요금제는 호출 한도와 입력 사용 약관 위험이 있습니다. 업무 메모를 외부로 보내야 합니다.
*   **Reason for Rejection**: Rejected by author: 업무와 관련된 내용을 외부 AI 서비스로 보내는 것은 하지 않기로 했습니다. 브라우저 안의 작은 임베딩 모델은 슬라이스 3 이후로 미룹니다.

#### Alternative D: Blender로 UI 제작

*   **Pros**: 포스트잇이 분류철로 들어가는 연출을 3D로 만들 수 있습니다.
*   **Cons**: Blender는 3D 제작 도구이고 웹·앱 화면을 만드는 도구가 아닙니다.
*   **Reason for Rejection**: Rejected after review: 웹에서 CSS/JS 애니메이션으로 만들고, 슬라이스 3에서 다듬습니다.

#### Alternative E: Supabase 대신 다른 무료 DB (Neon, Turso, Firebase)

*   **Pros**: Supabase 외 선택지가 있고, 일부는 한도가 다릅니다.
*   **Cons**: 로그인, 행 수준 보안, 검색을 따로 묶어야 합니다.
*   **Reason for Rejection**: Rejected: Supabase는 로그인, RLS, 검색(`pg_trgm`)을 한 서비스에서 제공합니다. DB 할당량 500MB는 메모 1건을 1KB로 잡아도 수십만 건 분량입니다(2026-11-23 공식 문서).

#### Alternative F: 기존 노트 도구(Keep, Joplin, Obsidian + Tasks, Notion) 사용

*   **Pros**: 동기화, 검색, 체크리스트가 이미 있고 만들 필요가 없습니다.
*   **Cons**: 개발 연습이라는 목적을 채우지 못합니다. 완료 시각 기반 주간 목록은 도구에 따라 플러그인으로 가능할 수 있으나, 이 설계에서는 확인하지 않았습니다.
*   **Reason for Rejection**: Rejected by author: 작성자가 사전 시험 없이 직접 만들어 쓰기로 했습니다(2026-11-25). 개발 연습이 목적이고, 필요 없어지면 JSON 내보내기로 다른 도구에 옮깁니다. 리뷰어의 "기존 도구로 충분할 수 있다"는 반론은 해소된 것이 아니라 작성자가 비용(개발 시간)을 알고 받아들인 것입니다.

#### Alternative G: "할일"을 분류철이 아니라 모든 메모에 붙는 속성으로 처리

*   **Pros**: 개발환경 메모에 적힌 "~확인해야함"도 주간 완료 목록에 들어갑니다.
*   **Cons**: 사용자가 생각하는 "할일 분류철" 화면과 달라집니다.
*   **Reason for Rejection**: Rejected by author: 브리프 리뷰어 전원이 이 대안을 권했지만, 작성자는 "할일"을 분류철 중 하나로 두기로 했습니다. 절충안(채택): `completed_at`을 분류철과 독립된 열로 두고, 화면에서만 "할일"을 분류철처럼 보여 줍니다.

### 구현 방식에 대한 대안 (2026-11-25)

이 절의 "범위 결정"은 작성자의 학습·포트폴리오 목적(Technical Plan 결정 요약의 "화면")에서 나온 선택입니다. 각 사유에는 그 선택으로 받아들인 비용을 함께 적습니다.

#### Alternative H: 정적 파일 + 바닐라 JS 프런트엔드 (시험 페이지의 구성)

*   **Pros**: 빌드가 없고, Android에서 PWA 설치와 같은 날 세션 유지가 확인된 구성입니다.
*   **Cons**: 화면이 늘면 상태 관리와 화면 구조를 직접 만들어야 합니다.
*   **Reason for Rejection**: Rejected by author: React와 Next.js를 공부 중이고 포트폴리오로 쓰려는 목적입니다.

#### Alternative I: Vite + 가벼운 프레임워크의 SPA

*   **Pros**: 컴포넌트 구조와 빌드 결과가 정적 파일입니다.
*   **Cons**: 서비스 워커가 옛 번들을 캐시해서 새 버전이 보이지 않을 수 있습니다. 이 구성의 PWA는 시험하지 않았습니다.
*   **Reason for Rejection**: Rejected by author (범위 결정): 학습 대상이 Next.js이므로 고르지 않았습니다. 기술 면의 차이는 서버 렌더링 유무입니다. Cons의 "옛 번들 캐시"는 HTML을 캐시하지 않는 이 설계의 서비스 워커에는 해당하지 않습니다(Detailed Implementation Plan 파일 21).

#### Alternative J: 클라이언트 전용 세션 (`supabase-js` + `localStorage`)

*   **Pros**: 시험 페이지와 같은 방식이라 Android에서 같은 날 세션 유지가 확인됐고, 설치 9일 뒤의 유지도 A4에서 확인됐습니다(Android, 2026-12-02). 홈 화면 앱이 저장된 세션을 바로 읽으므로 첫 화면이 서버 왕복을 기다리지 않습니다.
*   **Cons**: Next.js의 서버 컴포넌트·서버 액션을 거의 쓰지 못합니다. 브라우저가 저장소를 지우면 로그인 화면이 뜹니다.
*   **Reason for Rejection**: Rejected by author (범위 결정): 서버 컴포넌트·서버 액션을 쓰는 것이 학습 목표이고, 이 대안으로는 거의 쓰지 못합니다. 쿠키 세션의 기술적 이점은 서버에서 `getClaims()`로 로그인을 확인한다는 점입니다. 쿠키 세션을 택하면서 받아들인 비용은 세 가지입니다. 홈 화면 앱에서 시험하지 않은 방식이라 7일 게이트가 필요하고(Android 최대 7일. iPhone은 사용자 테스트 때 확인), 첫 화면이 서버 왕복을 기다리며(Risks R4), 오프라인 첫 실행에서 입력창이 없습니다(Risks R5). 쿠키 세션 시험이 실패하면 이 대안으로 돌아갑니다(Technical Plan의 첫 단계).

#### Alternative K: 내보내기를 Markdown ZIP 또는 JSON + Markdown 둘 다로 제공

*   **Pros**: Obsidian 등에서 폴더째 바로 읽을 수 있습니다.
*   **Cons**: 다시 가져오기(복원)를 따로 만들어야 합니다. 서버에서 만들면 서버리스 함수 실행 시간 한도에 걸릴 수 있습니다. 둘 다 제공하면 구현과 시험이 두 배이고 서로 어긋날 수 있습니다.
*   **Reason for Rejection**: Rejected by author: 서버에서 Markdown ZIP을 만들면 함수 실행 시간 한도에 걸릴 수 있고, 두 형식을 함께 유지해야 합니다. 그래서 서버는 JSON 하나만 만들고, 다른 도구용 변환(JSON → Markdown)은 앱 밖 스크립트로 슬라이스 0에 만듭니다(2026-11-29 리뷰 반영). 복원은 `pg_dump`가 맡으므로 따로 만들지 않습니다.

### 접속 유지 상태 기록 방식에 대한 대안

채택한 방식(`anon` 키로 부르는 `keepalive()`가 직접 기록)은 Technical Plan의 "접속 유지"에 있습니다.

#### Alternative L1: `service_role` 키로 성공과 실패를 기록 (2026-11-25에 처음 고른 방식)

*   **Pros**: 성공 시각과 실패 메시지를 모두 DB에 남길 수 있습니다.
*   **Cons**: DB 정지로 인한 실패는 같은 DB에 쓸 수 없습니다. RLS를 우회하는 최고 권한 키를 서버 환경 변수로 관리하고, 화면 번들에 들어가지 않았는지 검사해야 합니다.
*   **Reason for Rejection**: Rejected after review (2026-11-29): 이 방식으로 더 얻는 정보는 "DB 정지가 아닌 실패의 원인"인데, 그것은 Vercel 로그로도 보입니다. 그 정보에 비해 최고 권한 키를 관리하는 비용이 큽니다.

#### Alternative L2: DB에 쓰지 않고 로그로만 확인

*   **Pros**: 쓰기 권한이 필요 없습니다.
*   **Cons**: Vercel Hobby 런타임 로그는 약 1시간, Supabase 로그는 24시간만 남아서 화면에 상태를 보여 줄 수 없습니다.
*   **Reason for Rejection**: Rejected after review: Cons 때문에 "접속 유지 상태를 화면에 표시한다"는 목표를 채우지 못합니다.

#### Alternative L3: `keepalive()` 안에서 `CRON_SECRET` 해시를 확인해 cron 호출만 기록

*   **Pros**: `last_ok_at`이 "cron이 불렀다"는 증거가 됩니다. `anon` 키를 아는 다른 사람이 값을 바꿀 수 없습니다.
*   **Cons**: 비밀을 Vercel 환경 변수와 DB 두 곳에서 관리하고 함께 바꿔야 합니다.
*   **Reason for Rejection**: Rejected after review (2026-11-29): 화면에 보이는 사실(마지막 성공 시각이 가리키는 "DB가 쿼리를 받았다")은 누가 불러도 참이므로, 호출자 구분의 가치가 낮습니다. cron이 실제로 도는지는 호출 시각이 구분되는 Supabase API 로그로 확인합니다(Verification Plan).

### 그 밖의 구현 방식에 대한 대안

#### Alternative M: Tailwind CSS + shadcn/ui

*   **Pros**: 탭, 확인 대화상자, 입력 폼을 빨리 만들고 접근성 처리가 기본으로 따라옵니다.
*   **Cons**: 복사된 컴포넌트 코드를 직접 유지해야 하고 의존성이 늘어납니다. 슬라이스 3의 포스트잇 테마를 입히려면 기본 모양을 많이 덮어써야 하고, 충돌하면 새로 만드는 것보다 어려워질 수 있습니다.
*   **Reason for Rejection**: Rejected by author: shadcn/ui는 접근성 처리를 주지만, 슬라이스 3의 포스트잇 테마를 위해 기본 모양을 덮어써야 합니다. 받아들인 비용은 탭·대화상자·선택창의 키보드와 스크린 리더 동작을 직접 확인하는 것입니다(Technical Plan 결정 요약의 "스타일링"). 결정 경위는 브리프에 있습니다.

#### Alternative N: CSS Modules

*   **Pros**: 의존성이 없고 순수 CSS로 애니메이션과 테마(CSS 변수)를 다루기 쉽습니다.
*   **Cons**: 파일이 늘고 공통 색·간격 변수를 직접 관리해야 합니다.
*   **Reason for Rejection**: Rejected by author (범위 결정): Tailwind CSS 학습을 겸합니다. CSS 변수 테마는 Tailwind v4의 `@theme`로도 같은 방식으로 둘 수 있어(Detailed Implementation Plan 파일 5), CSS Modules가 주는 추가 이점이 작습니다.

#### Alternative O: 시험 전용 Supabase 프로젝트를 따로 만들어 e2e 실행

*   **Pros**: 운영 데이터와 완전히 분리되고, 정리 코드 오류가 운영 데이터에 닿지 않습니다.
*   **Cons**: 프로젝트가 둘이 되어 마이그레이션을 두 곳에 적용해야 하고, 두 스키마가 어긋나면 시험은 통과하는데 운영에서 실패합니다.
*   **Reason for Rejection**: Rejected by author (범위 결정): 프로젝트를 둘로 나누면 마이그레이션을 두 곳에 적용해야 하고 스키마가 어긋날 수 있습니다. 1인 프로젝트에서 이 관리 비용을 피하려고 운영 프로젝트의 시험용 계정으로 e2e를 합니다. 받아들인 비용은 운영 데이터를 지킬 규칙(`[e2e]` 접두사, 정리 코드, `rls.spec.ts` 선행 중단, 별도 시험 계정)을 계속 유지하는 것입니다(Risks R8). 리뷰(2026-11-29)에서 RLS·검색·완료 목록은 SQL 시험 스크립트로 더 싸게 검증할 수 있다는 지적이 있었으나, 개발 연습 목적으로 Playwright 구성을 유지합니다.

#### Alternative P: e2e 자동화 없이 SQL 시험 스크립트와 실기기 수동 확인

*   **Pros**: 도구가 가장 적고 트랜잭션 롤백이라 데이터가 남지 않습니다.
*   **Cons**: 임시 저장과 재전송 같은 화면 흐름이 자동으로 검증되지 않습니다.
*   **Reason for Rejection**: Rejected by author (범위 결정): 임시 저장과 재전송 같은 화면 흐름을 자동으로 확인하고, Playwright 학습을 겸하려고 e2e를 둡니다. 받아들인 비용은 Risks R8입니다.

#### Alternative Q: Postgres 기본 전문 검색(`to_tsvector`)

*   **Pros**: DB에 들어 있는 기능이라 따로 정규화 열을 만들 필요가 없고, 단어 단위 검색에 맞습니다.
*   **Cons**: 한국어 조사를 처리하지 못합니다(브리프 Analysis). 단어 단위라서 "리포트클립"이 "리포트클립로"나 "리포트 클립"을 모두 찾는 부분 일치에는 맞지 않습니다.
*   **Reason for Rejection**: Rejected after analysis (브리프, 2026-11-23): 부분 일치와 조사가 붙은 단어를 찾아야 하는데 Cons 때문에 목표를 채우지 못합니다. 시험은 `ILIKE` 방식만 했고(B2), 전문 검색을 직접 시험해 보지는 않았습니다. 받아들인 비용은 공백을 지워서 생기는 오탐입니다(Risks R14).

## Non-Functional Requirements

### 보안과 개인정보

*   브라우저가 가진 키는 `anon` 키뿐입니다. 이 키는 공개되어도 되도록 모든 테이블에 RLS를 켜고, `anon`에게는 어떤 테이블 권한도 주지 않습니다.
*   앱과 cron은 `service_role` 키를 쓰지 않습니다. `anon`이 부를 수 있으면서 데이터를 바꾸는 DB 함수는 `keepalive()` 하나이고, 이 함수는 `system_status`의 시각 한 칸만 바꾸고, `security definer`이므로 `search_path`를 고정합니다.
*   쿠키 세션에서는 서버 액션이 CSRF 대상이 됩니다. 2026-12-05에 공식 문서로 확인했습니다. Next.js는 서버 액션 요청의 `Origin`과 `Host`(또는 `X-Forwarded-Host`)가 다르면 거부하고(`Origin` 헤더가 없는 요청은 경고만 하고 통과), `@supabase/ssr` 쿠키의 기본값은 `SameSite=Lax`입니다. 두 기본값을 그대로 쓰고 `allowedOrigins`는 설정하지 않습니다. 같은 쿠키의 기본값은 `httpOnly: false`라서 XSS가 생기면 스크립트가 토큰을 읽을 수 있습니다. 본문을 평문으로만 표시하는 규칙을 지킵니다. 서버 액션의 요청 본문 기본 한도는 1MB이므로, 이보다 긴 메모의 처리는 3단계 전에 정합니다.
*   메모를 외부 클라우드(Supabase, Vercel)에 저장하는 것은 사용자의 판단입니다. 이 앱은 저장 내용에 대한 정책 확인을 대신하지 않습니다.
*   이 앱을 포트폴리오로 공개할 때는 실제 메모가 보이면 안 됩니다. 로그인 없이는 아무 데이터도 보이지 않고(RLS), 다른 사람은 계정을 만들 수 없고(가입 차단), 공개용 시연은 실제 데이터가 없는 별도 계정이나 화면 캡처로 합니다. 소스를 공개 저장소에 올릴 때는 `.env`, `.env.*`, `backup/`이 제외되어 있어야 합니다(환경 변수와 비밀 절의 파일 표).

### 성능

*   홈 화면 앱을 열면 로그인 화면 없이 입력창이 뜨는 것이 핵심 요구입니다. 첫 화면은 서버에서 그려지므로 서버 왕복을 기다립니다(Risks R4). 입력 화면은 메모 목록 같은 DB 데이터를 기다리지 않고 입력창부터 보여 줍니다. 콜드 스타트에서 입력창이 보일 때까지 걸리는 시간은 쿠키 세션 게이트에서 재서 시험 페이지와 비교합니다.
*   검색은 로그인 사용자의 RLS 아래에서 `ilike`가 `pg_trgm` 인덱스를 쓰지 못해 검색어 길이와 관계없이 사용자 행 전체를 훑습니다. 합성 메모 10만 건에서 약 0.4초였고 건수에 비례해 늘어납니다(2026-12-06 측정, Risks R10).

### 롤아웃과 롤백

*   새 프로젝트로 시작하고 시험 페이지(`scattered-notepad-spike`)의 설정과 cron은 정리(tasklist B8) 때까지 그대로 둡니다(접속 유지 절). 쿠키 세션 시험이 실패하면 클라이언트 세션으로 되돌립니다.
*   마이그레이션은 되돌리는 SQL을 따로 두지 않습니다. 개인 한 명의 프로젝트이므로, 잘못된 마이그레이션은 새 마이그레이션으로 고치고, 큰 변경 전에는 `pg_dump`로 덤프를 받습니다.
*   앱 DB의 백업과 복원은 `pg_dump`(PC에서 풀러 주소로 접속)가 맡습니다(Risks R1). 앱의 JSON 내보내기는 다른 도구로 옮기기 위한 것이고, 앱 DB로 되돌리는 기능은 없습니다.

## Risks & Mitigations

| # | 위험 | 영향 | 대응 | 상태 |
|---|---|---|---|---|
| R1 | 단일 저장소 데이터 손실(실수 삭제, 마이그레이션 오류, 프로젝트 손상) | 모든 메모 | `pg_dump`를 주 1회 받고, 큰 마이그레이션 전에 한 번 더 받습니다. 덤프는 PC의 `backup/`(git 제외)에 둡니다. 메모 영구 삭제는 보관함에서 확인을 거쳐야 합니다. 백업은 이 PC의 `backup/` 한 곳뿐이고, 복원은 임시 스키마에 29건을 되살린 시험까지만 했습니다(새 프로젝트로 전체를 되살린 적은 없음). 주 1회는 사람이 기억해서 해야 합니다(알림은 Future Improvements). | 운영 규칙(슬라이스 0부터), 받아들인 한계 |
| R2 | Supabase Free 프로젝트 정지(7일 저활동) | 앱 사용 불가 | 하루 1회 cron 접속 유지, 설정 화면에 마지막 성공 시각과 48시간 경고. 경고는 설정 화면을 열어야 보이는 한계가 있습니다(2026-12-02 작성자 결정: 메인 화면에는 두지 않음). 정지돼도 Supabase 대시보드에서 복원할 수 있고, 복원 가능 기간은 대시보드에서 확인해야 합니다(공식 문서가 90일과 1년으로 엇갈림) | 설계 반영 |
| R3 | 홈 화면 앱 세션 만료(특히 iOS) | 매번 로그인해야 해서 사용을 포기 | 쿠키 세션 7일 게이트, 실패 시 클라이언트 세션으로 전환. iPhone은 기기가 없어 사용자 테스트 때 확인(그 전까지 미검증). A4는 바닐라 JS 시험 페이지라서 Next.js 클라이언트 세션의 폴백은 검증 전(받아들인 한계) | 게이트로 확인 |
| R4 | 첫 화면이 서버 왕복(Vercel, 필요하면 Supabase Auth)을 기다림 | 입력 시작이 늦어짐 | 게이트에서 콜드 스타트 시간을 재서 시험 페이지와 비교(기록만, 판정 조건 아님). 공통 레이아웃에서 DB 조회와 중복 로그인 확인을 하지 않음 | 게이트에서 기록 |
| R5 | 오프라인·약한 신호에서 앱을 새로 열면 입력창이 없음 | 이동 중 메모 불가 | 받아들임(Non-Goal: 완전한 오프라인). 이미 열린 화면의 저장 실패만 임시 저장으로 다룸 | 받아들인 한계 |
| R6 | 브라우저 저장소가 지워지면 전송 대기분 유실 | 아직 서버에 없는 메모 | "전송 대기 N건" 표시로 알아챌 수 있게 함. 그 이상은 막지 않음 | 받아들인 한계 |
| R7 | 내보내기가 함수 실행 시간 한도에 걸리거나 일부가 빠짐 | 탈출 경로 실패 또는 누락 | 스트리밍 응답(크기 한도 없음), `counts`와 배열 길이 대조, 슬라이스 0 사용 중 내보내기 시간 측정 | 설계 반영, 측정 대기 |
| R8 | 운영 DB에서 e2e 실행 | 정리 코드 오류로 운영 데이터 손상 | 별도 시험 계정, `[e2e]` 접두사 행만 정리, `rls.spec.ts`가 실패하면 중단(Verification Plan) | 설계 반영 |
| R9 | 공개 저장소로 설정 정보(프로젝트 ref, 풀러 주소) 노출 | 로그인 시도 대상이 됨 | 가입 차단, RLS, 비밀번호 관리자가 만든 긴 비밀번호. `.env*`, `backup/`은 git에서 제외 | 설계 반영 |
| R10 | 검색이 RLS 아래에서 전체 스캔 | 메모가 쌓이면 검색이 느려질 수 있음 | **측정 완료(2026-12-06)**: 임시 스키마에 `memos`와 같은 열·인덱스·RLS 표를 만들고 합성 메모 10만 건(약 83MB)을 넣어 `authenticated` 역할로 잰 결과, 1·2·3글자와 없는 검색어 모두 약 0.38~0.40초(합격선 1초 이내, 작성자 승인값)였습니다. **발견**: `ilike`는 leakproof가 아니라서 RLS 아래에서는 `pg_trgm` 인덱스가 쓰이지 않습니다(인덱스를 쓰는 역할로 재면 3글자 검색이 0.6ms). 그래서 길이와 관계없이 전체 스캔이고 건수에 비례해 늘어납니다(100만 건이면 약 4초 예상). 임시 스키마는 삭제했습니다. 대책: 검색 함수를 `security definer`로 바꾸고 `user_id = auth.uid()`를 직접 거는 방법이 있으나(인덱스 사용), 지금은 하지 않고 검색이 1초를 넘으면 적용합니다 | 합격, 대책은 보류 |
| R11 | Vercel Hobby 약관(비상업·개인 용도 제한) | 계정 제한 | 개인 메모 용도로만 씀. 해당 여부는 작성자 판단 | 작성자 판단 |
| R12 | 운영 DB에 마이그레이션이 바로 적용됨(스테이징 없음) | 잘못된 마이그레이션이 운영 데이터를 바꿈 | 큰 변경 전에 `pg_dump`를 받고, 잘못되면 새 마이그레이션으로 고칩니다. 열 삭제나 타입 변경처럼 되돌리기 어려운 변경은 `pg_dump`를 받은 뒤 `begin; ... 확인 쿼리; rollback;`으로 먼저 실행해 봅니다. 마이그레이션 안에 `commit`이 없어야 하고, 트랜잭션 안에서 실행할 수 없는 문장은 이 방법으로 확인하지 못합니다. 실행하는 동안 운영 DB에 잠금이 걸립니다. 새 프로젝트로 전체를 복원해 본 적은 없음(R1) | 설계 반영 |
| R13 | 미분류함이 쓰레기통이 됨 | 분류가 쌓여 검색·완료 기록의 가치가 떨어짐 | `/folders`에서 미분류 개수와 방치 일수를 보여 줍니다. 푸시 알림은 쓰지 않음(브리프) | 설계 반영 |
| R14 | 공백을 지운 검색이 단어 경계를 넘어 엉뚱한 메모를 찾음 | 검색 결과에 잡음이 섞임(브리프 Analysis 5) | 보관 표시와 탭 필터로 줄이고, 오탐이 실제로 거슬릴 때 대책을 정함 | 받아들인 한계 |

## Future Improvements

*   **마지막 백업·내보내기 시각 표시**: `pg_dump`(백업)와 `/api/export`(탈출 경로)는 사람이 기억해서 해야 합니다. 두 시각을 따로 기록하고, N일(예: 14일)이 지나면 화면에 알림을 보여 줍니다. 슬라이스 0 범위를 늘리지 않기 위해 뒤로 미룹니다.
*   **분류 제안(슬라이스 2, 3)**: 키워드 규칙 제안, 이력 기반 제안, 새 분류철 제안. 슬라이스 0부터 쌓는 `classification_events`가 근거입니다.
*   **포스트잇 애니메이션과 일러스트 테마(슬라이스 3)**: 색과 간격이 `globals.css`의 CSS 변수와 `src/components/ui/`의 자체 컴포넌트에 모여 있어서, 이 파일들만 고쳐 테마를 바꿀 수 있습니다.

--------------------------------

## Detailed Implementation Plan

작업 폴더는 `C:\mygit\pjy-dir`입니다. 이미 있는 `supabase/`(CLI 연결 완료, 원격 프로젝트 `scattered-notepad`)는 그대로 쓰고, 앱은 새 폴더 `scattered-notepad/`에 만듭니다. 패키지 관리자는 npm이고, Node.js는 설치된 v24를 씁니다. 버전은 `package-lock.json`이 고정합니다(`^`는 범위일 뿐 고정이 아닙니다). 게이트 앱에 이미 설치된 값은 `next` 16.4.6, `react`·`react-dom` 19.3.0, `@supabase/ssr` ^0.12.7, `@supabase/supabase-js` ^2.120.0, `tailwindcss` 4.3.3입니다. 아직 설치하지 않은 `vitest`, `@playwright/test`, `idb-keyval`, `fake-indexeddb`, `tsx`, `dotenv`는 E2·E4에서 설치할 때 `npm view`로 최신 값을 확인하고 잠금 파일에 맡깁니다. `typescript`는 설치된 5 계열을 유지하고 올리지 않습니다(`npm view` 최신은 7이지만 시험하지 않음).

### 구현 순서

1.  **쿠키 세션 시험 (게이트)**: 아래 "게이트 앱의 범위"의 파일만으로 앱을 만들어 Vercel에 올립니다. Android에서 1일·3일·7일 뒤 로그인 유지와 콜드 스타트 시간을 기록합니다(Technical Plan의 첫 단계. iPhone은 사용자 테스트 때 확인). Android에서 실패하면 다시 시험하지 않고 tasklist A4 결과를 근거로 클라이언트 세션으로 전환한 뒤 설계를 고칩니다. 이 시험 중에도 2단계(DB 마이그레이션, 파일 1~3)는 병행할 수 있습니다. 2026-12-08부터는 3단계 이후도 병행합니다(Technical Plan "슬라이스 0의 첫 단계"의 변경 조건).
2.  DB 마이그레이션(파일 1~3)을 원격에 적용하고, 시험용 계정을 대시보드에서 만듭니다.
3.  (3a, tasklist E2) 화면, 서버 액션, 임시 저장(파일 5·8~16)을 만듭니다. 파일 8의 `gen:types`로 타입을 만든 뒤 시작합니다.
4.  (3b, tasklist E3) 내보내기, 접속 유지와 cron, 서비스 워커, 변환 스크립트(파일 17·18·21·23)를 만들고 배포합니다.
5.  (tasklist E4·E5) 시험을 쓰고 통과시킵니다. 슬라이스 0의 완료 조건은 아래 목록 하나입니다: ① Verification Plan의 Compilation/Unit/Lint/Test Coverage/E2E 항목이 모두 통과(`rls.spec.ts`가 먼저), ② "내보내기 완료 시험" 일치, ③ "접속 유지 cron 확인"(tasklist E6), ④ Android 세션 유지(1단계 게이트).

### 게이트 앱의 범위 (1단계)

| 파일 번호 | 게이트에서 만드는 것 |
|---|---|
| 4 | 전부. 설치 명령은 `@supabase/ssr`, `@supabase/supabase-js`까지만 필요합니다. 생성기가 만든 `src/app/page.tsx`는 `(app)/page.tsx`와 같은 `/` 경로이므로 지웁니다. |
| 5 | `globals.css`만. 화면은 기본 HTML 요소로 만듭니다. |
| 6, 7 | `src/proxy.ts`, `lib/supabase/proxy.ts`, `server.ts`. `client.ts`는 만들지 않고, 타입 인자(`database.types.ts`) 없이 씁니다. |
| 10 | `auth.ts`의 `signIn`, `signOut` |
| 12 | 루트 레이아웃(서비스 워커 등록 제외)과 로그인 화면 |
| 14 | 임시 `src/app/(app)/page.tsx`: 빈 입력창과 로그아웃 버튼만. 저장하지 않고 DB를 조회하지 않습니다. |
| 20 | 매니페스트와 아이콘 세 개. `offline.html`은 제외. 앱 이름은 시험 페이지("메모 시험")와 구분되게 "흩어진 메모장"으로 둡니다. |
| 19 | `vercel.json`에 `"framework": "nextjs"`만 둡니다(CLI로 만든 프로젝트는 프리셋이 "Other"라서 화면 경로가 404였습니다, 2026-12-05). cron은 3단계에서 추가합니다. |
| 22 | `.gitignore`(`.env*`를 제외하되 `!.env.example`)와 `.env.example` |

*   **서비스 워커(파일 21)는 넣지 않습니다.** 로그인 유지 확인에 필요하지 않습니다. 설치한 아이콘이 주소창 없이 열리지 않으면(`standalone` 설치 실패) 그때 추가하고, 7일 계산은 다시 시작합니다.
*   **배포**: Vercel 프로젝트 `scattered-notepad`를 새로 만듭니다. 대시보드에 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`를 등록하고, `scattered-notepad/` 폴더에서 `npx vercel deploy --prod`로 올립니다. Git 연동은 쓰지 않습니다. 로그인은 tasklist A5에서 만든 계정으로 작성자가 직접 합니다.
*   **통과 뒤**: 이 파일들을 그대로 이어서 개발합니다. 임시 `page.tsx`는 파일 14로 바꿉니다. 1단계에는 DB 마이그레이션이 필요 없습니다.

### E2 전 확정 사항 (Stage 9 J3~J8, 2026-12-06)

작성자가 정한 것과, 작성자 결정이 없어 제가 둔 기본값을 구분해 적습니다. 파일 9~16의 서술은 이 표에 맞춰 고쳤습니다(2026-12-06).

| 항목 | 결정 | 출처 |
|---|---|---|
| 본문 수정(J7) | 슬라이스 0에 넣습니다. `memos.ts`에 `updateMemoBody(id, body)` 추가, 온라인일 때만, 수정 이력은 남기지 않습니다(`updated_at`만 갱신). 본문이 비면 거부합니다. | 작성자 |
| 세션 만료·로그아웃 때 대기분(J4) | 전송 대기 목록을 지우지 않고 `/login`으로 안내합니다. 다시 로그인하면 `flush()`가 보냅니다. 대기분이 있을 때 로그아웃하면 확인 문구로 경고합니다. | 작성자 |
| 탭 범위(J8) | 분류철·완료·보관 화면은 쿠키 `space`의 현재 탭만 보여 줍니다. 검색은 기본이 현재 탭이고 "전체" 필터를 둡니다(`p_space = null`). | 작성자 |
| 목록 상한(J6) | 분류철 안·완료·보관 목록은 50건씩 "더 보기"(keyset: `created_at`/`completed_at`, `id`)로 끝까지 봅니다. 검색은 200건 상한이고, 200건이 찼으면 "검색어를 더 구체적으로" 안내를 보여 줍니다. | 작성자 |
| 모바일 메뉴 | 하단에 입력·검색·분류철·완료 4개와 "더보기"(보관·설정). | 작성자 |
| PC 레이아웃 | 넓은 화면(Tailwind `md` 이상)은 좌측 사이드바 메뉴, 본문은 폭 제한한 한 열. 같은 컴포넌트를 반응형으로 씁니다. | 작성자 |
| 미분류 정리 | 메모를 탭하면 `folder-picker`가 열리는 방식 하나만 둡니다(연속 분류 모드는 만들지 않음). | 작성자 |
| 할일 분류철 생성(J7) | 분류철 만들기 화면의 "할일 분류철" 체크로 직접 만듭니다. 그 탭에 이미 있으면 체크를 막습니다. 자동 생성은 하지 않습니다. | 작성자 |
| 화면 틀(2026-12-06 와이어프레임 확정) | 모바일 입력·분류철·완료·검색·보관·설정과 PC 화면의 틀을 와이어프레임대로 갑니다. 보관은 "더보기" 안에 둡니다. 영구 삭제는 화면 안 확인 문구로 한 번 더 묻습니다. 설정은 내보내기, 접속 유지 상태, 전송 대기, 로그아웃입니다. 선택된 메뉴는 색 하나만이 아니라 굵은 글씨를 함께 씁니다(노랑과 배경의 대비가 1.68로 낮음). 노랑 위 글자는 어두운 색을 씁니다(흰 글자는 대비 1.75로 실패). | 작성자 |
| 색과 시각 모양 | `scattered-notepad/design-system/MASTER.md`(2026-12-06, ui-ux-pro-max 결과를 이 프로젝트에 맞게 고침)가 색·글꼴·간격·컴포넌트 모양의 기준이고, 화면별 예외는 `design-system/pages/`에 둡니다. 화면을 만들기 전에 이 파일을 읽습니다(`scattered-notepad/CLAUDE.md`). 값은 `globals.css` 변수와 `ui/*`만 고쳐서 바꿉니다. 위 "색은 임시 값" 서술은 이 파일로 대체됩니다. 2026-12-06 작성자가 시안 둘 중 "세리프 시안"(미색 바탕, 세리프 화면 제목, 검은 알약 기본 버튼, 노랑은 강조 점·미분류함에만)을 골랐고 MASTER를 그에 맞게 고쳤습니다. 화면 틀(하단 5칸·좌측 메뉴)은 바꾸지 않습니다. 메모 수정(떠 있는 카드, `pages/edit.md`)과 분류철 선택창(`pages/folder-picker.md`)의 모양도 같은 날 정했습니다. | 작성자(시안 선택), 세부 값은 확인 전 |
| 실패한 전송 항목(J3) | 본문이 비면 `enqueue` 전에 거부합니다. 서버가 `ok: false`를 돌려주면 항목을 남기고 "전송 대기 N건"에 센 채로 다음 `flush()`에서 다시 보냅니다. 한 건이 실패해도 나머지는 계속 보냅니다. 영구 실패 항목의 별도 처리는 슬라이스 0에서 하지 않습니다. | 기본값(작성자 확인 전) |
| 화면 갱신(J5) | 서버 액션이 끝나면 `revalidatePath`로 현재 화면을 갱신합니다. 대기 건수는 `pending-sync` 하나가 `(app)/layout.tsx`에 마운트되어 모든 화면에서 같은 값을 보여 줍니다. | 기본값(작성자 확인 전) |

*   남은 Stage 9 항목: J1~J2는 마이그레이션 파일로 확정했습니다(`supabase/migrations/20261126000100`). J10~J16은 아래 "E3·E4 전 확정 사항"에 정했습니다. R10 측정(10만 건)은 2026-12-06에 마쳤습니다(Risks R10).

### E3·E4 전 확정 사항 (Stage 9 J10~J16, 2026-12-06)

모두 제가 정한 기본값입니다(작성자 확인 전). 파일 서술과 어긋나면 이 표가 우선합니다.

**J10·J11 시험 배치와 실행**

| Verification Plan 항목 | 파일 | 방법 |
|---|---|---|
| ①②③⑩ (`system_status` 포함) | `rls.spec.ts` | 브라우저 없이 `supabase-js` 클라이언트(`anon`, 시험 계정 로그인)로 직접 호출 |
| ⑨⑪ | `rls.spec.ts` | 같은 방식. 트리거와 외래 키는 DB가 판정 |
| ④ + 이스케이프(`%`, `_`, `\`는 와일드카드로 동작하지 않음) | `search.spec.ts` | 화면 |
| ⑤⑤-2 | `capture.spec.ts` | `page.route`로 서버 액션 요청을 `abort` |
| ⑥⑥-2 | `done.spec.ts` | 화면(⑥), 시험 계정이 `completed_at`을 직접 지정해 넣은 메모로 월 경계(⑥-2) |
| ⑦⑫ + 비로그인 화면 경로가 `/login`으로 이동 | `export.spec.ts`, `auth.spec.ts` | 화면·요청 |
| ⑧ | `tests/unit/memo-ops.test.ts`와 `rls.spec.ts` | 보관 여부 검사는 `lib/memo-ops.ts`의 `deleteArchivedMemo(client, id)`에 두고 서버 액션은 이를 부르기만 합니다. 서버 액션은 시험에서 직접 부를 수 없으므로 이 함수를 시험 계정 클라이언트로 부릅니다. |
| 추가 ⑬ keepalive 401·500 | `tests/e2e/keepalive.spec.ts` | `Authorization` 없음·틀림은 401, 맞으면 200. `CRON_SECRET` 미설정 서버의 500은 단위 시험 |
| 추가 ⑭ 서비스 워커 | `sw.spec.ts` | 등록 뒤 캐시에 `/api/*`와 HTML이 없음 |
| 추가 ⑮ 변환 스크립트 실패 | `tests/unit/export-to-markdown.test.ts` | `counts` 불일치, `format_version` 2, 잘린 JSON 모두 0이 아닌 종료 코드 |

*   **실행**: `playwright.config.ts`에 프로젝트 `rls`(`testMatch: /rls\.spec\.ts/`)와 `chromium`·`mobile`(`dependencies: ['rls']`)을 둡니다. 의존 프로젝트가 실패하면 그것에 의존하는 프로젝트는 실행되지 않습니다(Playwright 공식 문서, 2026-12-06 확인). 데이터를 공유하므로 `workers: 1`, `fullyParallel: false`입니다. `webServer`는 `npm run build && npm run start`(`reuseExistingServer: false`)입니다.
*   **환경 변수 로딩**: `playwright.config.ts` 맨 위에서 `dotenv`로 `.env.local`, `.env.test.local` 순서로 읽습니다. 시험 코드는 `process.env`만 봅니다.

**J12 명령과 위치**

*   마이그레이션 적용: 저장소 루트(`C:\mygit\pjy-dir`)에서 `npx supabase db push --remote`(CLI 3.5.0, 에이전트 실행 때는 `--yes`가 필요). 적용 전 `--remote --dry-run`으로 목록 확인.
*   `gen:types`: Supabase CLI는 `supabase/` 폴더를 저장소 루트에서 찾으므로 `scattered-notepad/`에서 `npx supabase@3.5.0 gen types typescript --linked --workdir ..`로 실행합니다(`--workdir ..` 동작은 E2 첫 실행에서 확인). CLI는 devDependency에 넣지 않고 `npx`로 씁니다.
*   Vercel 환경 변수: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`는 등록됨. `CRON_SECRET`은 3b 배포 전에 Production에 등록합니다(작성자가 직접). `E2E_*`는 로컬 `.env.test.local`에만 둡니다.

**J13 실패 응답**

*   `/api/export`: 로그인 없음 → 401 `{error:"unauthorized"}`. 스트림 시작 전 DB 오류 → 500 JSON. 스트림 도중 오류 → `controller.error()`로 연결을 끊고 `console.error`(JSON이 닫히지 않아 변환 스크립트가 실패).
*   `/api/keepalive`: `CRON_SECRET` 미설정 → 500 `{error:"cron_secret_not_configured"}`(빈 Bearer를 받아들이지 않음). 헤더가 틀리면 401. `keepalive()` 호출 오류 → 500. Vercel cron은 2xx가 아니면 실패로 봅니다.

**J14 변환 스크립트 경로**

*   경로: `<출력>/<회사|개인>/<분류철 이름 또는 미분류>/<YYYY-MM-DD>_<본문 첫 줄 40자>.md`. 보관한 메모는 같은 구조를 `<출력>/보관/` 아래에 둡니다. 날짜는 `written_at`이 없으면 `created_at`을 KST로 바꾼 값입니다.
*   이름 정리: `\ / : * ? " < > |`와 제어 문자는 `_`로 바꾸고, 앞뒤 공백·마침표를 지웁니다. 비면 `untitled`입니다. 분류철 이름도 같은 규칙입니다. 같은 경로가 겹치면 `_<id 앞 8자>`를 붙입니다.

**J15·J16 파일 경계와 책임**

*   `create-next-app` 뒤에 지울 것: `src/app/page.tsx`(게이트에서 이미 지움), 기본 SVG 이미지. `.gitignore`는 `.env*`와 `!.env.example`을 둡니다(게이트에서 적용됨).
*   로그인 확인 책임: 화면 경로는 `proxy.ts`, `/api/export`는 라우트, `/api/keepalive`는 `CRON_SECRET`, 데이터는 RLS가 맡습니다.

### Target Files to Create/Modify

#### 데이터베이스 (`C:\mygit\pjy-dir\supabase\migrations\`)

##### 1. `20261126000100_core_schema.sql` (Create)

*   **Type / Scope**: SQL 마이그레이션. 이미 적용된 `20261125000000_spike_keepalive.sql`보다 뒤의 타임스탬프를 씁니다.
*   **Proposed Changes**:
    *   함수 `public.norm_text(text) returns text`: `immutable`, 소문자로 바꾸고 NFC 정규화한 뒤 모든 공백을 제거합니다. 검색 정규화 규칙의 유일한 정의입니다.
    *   함수 `public.set_updated_at()` 트리거 함수와, `memos`·`folders`의 `updated_at` 갱신 트리거.
    *   테이블 `folders`: `id uuid pk default gen_random_uuid()`, `user_id uuid not null references auth.users`, `space text not null check in ('company','personal')`, `name text not null check (btrim(name) <> '')`, `is_todo boolean not null default false`, `sort_order integer not null default 0`, `archived_at timestamptz`, `created_at`, `updated_at`. `unique (id, user_id, space)`(메모의 복합 외래 키 대상). `is_todo`는 `(user_id, space)`마다 하나만 참이 되도록 부분 고유 인덱스를 둡니다. `check (not (is_todo and archived_at is not null))`로 할일 분류철의 보관을 막습니다. 보관하지 않은 분류철의 이름은 `(user_id, space, lower(name))`로 고유합니다.
    *   테이블 `memos`: `id uuid pk`(기본값 없음, 클라이언트가 보냄), `user_id`, `space`, `folder_id uuid`, `body text not null check (btrim(body) <> '')`, `body_norm text generated always as (public.norm_text(body)) stored`, `written_at timestamptz`, `written_at_source text not null default 'none' check in ('original','estimated','none')`, `completed_at timestamptz`, `archived_at timestamptz`, `created_at timestamptz not null default now()`, `updated_at`. 복합 외래 키 `(folder_id, user_id, space) references folders (id, user_id, space)`: `folder_id`가 비면 검사하지 않으므로 미분류가 가능하고, 다른 탭이나 다른 사용자의 분류철에는 넣을 수 없습니다. `on delete`는 기본 동작(`no action`)이라서 메모가 든 분류철은 삭제가 거부됩니다(Technical Plan의 분류철 보관과 삭제). `written_at`이 비어 있으면 `written_at_source`는 `'none'`이어야 합니다(check).
    *   테이블 `classification_events`: `id uuid pk default gen_random_uuid()`, `user_id`, `memo_id uuid not null references memos on delete cascade`, `from_folder_id uuid`, `to_folder_id uuid`, `created_at`.
    *   트리거 함수 `public.log_folder_change()`와 `memos`의 `after update of folder_id` 트리거: `old.folder_id is distinct from new.folder_id`일 때만 `classification_events`에 `(new.user_id, new.id, old.folder_id, new.folder_id)`를 넣습니다. 메모 이동과 같은 트랜잭션이므로 둘 중 하나만 남는 일이 없습니다. 앱 코드만 읽어서는 이 기록이 보이지 않으므로 마이그레이션에 주석으로 적습니다.
    *   테이블 `system_status`: `key text pk`, `last_ok_at timestamptz`, `updated_at timestamptz not null default now()`. `user_id`는 없습니다. `('keepalive', null, now())` 한 줄을 넣어 둡니다.
    *   인덱스: `memos_body_norm_trgm`(`body_norm`에 `gin_trgm_ops`, 확장 `pg_trgm`은 `extensions` 스키마에 설치된 것을 씁니다. 시험에서 같은 방식이 통과했지만, 로그인 사용자의 RLS 아래에서는 이 인덱스가 쓰이지 않는다는 것을 2026-12-06 R10 측정에서 확인했습니다), `memos (user_id, space, folder_id, created_at desc)`, `memos (user_id, completed_at) where completed_at is not null`, `classification_events (user_id, memo_id)`.

##### 2. `20261126000200_rls_and_grants.sql` (Create)

*   **Type / Scope**: SQL 마이그레이션. 접근 제어.
*   **Proposed Changes**:
    *   네 테이블 모두 `enable row level security`.
    *   `folders`, `memos`, `classification_events`: `authenticated`에게 모든 명령에 대한 정책 하나씩. `using`과 `with check` 모두 `user_id = (select auth.uid())`.
    *   `system_status`: `authenticated`에게 `select` 정책만(`using (true)`). 쓰기 정책은 없습니다. 쓰기는 `security definer`인 `keepalive()`만 합니다(파일 3).
    *   `grant select, insert, update, delete`를 세 테이블에서 `authenticated`에게, `system_status`는 `select`만 줍니다. `anon`에게는 어떤 테이블에도 주지 않습니다(이 프로젝트는 새 테이블에 기본 권한이 없습니다).

##### 3. `20261126000300_search_and_done_functions.sql` (Create)

*   **Type / Scope**: SQL 마이그레이션. 검색과 완료 목록의 계산을 DB 한 곳에 둡니다. 두 함수 모두 `security invoker`(호출한 사용자의 RLS 적용)입니다.
*   **Proposed Changes**:
    *   `public.search_memos(p_query text, p_space text default null, p_include_archived boolean default true) returns setof public.memos`: `norm_text(p_query)`를 구하고, 비어 있으면 빈 결과를 돌려줍니다. 아니면 `\`, `%`, `_`를 이스케이프한 뒤 `body_norm ilike '%' || … || '%'`로 찾고, `p_space`·`p_include_archived`로 거르며, `created_at` 내림차순으로 최대 200건을 돌려줍니다.
    *   `public.completed_memos(p_period text, p_anchor date default ((now() at time zone 'Asia/Seoul')::date), p_space text default null) returns setof public.memos`: `p_period`는 `'day'`·`'week'`·`'month'`만 허용합니다. 시작은 `date_trunc(p_period, p_anchor::timestamp) at time zone 'Asia/Seoul'`(주는 월요일 시작), 끝은 `(date_trunc(p_period, p_anchor::timestamp) + ('1 ' || p_period)::interval) at time zone 'Asia/Seoul'`이고(KST 벽시계 값에 기간을 더한 뒤 변환합니다. 변환한 `timestamptz`에 더하면 UTC 기준으로 계산되어 월말 날짜가 빠집니다), `completed_at`이 [시작, 끝)에 있는 메모를 `completed_at` 내림차순으로 돌려줍니다.
    *   두 함수의 `execute` 권한은 `public`과 `anon`에서 거두고 `authenticated`에게만 줍니다(`revoke ... from public, anon`).
    *   `keepalive()`를 `create or replace`로 다시 정의합니다. `security definer`, `set search_path = ''`를 유지하고, 본문을 `update public.system_status set last_ok_at = now(), updated_at = now() where key = 'keepalive' returning last_ok_at`로 바꿉니다. 돌려주는 값은 기존처럼 `timestamptz` 하나이므로 함수 시그니처가 같고, 시험 페이지의 cron(`scattered-notepad-spike/api/keepalive.js`)도 그대로 동작합니다. `anon`과 `authenticated`의 `execute` 권한은 유지합니다(cron이 `anon` 키로 호출). 이 파일은 `system_status`를 만드는 파일 1보다 뒤에 적용됩니다.

#### 앱 설정 (`C:\mygit\pjy-dir\scattered-notepad\`)

##### 4. `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs` (Create)

*   **Type / Scope**: 프로젝트 설정. `npx create-next-app@latest`(TypeScript, App Router, `src/` 폴더, ESLint, Tailwind, Turbopack, 가져오기 별칭 `@/*`)로 만든 뒤, 필요 없는 예시 파일(기본 홈 화면, 기본 이미지)을 지웁니다.
*   **Proposed Changes**: `package.json`의 scripts는 `dev`, `build`, `start`, `lint`, `typecheck`(`tsc --noEmit`), `test`(`vitest run`), `test:e2e`(`playwright test`), `export:md`(`tsx scripts/export-to-markdown.ts`), `gen:types`(`supabase gen types typescript --linked > src/lib/database.types.ts`)를 둡니다. 의존성에 `@supabase/ssr`, `@supabase/supabase-js`, `idb-keyval`을, 개발 의존성에 `vitest`, `fake-indexeddb`, `@playwright/test`, `tsx`, `dotenv`를 추가합니다. `next.config.ts`에는 별도 설정을 두지 않습니다.

##### 5. `src/app/globals.css`, `src/components/ui/button.tsx`, `input.tsx`, `textarea.tsx`, `badge.tsx`, `dialog.tsx` (Create)

*   **Type / Scope**: Tailwind 기반 자체 기본 컴포넌트. 컴포넌트 라이브러리는 쓰지 않습니다.
*   **Proposed Changes**: `globals.css`에 Tailwind v4의 `@theme`로 색, 간격, 글자 크기를 CSS 변수로 모읍니다. `button`, `input`, `textarea`, `badge`는 변수만 쓰는 작은 컴포넌트입니다. `dialog`는 브라우저 기본 `<dialog>`와 `showModal()`을 감싼 것으로, 초점 가두기와 `Esc` 닫기는 브라우저 기본 동작에 맡기고, 실제 동작은 구현 때 확인합니다. 선택창(분류철 고르기, 기간 전환)은 기본 `<select>` 또는 버튼 목록을 `dialog`에 넣어 만들고, 탭 전환은 `aria-current`를 쓴 링크로 만듭니다. 알림 팝업은 만들지 않고 화면 안의 상태 문구로 보여 줍니다. 슬라이스 3에서 테마를 바꿀 때는 `globals.css`의 변수와 `ui/*`만 고칩니다.

##### 6. `src/proxy.ts` (Create)

*   **Type / Scope**: Next.js 16 요청 가로채기.
*   **Proposed Changes**: `export async function proxy(request)`가 `lib/supabase/proxy.ts`의 `updateSession`을 부릅니다. `matcher`는 `_next/static`, `_next/image`, 아이콘, `sw.js`, `manifest.webmanifest`, `offline.html`, `api/keepalive`를 뺀 모든 경로입니다.

##### 7. `src/lib/supabase/proxy.ts`, `server.ts`, `client.ts` (Create)

*   **Type / Scope**: Supabase 클라이언트 3종. `service_role` 키를 쓰는 클라이언트는 만들지 않습니다.
*   **Proposed Changes**:
    *   `proxy.ts`: 요청 쿠키로 서버 클라이언트를 만들고 `auth.getClaims()`로 토큰을 갱신합니다. 갱신된 쿠키를 요청과 응답 양쪽에 쓰고, `setAll`이 넘겨주는 `Cache-Control`, `Expires`, `Pragma` 헤더를 응답에 붙입니다. 로그인하지 않았을 때 `/login`으로 보내는 것은 화면 경로(`/login` 제외)에만 합니다. `/api/*`는 보내지 않고 그대로 통과시켜, 라우트가 직접 판단합니다(`/api/export`는 401, `/api/keepalive`는 `CRON_SECRET`). 화면 경로의 로그인 확인은 이 파일 한 곳에서만 합니다.
    *   `server.ts`: 서버 컴포넌트·서버 액션용 `createClient()`. `cookies()`를 읽고, 쓰기 실패(서버 컴포넌트)는 무시합니다.
    *   `client.ts`는 슬라이스 0에서 만들지 않습니다(로그아웃을 포함해 브라우저에서 쓰는 곳이 없음. 로그아웃은 서버 액션 `signOut`). 쓸 곳이 생기면 그때 추가합니다.

##### 8. `src/lib/database.types.ts`, `src/lib/types.ts` (Create)

*   **Type / Scope**: 데이터 행 타입. 행 타입은 생성하고, 생성되지 않는 타입만 손으로 씁니다.
*   **Proposed Changes**: `database.types.ts`는 `npm run gen:types`(`supabase gen types typescript --linked`, 원격 프로젝트에서 Docker 없이 생성)로 만들고 커밋합니다. 마이그레이션을 적용할 때마다 다시 생성합니다. `types.ts`에는 생성 타입에서 꺼낸 별칭(`Folder`, `Memo` 등)과 내보내기 JSON의 `ExportFile` 타입만 둡니다.

##### 9. `src/lib/queries.ts` (Create)

*   **Type / Scope**: 서버에서 읽는 함수 모음.
*   **Proposed Changes**: `listFolders(space)`(보관하지 않은 분류철), `archivedFolders(space)`, `recentMemos(space, limit)`, `folderMemos(folderId, cursor?)`, `unclassifiedMemos(space, cursor?)`(개수와 가장 오래된 메모의 방치 일수 포함), `searchMemos(q, space|null, includeArchived)`(`search_memos` 호출, `null`이 전체 탭), `completedMemos(period, anchor, space, cursor?)`(`completed_memos` 호출), `archivedMemos(space, cursor?)`, `getKeepaliveStatus()`. 목록 함수는 50건씩 돌려주고 다음 `cursor`(정렬 열 값과 `id`)를 함께 줍니다("E2 전 확정 사항"). `completed_memos`는 상한이 없으므로 `cursor`·50건 제한은 쿼리 쪽에서 `range`/조건으로 겁니다. 모두 `server.ts`의 클라이언트를 씁니다.

##### 10. `src/lib/actions/auth.ts`, `memos.ts`, `folders.ts` (Create)

*   **Type / Scope**: 서버 액션(`'use server'`).
*   **Proposed Changes**:
    *   `auth.ts`: `signIn(email, password)`은 `signInWithPassword`, `signOut()`. 가입 함수는 만들지 않습니다.
    *   `memos.ts`: `saveMemo({id, space, body})`는 생성 전용이며 새 메모는 항상 미분류로 만듭니다. `insert ... on conflict (id) do nothing`(supabase-js의 `upsert(..., { ignoreDuplicates: true })`)이고, 이미 있으면 바꾸지 않고 성공으로 돌려줍니다. 본문이 비어 있으면 거부합니다. `setCompleted(id, done)`은 `completed_at`을 서버 액션이 만든 현재 시각(`new Date().toISOString()`, 서버 시계) 또는 `null`로. `moveMemo(id, folderId|null)`은 `folder_id`만 바꿉니다. 분류 이력은 DB 트리거가 기록합니다(파일 1). `updateMemoBody(id, body)`(본문 수정, 빈 본문 거부, `updated_at`만 갱신), `setArchived(id, archived)`, `deleteMemoPermanently(id)`(보관된 메모만 허용).
    *   `folders.ts`: `createFolder(space, name, isTodo)`, `renameFolder`, `setFolderArchived`(할일 분류철이면 DB check가 거부하고 그 이유를 돌려줌), `deleteFolderPermanently(id)`(안에 메모가 있으면 외래 키가 거부하고 "메모를 먼저 옮기세요"를 돌려줌).
    *   모든 액션은 결과를 `{ ok: true } | { ok: false, error }`로 돌려주고, 던지지 않습니다.

##### 11. `src/lib/pending-queue.ts` (Create)

*   **Type / Scope**: 임시 저장(전송 대기) 목록.
*   **Proposed Changes**: `idb-keyval`로 항목마다 IndexedDB 키 `pending:<id>`를 두고 `{id, space, body, createdAt}`를 저장합니다. 배열 하나에 모아 두면 `remove`가 배열을 읽고 다시 쓰는 사이에 새 `enqueue`가 끼어 새 항목이 지워질 수 있으므로, 항목별 키로 `enqueue`와 `remove`가 서로 다른 키만 건드리게 합니다. `enqueue({space, body})`(안에서 `id`를 `crypto.randomUUID()`로, `createdAt`을 현재 시각으로 만들어 `{id}`를 돌려줌), `list()`(`entries()`에서 `pending:` 키만 골라 `createdAt` 순으로 정렬), `remove(id)`, `flush()`(목록을 오래된 순으로 `saveMemo`에 보내고 성공한 것만 지움)를 제공합니다. `saveMemo`를 부르는 곳은 `flush()` 하나뿐입니다. 실패한 항목은 그대로 두고 다음 `flush`에서 다시 보냅니다. 같은 항목이 두 번 보내져도 서버의 생성 전용 저장(파일 10)이 무시하므로 클라이언트에서 막지 않습니다.

##### 12. `src/app/layout.tsx`, `src/app/login/page.tsx` (Create/Modify)

*   **Type / Scope**: 루트 레이아웃과 로그인 화면.
*   **Proposed Changes**: 루트 레이아웃에 `<html lang="ko">`, `manifest` 링크, `theme-color`, `apple-touch-icon`, 서비스 워커 등록 컴포넌트를 둡니다. 로그인 화면은 이메일·비밀번호 입력과 `signIn` 액션뿐이며 가입 링크가 없습니다. 실패하면 이유를 한 줄로 보여 줍니다.

##### 13. `src/app/(app)/layout.tsx`, `src/components/space-tabs.tsx`, `keepalive-status.tsx` (Create)

*   **Type / Scope**: 로그인 후 공통 레이아웃과 접속 유지 상태 표시 부품.
*   **Proposed Changes**: 레이아웃은 DB를 조회하지 않고 로그인 확인도 다시 하지 않습니다(로그인 확인은 파일 6·7의 `proxy`가 맡고, 데이터 보호는 RLS가 맡음). 위쪽에 회사·개인 탭 전환(선택한 탭은 쿠키 `space`에 저장해 새로고침해도 유지)을 두고, 이동 메뉴(입력, 검색, 분류철, 완료, 보관, 설정)는 같은 링크 목록에서 두 형태로 그립니다. 좁은 화면은 하단에 입력·검색·분류철·완료 4개와 "더보기"(보관·설정), 넓은 화면(`md` 이상)은 좌측 사이드바에 6개를 모두 둡니다. `pending-sync`도 이 레이아웃에 한 번만 마운트해 모든 화면에서 전송 대기 건수를 보여 주고 `flush()`를 맡습니다. `keepalive-status`는 설정 화면에서만 쓰며, `getKeepaliveStatus()`로 마지막 성공 시각을 보여 주고 48시간을 넘기면 경고색으로 바꿉니다. 값이 아직 없으면(`last_ok_at`이 NULL) "아직 기록 없음"을 경고색으로 보여 줍니다.

##### 14. `src/app/(app)/page.tsx`, `src/components/capture-form.tsx`, `pending-sync.tsx` (Create)

*   **Type / Scope**: 입력 화면(홈).
*   **Proposed Changes**: 입력창을 서버 데이터를 기다리지 않고 먼저 그리고, 최근 메모 목록은 아래에서 따로 불러옵니다. 저장 버튼은 `enqueue`가 성공하면 입력창을 바로 비우고 `flush()`를 부릅니다. `enqueue`가 실패하면 비우지 않고 오류를 보여 줍니다. `pending-sync`(파일 13의 레이아웃에 마운트)는 화면이 열릴 때와 `online` 이벤트에서 `flush()`를 부르고, 대기 건수를 "전송 대기 N건"으로 보여 줍니다. 입력창은 본문이 비었으면 `enqueue` 전에 거부합니다. 저장 뒤에는 아무 창도 띄우지 않습니다. 전송 대기 중인 메모는 최근 메모 목록에 아직 나오지 않고 "전송 대기 N건"으로만 보이므로, 분류는 서버에 저장된 메모에만 합니다.

##### 15. `src/components/memo-list.tsx`, `memo-item.tsx`, `folder-picker.tsx`, `confirm-delete-dialog.tsx`, `src/lib/format.ts` (Create)

*   **Type / Scope**: 메모 목록 화면 부품.
*   **Proposed Changes**: `memo-item`은 본문, 작성일(`written_at`이 없으면 저장일), 분류철 이름, 보관 표시를 보여 줍니다. 체크박스는 메모가 `is_todo` 분류철에 있을 때만 보이고, 체크 해제가 완료 취소입니다. 날짜는 `format.ts`가 KST로 바꿉니다. 날짜 출처 표시는 슬라이스 0에서 항상 `'none'`이므로 슬라이스 1로 미룹니다. 분류철 변경은 `folder-picker`로 합니다(미분류함 화면에서는 메모를 누르면 바로 열리고, 다른 목록에서는 메모 수정 카드의 분류철 칩으로 엽니다). 체크박스를 누를 때는 카드가 열리지 않습니다. 미분류함 밖에서 메모를 누르면 메모 수정 카드(떠 있는 `<dialog>`, `design-system/pages/edit.md`)가 열리고, 저장하면 `updateMemoBody`를 부릅니다. 목록 끝에는 "더 보기" 버튼(50건 단위)을 둡니다. `confirm-delete-dialog`는 보관함에서만 쓰며, 영구 삭제 전에 한 번 더 묻습니다.

##### 16. `src/app/(app)/search/page.tsx`, `folders/page.tsx`, `folders/unclassified/page.tsx`, `folders/[id]/page.tsx`, `done/page.tsx`, `archive/page.tsx`, `settings/page.tsx` (Create)

*   **Type / Scope**: 나머지 화면.
*   **Proposed Changes**: 검색은 입력할 때마다가 아니라 제출 시 `searchMemos`를 부르고, 탭 필터(현재 탭 기본, "전체" 선택 가능)와 보관 포함 여부 필터를 둡니다. 결과가 200건이면 "검색어를 더 구체적으로" 안내를 보여 줍니다. 분류철·완료·보관 화면은 현재 탭만 보여 줍니다. 분류철 화면은 분류철 목록(미분류함 포함, 미분류 개수와 방치 일수)과 만들기("할일 분류철" 체크 포함, 그 탭에 이미 있으면 체크 불가)·이름 바꾸기·보관을 제공하고, 아래쪽에 보관된 분류철 목록(열어 보기, 보관 해제, 빈 분류철만 영구 삭제)을 둡니다. 목록의 미분류함을 누르면 `/folders/unclassified`로 갑니다. 이 화면은 쿠키 `space`의 탭에 대해 `unclassifiedMemos(space)`를 보여 주고, 메모의 분류철 변경은 다른 목록과 같이 `folder-picker`로 합니다. 완료 화면은 일·주·월 전환과 이전·다음 이동(`anchor`)으로 `completedMemos`를 읽기만 합니다. 설정 화면은 내보내기 링크(`/api/export`), 접속 유지 상태(`keepalive-status`), 로그아웃을 둡니다.

##### 17. `src/app/api/export/route.ts` (Create)

*   **Type / Scope**: 전체 내보내기 라우트 핸들러(`GET`).
*   **Proposed Changes**: 로그인하지 않았으면 401입니다. `server.ts`의 클라이언트로 `folders`, `memos`(`body_norm` 제외), `classification_events`를 `id` 순서의 keyset 방식으로 1,000건씩 모두 읽고, 세 테이블의 건수는 `count: 'exact', head: true`로 DB에서 셉니다. 응답은 `ReadableStream`으로 `{format_version: 1, exported_at, folders, memos, classification_events, counts}`(`counts`는 마지막)를 1,000건 단위로 이어 쓰는 스트리밍 응답입니다(4.5MB 응답 한도가 적용되지 않음). `Content-Disposition: attachment; filename="scattered-notepad-YYYYMMDD.json"`(날짜는 KST 기준), `Cache-Control: private, no-store`를 붙입니다.

##### 18. `src/app/api/keepalive/route.ts` (Create)

*   **Type / Scope**: cron 전용 라우트 핸들러(`GET`).
*   **Proposed Changes**: `Authorization: Bearer ${CRON_SECRET}` 헤더가 다르면 401입니다. 맞으면 `anon` 키로 만든 클라이언트(쿠키 없음)로 `rpc('keepalive')`를 부릅니다. 함수가 `system_status.last_ok_at`을 직접 기록하므로 라우트는 DB에 따로 쓰지 않습니다. 결과(성공 시각 또는 오류 메시지)를 JSON으로 돌려주고 `console.log`로 Vercel 로그에도 남깁니다.

##### 19. `vercel.json` (Create)

*   **Type / Scope**: Vercel 설정.
*   **Proposed Changes**: `{"crons": [{"path": "/api/keepalive", "schedule": "30 15 * * *"}]}`(UTC 15:30이므로 한국 시간 00:30이지만, Hobby 플랜은 지정한 시(UTC 15시) 안의 아무 때나 실행되므로 한국 시간 00:00~00:59 사이입니다. 시험 페이지 cron과 구분, Vercel 공식 문서 2026-12-06 확인). Vercel은 `CRON_SECRET` 환경 변수가 있으면 cron 호출에 `Authorization: Bearer` 헤더를 붙입니다.

##### 20. `public/manifest.webmanifest`, `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`, `public/offline.html` (Create)

*   **Type / Scope**: PWA 자원.
*   **Proposed Changes**: 게이트 앱에 이미 있는 매니페스트와 아이콘 세 개를 그대로 씁니다(시험 페이지 폴더는 git에 없고 B8에서 지우므로 원본으로 쓰지 않음). 이름 "흩어진 메모장", `theme_color` `#ecbe32`, `background_color` `#fafaf7`, `start_url` `/`, `display` `standalone`이고, 루트 레이아웃의 `theme-color`도 같은 값을 씁니다. 색은 게이트 앱을 만들 때 둔 **임시 값**이며 작성자가 정한 디자인이 아닙니다. 색과 화면 모양은 E2 전에 작성자가 정하고, 이 값은 그때 바꿉니다. `offline.html`은 "오프라인입니다. 전송 대기 중인 메모는 이 기기에 남아 있습니다"만 보여 주는 정적 페이지입니다.

##### 21. `public/sw.js`, `src/components/sw-register.tsx` (Create)

*   **Type / Scope**: 서비스 워커.
*   **Proposed Changes**: 캐시 대상은 `/_next/static/`(파일 이름에 해시가 있어 바뀌지 않음), 아이콘, `offline.html`뿐입니다. 페이지 이동은 항상 네트워크를 먼저 시도하고 실패하면 `offline.html`을 보여 줍니다. `/api/*`, Supabase 주소, 로그인한 사용자의 HTML은 캐시하지 않습니다. 그래서 새 배포가 홈 화면 앱에 바로 보이고 사용자 데이터가 캐시에 남지 않도록 설계했습니다(서비스 워커 시험 ⑭로 확인, 그 전에는 미검증). `sw-register`는 운영 빌드에서만 등록합니다.

##### 22. `.env.example`, `.gitignore`, `README.md` (Create)

*   **Type / Scope**: 환경 변수 목록과 사용법.
*   **Proposed Changes**: `.env.example`에는 이름만 적습니다(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `CRON_SECRET`, `E2E_USER_EMAIL`, `E2E_USER_PASSWORD`). 실제 값은 `.env.local`과 `.env.test.local`에만 두고 둘 다 `.gitignore`에 넣습니다. `README.md`에는 실행·시험·배포 명령, `pg_dump`가 풀러 주소로 접속한다는 점(직접 주소는 IPv6 전용, Docker 없이는 `supabase db dump` 불가), `.env`의 `PGPASSWORD` 위치를 적습니다.

#### 앱 밖 스크립트와 시험 (`C:\mygit\pjy-dir\scattered-notepad\`)

##### 23. `scripts/export-to-markdown.ts` (Create)

*   **Type / Scope**: 내보낸 JSON을 Markdown 폴더로 바꾸는 변환 스크립트(앱 밖, DB에 접속하지 않음).
*   **Proposed Changes**: `npm run export:md -- <내보낸 JSON> <출력 폴더>`. 메모 하나를 Markdown 파일 하나로 만들고, `회사|개인/<분류철 이름>/` 폴더에 둡니다(미분류는 `미분류/`, 보관한 메모는 `보관/` 아래). 파일 앞부분(front matter)에 `id`, `created_at`, `written_at`, `written_at_source`, `completed_at`, `archived_at`을 적고 본문을 그대로 씁니다. 파일 이름은 작성일과 본문 첫 줄로 만들되 파일 시스템에서 쓸 수 없는 문자를 바꾸고, 겹치면 `id` 앞부분을 붙입니다. 끝나면 JSON의 `counts`와 각 배열 길이, 메모 배열 길이와 생성한 파일 수, JSON 본문과 생성한 파일 본문의 해시를 대조해 출력하고, 하나라도 다르면 0이 아닌 종료 코드로 끝납니다. `format_version`이 1이 아니면 거부합니다. 본문은 front matter를 닫는 `---` 줄 바로 다음부터 파일 끝까지이며, 줄바꿈을 바꾸거나 덧붙이지 않고 UTF-8로 씁니다. 본문 해시는 메모마다 본문의 MD5(16진수 소문자)를 구해 `id` 오름차순으로 이어 붙인 문자열의 MD5 한 값입니다. 생성한 파일에서 구한 이 값과 메모 파일 수를 마지막에 출력합니다.

##### 24. `vitest.config.ts`, `tests/unit/pending-queue.test.ts`, `tests/unit/format.test.ts` (Create)

*   **Type / Scope**: 단위 시험.
*   **Proposed Changes**: `fake-indexeddb`로 `pending-queue`를 시험합니다: 저장 실패 시 항목이 남는지, 성공하면 지워지는지, `flush`가 도는 중에 `enqueue`한 항목이 사라지지 않는지, `list()`가 `createdAt` 순인지. `format`은 KST 날짜 표시를 시험합니다.

##### 25. `playwright.config.ts`, `tests/e2e/*.spec.ts`, `tests/e2e/helpers/*.ts` (Create)

*   **Type / Scope**: 브라우저 e2e 시험. 운영 Supabase 프로젝트와 시험용 계정을 씁니다(Verification Plan의 데이터 보호 규칙을 따릅니다).
*   **Proposed Changes**: 파일은 `rls.spec.ts`(항상 가장 먼저 실행), `auth.spec.ts`, `capture.spec.ts`, `search.spec.ts`, `done.spec.ts`, `export.spec.ts`와 `helpers/login.ts`, `helpers/cleanup.ts`입니다. `playwright.config.ts`는 `npm run build && npm run start`로 띄운 로컬 서버(`http://localhost:3000`)를 대상으로 하고, 크로미움 한 종류와 모바일 화면 크기 한 종류로 돌립니다.

### Verification Plan

*   **Compilation/Build**: `cd scattered-notepad && npm run build`가 오류 없이 끝납니다.
*   **Unit Tests**: `npm test`. 파일 24의 케이스가 모두 통과합니다.
*   **Static Analysis & Linting**: `npm run lint`와 `npm run typecheck`에 오류가 없습니다.
*   **Test Coverage Requirement**: 수치 목표는 두지 않습니다. 다음 항목은 반드시 시험합니다: ① 로그인 없이 `anon` 클라이언트가 세 테이블을 읽고 쓰면 `permission denied`, ② 시험 계정이 `memos`를 필터 없이 조회하면 모든 행의 `user_id`가 시험 계정, ③ 시험 계정이 다른 `user_id`로 쓰기를 시도하면 거부, ④ 검색에서 "리포트클립"가 "리포트클립로"·"리포트 클립"·NFD로 입력된 메모를 모두 찾고 두 글자 검색이 동작, ⑤ 저장 실패(네트워크 차단) 뒤 "전송 대기 N건"이 보이고 네트워크 복구 후 한 번만 저장, ⑤-2 이미 저장된 메모를 다른 분류철로 옮긴 뒤 같은 `id`로 재전송이 와도 분류철이 그대로임, ⑥ 체크하면 주간 완료 목록(월요일 시작, KST)에 나오고 취소하면 사라짐, ⑥-2 2026년 3월 월간 목록에 `2026-03-31 23:59:59+09` 완료 메모가 들어가고 `2026-04-01 00:00:00+09` 완료 메모는 빠짐, ⑦ `/api/export`가 로그인 없이는 `/login`으로 리다이렉트하지 않고 401이며 로그인하면 JSON이 내려옴, ⑧ 서버 액션 `deleteMemoPermanently`가 보관하지 않은 메모에 대해 거부, ⑨ `moveMemo`로 분류철을 바꾸면 `classification_events`에 한 줄이 생기고, 같은 분류철로 다시 저장하면 생기지 않음, ⑩ `anon` 키로 `keepalive()`를 부르면 `system_status.last_ok_at`이 바뀌고, `anon` 키로 `system_status`에 직접 쓰면 거부, ⑪ 메모가 든 분류철의 영구 삭제와 할일 분류철의 보관이 거부됨, ⑫ 내보낸 JSON의 `counts`가 각 배열 길이와 같음.
*   **E2E/Integration**: `npm run test:e2e`. 운영 데이터를 지키기 위해 다음 규칙을 지킵니다.
    *   시험용 계정은 별도 이메일로 대시보드에서 직접 만들고(가입 차단 유지), 운영 계정의 이메일·비밀번호는 `.env.test.local`에 넣지 않습니다.
    *   e2e는 시험 계정으로 로그인한 `anon` 키 클라이언트만 씁니다. RLS를 우회하는 키는 이 프로젝트의 어느 환경에도 두지 않습니다.
    *   시험이 만드는 메모와 분류철의 이름·본문은 모두 `[e2e]`로 시작하고, 정리 코드는 시험 계정으로 로그인한 상태에서 `[e2e]`로 시작하는 행만 지웁니다. RLS 때문에 운영 계정의 행은 정리 코드가 접근할 수 없습니다.
    *   `rls.spec.ts`가 실패하면 나머지 e2e를 실행하지 않고 중단합니다. RLS가 깨진 상태에서는 위 보호가 성립하지 않기 때문입니다.
*   **실기기 확인(자동화하지 않음)**: 쿠키 세션 시험 앱을 Android의 홈 화면에 설치하고(iPhone은 사용자 테스트 때 같은 절차로 확인), Technical Plan의 절차대로 1일·3일·7일 뒤에 로그인 화면 없이 입력창이 열리는지와 콜드 스타트 시간을 기록합니다.
*   **접속 유지 cron 확인**: 배포 다음 날, Supabase 대시보드의 API Gateway 로그에서 `keepalive`를 검색해 15:00~15:59 UTC(한국 시간 00:00~00:59, Hobby는 지정한 시 안의 아무 때나 실행)의 `POST /rest/v1/rpc/keepalive` 200을 한 번 확인합니다. 시험 페이지의 cron은 03:00 UTC대라서 시각으로 구분됩니다. Supabase 로그는 24시간, Vercel Hobby 런타임 로그는 약 1시간만 남으므로 그 안에 확인합니다.
*   **내보내기 완료 시험**: 운영 계정에서 `/api/export`로 받은 JSON에 `npm run export:md -- <내보낸 파일> <출력 폴더>`를 실행해 `counts`, 배열 길이, 파일 수, 본문 해시가 모두 일치하는지 확인합니다. 이어서 Supabase SQL Editor에서 `select count(*), md5(coalesce(string_agg(md5(body), '' order by id), '')) from public.memos where user_id = '<운영 계정 id>';`를 실행해 스크립트가 출력한 파일 수, 본문 해시와 같은지 확인합니다. 내려받기부터 이 확인까지는 메모를 쓰거나 지우지 않습니다. 그리고 내보내기에 걸린 시간을 기록하며(Risks R7), 출력 폴더를 Obsidian 같은 노트 도구로 열어 분류철 폴더와 본문이 보이는지 눈으로 확인합니다. DB에 쓰지 않으므로 운영 데이터를 건드리지 않습니다.

--------------------------------

<!-- Provenance: Indicates initial structural drafting via EGM. -->

*Drafted with EGM*
