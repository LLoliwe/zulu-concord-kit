// On-device review scheduler, FSRS-style but our own simple version (no code copied). No network, no key.
// Card: { s: stability in days, d: difficulty 1..10, due: ms, last: ms, n: reviews }.
// Recall chance follows the FSRS-style curve R = 0.9^(elapsed/stability): 90% when elapsed equals stability.
// The weights below are hand-set starting values, not trained on data. Written without type annotations
// because the app build concatenates this file into the browser script.
export const SRS_DAY = 86400000;
export function srsNewCard(now) {
  return { s: 1, d: 5, due: now, last: 0, n: 0 };
}
export function srsRecall(c, now) {
  if (!c || !c.last) return 0;
  return Math.pow(0.9, Math.max(0, now - c.last) / SRS_DAY / c.s);
}
export function srsReview(c0, right, now) {
  const c = c0 ? { s: c0.s, d: c0.d, due: c0.due, last: c0.last, n: c0.n } : srsNewCard(now);
  const r = c.last ? srsRecall(c, now) : 1;
  if (right) {
    // harder words grow slower; a word reviewed late (low recall) grows more
    const grow = 1 + 1.7 * ((11 - c.d) / 10) * Math.pow(c.s, -0.15) * (1 + (0.9 - Math.min(0.9, r)) * 2);
    c.s = Math.min(180, c.s * grow);
    c.d = Math.max(1, c.d - 0.3);
    c.due = now + c.s * SRS_DAY;
  } else {
    c.s = Math.max(0.5, c.s * 0.4);
    c.d = Math.min(10, c.d + 0.8);
    c.due = now; // missed words stay due now, as before
  }
  c.last = now;
  c.n += 1;
  return c;
}
export function srsDue(c, now) {
  return !c || c.due <= now;
}
export function srsNext(c, now) {
  const d = Math.round((c.due - now) / SRS_DAY);
  return c.due <= now ? "back soon" : d <= 1 ? "back tomorrow" : "back in " + d + " days";
}
// Smart-review settings: pure so tests can pin the defaults. sched defaults ON (on-device), sig defaults OFF (opt-in).
export function aiFlag(h, k) {
  const a = (h && h.ai) || {};
  return k === "sched" ? a.sched !== false : a.sig === true;
}
export function aiSwitchHtml(id, on, label, sub) {
  return '<button type="button" role="switch" class="aisw" data-ai="' + id + '" aria-checked="' + (on ? "true" : "false") + '"><span><b>' + label + "</b><small>" + sub + '</small></span><i aria-hidden="true"></i></button>';
}
