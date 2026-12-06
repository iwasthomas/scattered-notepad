# scattered-notepad 작업 규칙

*   **화면(페이지)이나 UI 컴포넌트를 만들거나 고치기 전에** `design-system/MASTER.md`를 먼저 읽습니다. 만들려는 화면에 `design-system/pages/<화면>.md`가 있으면 그 파일도 읽고, 그 파일의 규칙이 MASTER보다 우선합니다.
*   색, 글꼴, 간격, 모서리 값은 MASTER의 값만 씁니다(`globals.css`의 `@theme` 변수로 두고 컴포넌트에서 값을 직접 쓰지 않음). 새 화면에서만 다른 규칙이 필요하면 MASTER를 고치지 말고 `design-system/pages/`에 그 화면 파일을 새로 만듭니다.
*   화면 틀(메뉴 위치, 화면 목록, 이동 경로)은 `../docs/designs/scattered-notepad.md`의 "E2 전 확정 사항"이 기준입니다. 디자인 시스템이 틀을 바꾸자고 하면 적용하지 말고 먼저 사용자에게 묻습니다.
*   설계 문서(`../docs/designs/scattered-notepad.md`)의 결정이 이 폴더의 파일과 다르면 사용자에게 알립니다.
