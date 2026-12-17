import type { Tables } from "./database.types";

export type Folder = Tables<"folders">;
export type Memo = Tables<"memos">;
export type ClassificationEvent = Tables<"classification_events">;

// 서버 액션과 데이터 함수의 결과. 던지지 않고 이 값으로 돌려줍니다.
export type Result = { ok: true } | { ok: false; error: string };
// 분류철 만들기 결과. 만든 분류철을 바로 고를 수 있게 id와 이름을 돌려줍니다.
export type CreatedFolder = { ok: true; folder: { id: string; name: string } } | { ok: false; error: string };

// /api/export가 내려주는 JSON. body_norm은 body에서 다시 계산되므로 넣지 않습니다.
export type ExportFile = {
  format_version: 1;
  exported_at: string;
  folders: Folder[];
  memos: Omit<Memo, "body_norm">[];
  classification_events: ClassificationEvent[];
  counts: { folders: number; memos: number; classification_events: number };
};
