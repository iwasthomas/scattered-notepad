# 인계 문서 (Handoff)

*   **작성일**: 2026-11-29 (2026-12-06 갱신)
*   **기준 커밋**: `main` (`ea79037` 이후). 작업 브랜치는 모두 `main`에 합치고 지웠습니다.
*   **목적**: 다른 기기(개인 PC, 노트북, 모바일)나 새 Claude 세션에서 이 작업을 바로 이어갈 수 있게 합니다.

## 1. 한 줄 요약

egm 리뷰(Stage 9까지)와 설계 승인(D6)을 마쳤고(2026-12-05), 슬라이스 0 구현 중입니다. 지금은 **E0 쿠키 세션 게이트 시험 중**(1일째 확인, 12-08·12-12 남음)이고 **E1 DB 마이그레이션은 원격에 적용을 마쳤습니다**(2026-12-06). 화면(E2)은 E0 통과 뒤에 만듭니다. E2 전 결정(J3~J8, UI 배치)은 설계 문서 "E2 전 확정 사항"에 있습니다.

## 2. 바로 다음에 할 일 (2026-12-05 갱신)

egm 리뷰(Stage 9까지)를 마치고 설계를 승인했습니다(D6). 위 1절의 설명은 그 이전 상태입니다.

1.  (완료, 2026-12-05) 게이트 앱을 https://scattered-notepad.vercel.app 에 배포했습니다. 배포는 `scattered-notepad/`에서 `npx vercel deploy --prod`입니다.
2.  (2026-12-05 Android 설치·로그인 완료, 주소창 없이 열림) 12-06·12-08·12-12에만 앱을 열어 로그인 유지와 콜드 스타트 시간을 기록합니다.
3.  (완료, 2026-12-06) E1 DB 마이그레이션 3개를 원격에 적용했습니다. 다음은 12-08·12-12 로그인 유지 기록이고, 통과하면 E2(화면)입니다.

## 3. 사용자가 직접 할 일

*   [x] **A4 Android 세션 유지**: 설치 9일 뒤(2026-12-02) 로그인 유지를 확인했습니다.
*   [ ] **iPhone 확인**: 기기가 없어 사용자 테스트 때 확인합니다(2026-12-02 결정). 슬라이스 0 완료 조건은 아닙니다.
*   [ ] **B8 정리**(A4는 끝남. 새 앱 cron을 한 번 확인할 때까지 시험 페이지를 두는 것을 권장): 아래를 삭제하기 전에 다시 확인합니다.
    *   시험 테이블 `public.spike_memos`
    *   시험 페이지
    *   `backup/`
    *   DB 비밀번호 재설정
    *   `keepalive()`는 지우지 않고, `anon` 권한도 회수하지 않습니다.

## 4. 이번 리뷰에서 정한 주요 결정 (2026-11-29)

| 주제 | 결정 | 근거 위치 |
|---|---|---|
| 접속 유지 기록 | `service_role` 키를 쓰지 않습니다. `keepalive()`(`security definer`)가 `system_status.last_ok_at`을 직접 기록하고, cron은 `anon` 키로 부릅니다. | 설계 "접속 유지", Alternative L1~L3 |
| 저장 | 생성 전용(`on conflict (id) do nothing`)입니다. 서버로 보내는 곳은 `flush()` 하나뿐이고, 전송 대기 목록은 항목마다 IndexedDB 키를 둡니다. 저장한 뒤 선택창을 띄우지 않습니다. | 설계 "저장 흐름", 파일 10·11·14 |
| 분류 이력 | `memos`의 `after update of folder_id` 트리거가 같은 트랜잭션 안에서 기록합니다. | 설계 데이터 모델, 파일 1 |
| 분류철 | 보관해도 안의 메모는 그대로 둡니다. 할일 분류철은 보관할 수 없고, 영구 삭제는 빈 분류철만 됩니다. | 설계 "분류철 보관과 삭제" |
| 내보내기 | JSON 내보내기는 다른 도구로 옮기는 탈출 경로로, JSON → Markdown 변환 스크립트로 시험합니다. 백업과 복원은 `pg_dump`가 맡습니다. | 설계 "내보내기", Risks R1·R7 |
| 세션 게이트 | Android 최대 7일. iPhone은 사용자 테스트 때 확인하고 슬라이스 0 조건에서 제외(2026-12-02 변경). | 설계 "슬라이스 0의 첫 단계" |
| 운영 규칙 | `pg_dump`를 주 1회 받고, 성공 기준은 매주 금요일에 기록합니다. | `tasklist.md` 운영 규칙 |

## 5. 파일 지도

| 파일 | 내용 |
|---|---|
| `docs/designs/scattered-notepad.md` | 설계 문서(리뷰 대상) |
| `concepts_brief.md` | 입력 브리프와 결정 이력 |
| `tasklist.md` | 할 일 전체. A·B 사전 시험, D 리뷰, E 구현, 운영 규칙, 설계를 다시 고칠 계기 |
| `zoom_out_report.md`, `zoom_out_resolution_proposal.md` | Stage 5 보고서와 재검토, 처리 제안 |
| `comprehension_report.md` | Stage 6 보고서 |
| `critic_report.md`, `goldfish_review_report.md` | Stage 7 보고서와 처리(resolved) |
| `intermediate_zoom_out_report.md`, `intermediate_zoom_out_resolution_proposal.md` | Stage 8 보고서와 처리 제안(2026-12-03 반영, M2 제외) |
| `supabase/` | CLI 연결됨(원격 프로젝트 `scattered-notepad`, Seoul) |

git에 없는 파일(PC에만 있음):
*   `.env`: `PGPASSWORD`
*   `backup/`: `pg_dump` 덤프
*   `scattered-notepad-spike/`: 시험 페이지 소스

## 6. 알아 둘 점

*   **로그 보관 기간**: Vercel Hobby의 런타임 로그는 약 1시간만 남습니다. 대시보드에서도 3일 범위로 늘릴 수 없습니다. Supabase 무료 플랜의 로그는 24시간 남습니다. cron 실행 여부는 Supabase 대시보드 → Logs → API Gateway에서 `keepalive`로 검색해 확인합니다.
*   **Vercel CLI 로그**: `npx vercel logs --deployment <url>`은 프로젝트 폴더에서 실행해야 합니다. 긴 기간(`--since 3d`)은 비어 나올 수 있습니다.
*   **Vercel 응답 한도**: 함수 응답 본문은 4.5MB까지입니다. 스트리밍 응답에는 이 한도가 적용되지 않습니다(vercel.com/docs/functions/limitations).
*   **Windows PowerShell 5.1**:
    *   여러 줄 커밋 메시지는 `git commit -m @'...'@`로 넘깁니다. `-F -`에 here-string을 넘기면 실패합니다.
    *   `&&`는 쓸 수 없습니다.
*   **공개 저장소**: 커밋 전에 `.env*`, `backup/`, 키 문자열이 들어가지 않았는지 확인합니다.
*   **여러 기기 작업**: `main`이 기준입니다. 작업을 시작할 때 `git pull`하고, 끝낼 때 커밋하고 푸시합니다.
