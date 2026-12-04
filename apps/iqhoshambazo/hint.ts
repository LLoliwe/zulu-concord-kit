/**
 * AI feature 1, the safe core. Pure code, no network, no key, no model call.
 * A model (on-device or pre-generated, not wired tonight) may only PROPOSE a hint id.
 * Code accepts it only if the id exists in the current scene revision and the engine
 * result for this attempt supports it. The model never writes isiZulu or grades.
 * Scene content (the isiZulu lines) is authored and reviewed elsewhere: Draft, not reviewed.
 */
export type Hint = { id: string; needs: string; text: string };
export type ScenePack = { sceneId: string; revision: number; hints: Hint[] };
/** needs: the engine verdict tag this hint is allowed to answer, e.g. "concord-mismatch", "missing-prefix". */
export type EngineResult = { attemptId: string; sceneId: string; revision: number; verdict: "match" | "variant-outside-pack" | "miss"; tag?: string };
export type HintOutcome = { kind: "hint"; hint: Hint } | { kind: "none"; label: string };
export const NO_HINT = "No suggestion for this attempt.";
export const NOT_COVERED = "Not covered in this lesson.";

export function validateHint(proposedId: unknown, pack: ScenePack, r: EngineResult) {
  if (r.verdict === "match") return { kind: "none", label: "" };
  if (r.verdict === "variant-outside-pack") return { kind: "none", label: NOT_COVERED };
  if (typeof proposedId !== "string") return { kind: "none", label: NO_HINT };
  if (r.sceneId !== pack.sceneId || r.revision !== pack.revision) return { kind: "none", label: NO_HINT };
  const h = pack.hints.find((x) => x.id === proposedId);
  if (!h || !r.tag || h.needs !== r.tag) return { kind: "none", label: NO_HINT };
  return { kind: "hint", hint: h };
}

/** One result per attempt: a repeated Check with the same attemptId returns the first result. */
export function makeAttemptGate() {
  const seen = new Map();
  return function gate(attemptId, run) {
    if (seen.has(attemptId)) return seen.get(attemptId);
    const v = run(); seen.set(attemptId, v); return v;
  };
}

/** Resume: "Continue coffee meetup" only when a turn is unfinished and the saved revision still matches. No tracking, no prediction. */
export type SceneSave = { sceneId: string; revision: number; turn: number; done: boolean } | null | undefined;
export function resumeOffer(save: SceneSave, pack: ScenePack, totalTurns: number) {
  if (!save || save.done || save.sceneId !== pack.sceneId || save.revision !== pack.revision) return { show: false, turn: 0 };
  if (!Number.isInteger(save.turn) || save.turn < 0 || save.turn >= totalTurns) return { show: false, turn: 0 };
  return { show: true, turn: save.turn };
}

/** Confirm-before-check: no result until the learner confirms the (typed or transcribed) text. Typed and corrected speech are the same input once confirmed. */
export type Draft = { attemptId: string; text: string; confirmed: boolean };
export function canCheck(d: Draft | null | undefined) { return !!d && d.confirmed && d.text.trim().length > 0; }

/** The next record is written by one save call or not at all; if save throws, the previous record stands. Callers pass the whole record (coffee: sceneId, revision, turn, done). */
export type Progress = { xp: number; due: number };
export type Committed = { result: string; progress: Progress };
export function commitAttempt(prev: Committed, next: Committed, save: any) {
  try { save(next); return next; } catch { return prev; }
}

/** Immutable pack identity: revision plus content hash (FNV-1a, enough to detect edits, not security). */
export function packHash(pack: ScenePack) {
  const t = JSON.stringify(pack); let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

/** Pack-owned turn: accepted answers and known misses are authored and reviewed in the pack, never by a model. */
export type Turn = { id: string; prompt: string; accepted: string[]; knownMisses: { text: string; tag: string }[] };
export type CoffeePack = ScenePack & { status: "planned" | "draft"; turns: Turn[] };
const norm = (t) => t.trim().toLowerCase().replace(/\s+/g, " ");
/** Local checker. match / known miss (with tag) / not covered. The model has no part in this verdict. */
export function judgeTurn(turn: Turn, text: string, pack: ScenePack, attemptId: string) {
  const n = norm(text), base = { attemptId, sceneId: pack.sceneId, revision: pack.revision };
  if (turn.accepted.some((a) => norm(a) === n)) return { ...base, verdict: "match" };
  const k = turn.knownMisses.find((m) => norm(m.text) === n);
  return k ? { ...base, verdict: "miss", tag: k.tag } : { ...base, verdict: "variant-outside-pack" };
}
/** Default cue with no model: the pack's own hint for the verdict tag. A model may later replace this proposal; validateHint still gates it. */
export function defaultProposal(pack: ScenePack, r: EngineResult) { return pack.hints.find((h) => h.needs === r.tag)?.id ?? null; }

/** One coffee turn, pure. Returns the label to show and the next save record (null when nothing changes). The UI only paints this. */
export function stepCoffee(pack, save, text, attemptId, gate) {
  const turn = save && save.sceneId === pack.sceneId && save.revision === pack.revision ? save.turn : 0;
  const t = pack.turns[turn];
  if (!t) return { label: "", next: null };
  const r = gate(attemptId, () => judgeTurn(t, text, pack, attemptId));
  if (r.verdict === "match") return { label: "", next: { sceneId: pack.sceneId, revision: pack.revision, turn: turn + 1, done: turn + 1 >= pack.turns.length } };
  const o = validateHint(defaultProposal(pack, r), pack, r);
  return { label: o.kind === "hint" ? o.hint.text : o.label, next: null };
}
