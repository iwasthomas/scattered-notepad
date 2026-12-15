---
name: screen-check
description: 화면을 만든 뒤 MASTER.md 7절 점검표로 확인하고 4개 너비로 캡처한다. 사용자가 /screen-check 로 직접 부를 때만 쓴다.
disable-model-invocation: true
---

1. `scattered-notepad/design-system/MASTER.md` 7절 "화면 완성 전 점검표"를 읽고 항목을 그대로 사용합니다. 해당 화면의 `design-system/pages/*.md`도 함께 읽습니다.
2. 개발 서버를 `preview_start`로 띄우고 점검할 화면을 엽니다(시험 계정 로그인은 `.env.test.local` 값을 쓰되 채팅에 값을 적지 않습니다).
3. 너비 375, 768, 1024, 1360px로 `resize_window` 한 뒤 각각 캡처합니다. 끝나면 `desktop` 프리셋으로 되돌립니다.
4. 점검표 항목마다 통과·실패·확인 못 함으로 표를 만들고, 캡처를 사용자에게 보여 줍니다.
5. 시안에서 확인하지 않은 것(올림·누름·키보드 초점, 옅은 구분선 3:1 대비, 실제 휴대폰 키보드)은 확인했는지 따로 적습니다.
