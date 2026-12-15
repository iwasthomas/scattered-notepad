---
name: deploy-and-measure
description: 운영 배포 뒤 체감 속도를 숫자로 보고한다. 사용자가 /deploy-and-measure 로 직접 부를 때만 쓴다.
disable-model-invocation: true
---

`scattered-notepad/` 폴더에서 아래 순서로 진행합니다.

1. `git status`로 커밋하지 않은 변경이 있으면 사용자에게 알리고 계속할지 묻습니다.
2. 배포: `npx vercel deploy --prod --yes`. 배포 주소와 성공 여부를 적습니다.
3. 측정: `npm run measure:prod`. 기준(저장 표시 300ms, 저장 확정 1500ms, 탭 200ms, 탭 목록 1000ms)을 넘으면 실패로 보고합니다.
4. 보고: 항목별 숫자(중간값)와 기준 대비 통과 여부를 한국어 표로 씁니다. 실패하면 원인을 추측만 하지 말고 확인한 것과 아닌 것을 나눠 적습니다.
5. 사용자가 원하면 `tasklist.md`에 날짜와 숫자를 기록합니다.
