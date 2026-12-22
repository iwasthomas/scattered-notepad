# 널브러진 메모장 (Scattered Notepad)

> PC 브라우저와 휴대폰 홈 화면(PWA)에서 같은 메모를 쓰고, 읽고, 검색하는 **1인용 웹 메모장**

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3FCF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Hobby-000?logo=vercel)

> **개발 종료 (2026-12-22)**: 더 개발하지 않습니다. 코드와 설계 문서는 기록으로 남깁니다. 아래 내용은 종료 전 기준입니다.

## 종료하면서 배운 점

*   **실제 경쟁 상대는 카카오톡 "나에게 보내기"였습니다.** 이미지와 파일을 기기 사이에 옮기는 용도가 컸는데, 이 앱은 파일·사진 저장을 처음부터 범위에서 뺐습니다.
*   **앱을 따로 여는 것이 가장 큰 장벽이었습니다.** 저장 속도와 화면을 다듬어도 이 문제는 줄지 않았습니다.
*   **핵심 기능보다 화면을 먼저 다듬었습니다.** 옛 메모 가져오기는 만들지 않았고, 완료 기록은 한 번도 쓰지 않았습니다.
*   **다음에는** 만들기 전에 기존 도구를 일주일 써 보고, 부족한 점만 만듭니다.

React와 Next.js를 공부하면서 실제로 쓸 도구를 직접 만드는 개인 프로젝트입니다. 설계 리뷰와 구현에 Claude를 활용하고 있습니다.

---

## 왜 만들었나

| 문제 | 목표 |
|---|---|
| 메모가 세 곳에 흩어져 있음: 회사 PC(Notepad++), 카카오톡 "나에게 보내기", 휴대폰(삼성 Notes) | **한 곳에 저장** |
| 세 곳을 한꺼번에 검색할 수 없음 | **한국어 부분 일치 검색** |
| 끝낸 할 일을 지워서, 주간보고를 쓸 때 기억에 의존함 | **완료 기록** |

정리를 강요하지 않고, 위 세 가지부터 만듭니다.

## 구조

```mermaid
flowchart LR
  subgraph Client["브라우저 · PWA"]
    UI[입력창] -->|저장 1탭| Q[(IndexedDB<br/>전송 대기 목록)]
    Q -->|"flush()"| SA
  end
  subgraph Vercel
    SA[Next.js 서버 액션<br/>쿠키 세션]
    CRON[cron · 하루 1회]
  end
  subgraph Supabase
    DB[(Postgres<br/>RLS)]
  end
  SA --> DB
  CRON -->|"anon 키로 keepalive()"| DB
```

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 프론트엔드 | Next.js (App Router), React, TypeScript, Tailwind CSS |
| 백엔드·DB | Supabase (Postgres, RLS, `@supabase/ssr` 서버 쿠키 세션) |
| 배포 | Vercel (Hobby 플랜, cron) |
| 시험 | Vitest(단위), Playwright(e2e) |
| 비용 | 무료 플랜만 사용, LLM·유료 API 없음 |

## 주요 설계 결정

| 주제 | 결정 |
|---|---|
| **1탭 저장** | 저장하면 브라우저의 전송 대기 목록(IndexedDB)에 넣고 입력창을 바로 비웁니다. 서버 저장이 확인될 때까지 남겨 두고, 실패하면 다시 보냅니다. 서버로 보내는 곳은 `flush()` 하나입니다. |
| **한국어 검색** | 소문자·NFC 정규화·공백 제거를 거친 검색용 컬럼에 `ILIKE`를 씁니다. 합성 메모 10만 건에서 약 0.4초가 걸렸습니다(합격선 1초). |
| **데이터 보호** | 모든 테이블에 RLS를 걸고, 가입을 막고, 이메일과 비밀번호로 로그인합니다. 삭제 대신 보관합니다. 본문은 평문으로만 표시합니다(XSS 대책). |
| **분류 이력** | `memos`의 `after update of folder_id` 트리거가 같은 트랜잭션 안에서 기록합니다. |
| **접속 유지** | Supabase Free는 7일 동안 쓰지 않으면 정지되므로, Vercel cron이 `anon` 키로 `keepalive()`(`security definer`)를 하루 1회 부릅니다. `service_role` 키는 쓰지 않습니다. |
| **백업·탈출 경로** | DB 백업은 `pg_dump`, 다른 도구로 옮길 때는 JSON 전체 내보내기를 씁니다. |

## 진행 결과

| 단계 | 내용 | 상태 |
|---|---|---|
| 설계 | 설계 문서 작성과 단계별 리뷰(Stage 9까지) | ✅ 2026-12-05 승인 |
| 사전 시험 | 한국어 검색, RLS·가입 차단, Android 홈 화면 세션 유지, `pg_dump` 복원, cron 실행 | ✅ |
| E1 | DB 마이그레이션 원격 적용 | ✅ |
| E0 | 쿠키 세션 게이트 시험(Android 1·3·7일째 로그인 유지) | ✅ 2026-12-13 통과 |
| E2 | 화면 구현: 입력, 분류철, 검색, 완료, 보관함, 설정 | ✅ |
| E3 | JSON 내보내기, Markdown 변환, 접속 유지 cron | ✅ |
| E4 | 단위(Vitest)·e2e(Playwright) 시험 | ✅ 2026-12-13 통과 |
| 만들지 않음 | 서비스 워커, 옛 메모 가져오기, iPhone 확인 | ⏹️ 종료 |

## 저장소 구성

```
.
├── scattered-notepad/      # Next.js 앱
│   ├── src/                # 화면, 서버 액션, Supabase 클라이언트
│   ├── tests/e2e/          # Playwright 시험 (rls.spec.ts가 먼저 실행)
│   └── design-system/      # 색·글꼴·간격 기준(MASTER.md)과 화면별 규칙
├── supabase/migrations/    # DB 스키마, RLS, 검색·완료 함수
└── docs/designs/           # 설계 문서
```

## 실행

> 앱을 쓰려면 직접 만든 Supabase 프로젝트가 필요합니다. `supabase/migrations/`를 적용하고 아래 환경 변수를 채우세요. 운영하던 사이트와 DB는 2026-12-22에 정지했습니다.

```bash
cd scattered-notepad
npm install
npm run dev          # 개발 서버 (http://localhost:3000)
npm run lint
npm run typecheck
npm test             # 단위 시험 (Vitest)
npm run test:e2e     # e2e 시험 (Playwright, .env.test.local의 시험 계정 필요)
npm run gen:types    # Supabase 스키마에서 타입 생성
```

환경 변수 이름은 [`scattered-notepad/.env.example`](scattered-notepad/.env.example)에 있습니다. 값은 `.env.local`, `.env.test.local`에만 두며 git에 올리지 않습니다.

## 문서

| 문서 | 내용 |
|---|---|
| [`docs/designs/scattered-notepad.md`](docs/designs/scattered-notepad.md) | 설계 문서 |
| [`tasklist.md`](tasklist.md) | 할 일과 운영 규칙 |
| [`HANDOFF.md`](HANDOFF.md) | 인계 문서 |
| `zoom_out_report.md`, `critic_report.md` 등 | 설계 리뷰 보고서 |
