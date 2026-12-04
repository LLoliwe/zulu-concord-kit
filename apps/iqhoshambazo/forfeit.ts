/** Celebration skip (group spec), pure calendar math. No DOM, no engine changes.
 *  Grace B: the first missed day is free, no weekly cap; two consecutive
 *  missed days pause the celebration tally and offer one optional confetti
 *  skip on return; further misses add nothing (the caller keeps a single
 *  pending flag); returning resumes the tally. Day keys are local calendar
 *  days, so clock or timezone shifts can only withhold a skip, never add one. */
export function dayNum(k: string): number {
  const p = k.split("-").map(Number);
  return Math.floor(Date.UTC(p[0], p[1] - 1, p[2]) / 86400000);
}
export function missedDays(lastKey: string, todayKey: string): number {
  const d = dayNum(todayKey) - dayNum(lastKey);
  return d > 0 ? d - 1 : 0;
}
export function forfeitFires(lastKey: string, todayKey: string): boolean {
  return missedDays(lastKey, todayKey) >= 2;
}
