# 널브러진 메모장 (Scattered Notepad)

PC 브라우저와 휴대폰 홈 화면(PWA)에서 같은 메모를 쓰고, 읽고, 검색하는 1인용 웹 메모장입니다. React와 Next.js를 공부하면서 실제로 쓸 도구를 직접 만드는 개인 프로젝트이며, Claude를 활용해 설계 리뷰와 구현을 진행하고 있습니다.

배포: https://scattered-notepad.vercel.app (현재 로그인 세션 시험용 게이트 앱)

## 왜 만들었나

메모가 회사 PC(Notepad++), 카카오톡 "나에게 보내기", 휴대폰(삼성 Notes) 세 곳에 흩어져 있어 한꺼번에 검색할 수 없었습니다. 또 할 일을 끝내면 지워 버려서 주간보고를 쓸 때 기억에 의존했습니다. 그래서 정리를 강요하지 않고 **한 곳에 저장, 한국어 부분 일치 검색, 완료 기록**을 먼저 만드는 것을 목표로 했습니다.

## 기술 스택

- Next.js (App Router), React, TypeScript
- Supabase (Postgres, RLS, `@supabase/ssr` 서버 쿠키 세션)
- Vercel (Hobby 플랜, cron)
- 무료 플랜만 사용하며 LLM·유료 API는 쓰지 않습니다

## 주요 설계 결정

- **1탭 저장**: 저장을 누르면 브라우저의 전송 대기 목록(IndexedDB)에 넣고 입력창을 바로 비웁니다. 서버 저장이 확인될 때까지 남겨 두고 실패하면 다시 보냅니다. 서버로 보내는 곳은 `flush()` 하나입니다.
- **한국어 부분 일치 검색**: 소문자, NFC 정규화, 공백 제거를 거친 검색용 컬럼에 `ILIKE`를 씁니다. 합성 메모 10만 건에서 약 0.4초로 측정했습니다(합격선 1초).
- **데이터 보호**: 모든 테이블에 RLS, 가입 차단, 이메일+비밀번호 로그인. 삭제 대신 보관합니다. 메모 본문은 평문으로만 표시합니다(XSS 대책).
- **분류 이력**: `memos`의 `after update of folder_id` 트리거가 같은 트랜잭션 안에서 기록합니다.
- **접속 유지**: Supabase Free의 7일 비활동 정지를 막기 위해 Vercel cron이 `anon` 키로 `keepalive()`(`security definer`)를 하루 1회 호출합니다. `service_role` 키는 쓰지 않습니다.
- **백업과 탈출 경로**: DB 백업은 `pg_dump`, 다른 도구로 옮기는 경로는 JSON 전체 내보내기입니다.

## 진행 상황

- [x] 설계 문서 작성과 단계별 리뷰 (Stage 9까지, 2026-12-05 승인)
- [x] 사전 시험: 한국어 검색, RLS·가입 차단, Android 홈 화면 세션 유지, `pg_dump` 복원, cron 실행
- [x] 게이트 앱 Vercel 배포, DB 마이그레이션(E1) 원격 적용
- [ ] 쿠키 세션 게이트 시험(E0) 완료
- [ ] 화면 구현(E2)

## 문서

- 설계 문서: [`docs/designs/scattered-notepad.md`](docs/designs/scattered-notepad.md)
- 할 일과 운영 규칙: [`tasklist.md`](tasklist.md)
- 인계 문서: [`HANDOFF.md`](HANDOFF.md)
- 리뷰 보고서: `zoom_out_report.md`, `critic_report.md` 등 (`docs/` 폴더로 옮기는 것을 권장)
