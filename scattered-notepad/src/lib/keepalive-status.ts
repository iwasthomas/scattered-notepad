// 접속 유지 상태 판정: 기록이 없거나 48시간을 넘기면 경고입니다.
const HOUR = 3_600_000;

export function keepaliveStatus(lastOkAt: string | null, now: Date = new Date()) {
  if (!lastOkAt) return { warn: true, message: "아직 기록이 없어요" };
  const elapsed = now.getTime() - new Date(lastOkAt).getTime();
  if (elapsed <= 48 * HOUR) return { warn: false, message: "정상" };
  return { warn: true, message: `${Math.floor(elapsed / HOUR)}시간 동안 기록이 없어요` };
}
