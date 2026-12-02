/**
 * iQhoshambazo DOM wiring, Isigqoko redesign.
 * Grammar comes from core/ via logic.ts only; strands from shared beads.ts
 * (bundled ahead of this file, no import needed).
 */
import { checkAnswer, ruleSetStatus, allRounds, seededRounds, parseChallengeHash } from "./logic.ts";
import { classes } from "../../core/index.ts";

const question = document.getElementById("question");
const chipsEl = document.getElementById("chips");
const feedback = document.getElementById("feedback");
const finishEl = document.getElementById("finish");
const beltEl = document.getElementById("belt");
const beltCount = document.getElementById("belt-count");

const TOTAL_ROUNDS = 10;
const BW = 26;
const BH = 40; // tall triangles: the strand is the hero, not a trim

/** One triangle: points for a bead of width w, height h at x, up or down. */
function tri(x: number, w: number, h: number, flip: boolean): string {
  const y0 = flip ? 0 : h;
  const yTip = flip ? h : 0;
  return `${x},${y0} ${x + w / 2},${yTip} ${x + w},${y0}`;
}

function makeBelt(): { fill: string; flip: boolean }[] {
  return [];
}

const state = {
  round: null,
  roundNo: 1,
  streak: 0,
  best: 0,
  belt: makeBelt(),
  log: [],
  roundsSeen: 0,
  answered: false,
  hinted: false,
  startedAt: Date.now(),
};

/** The run's seed: from the "#c=<seed>" hash, or fresh random. */
let runSeed = 0;
/** The ten rounds of this run, fixed by the seed. */
let runRounds = [];

function hy(s: string): string {
  return s.replace(/-/g, '<i class="hy"></i>');
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function polysFor(strand, count, flip): string {
  const row = strandRow(strand, count, flip);
  let out = "";
  for (let i = 0; i < row.length; i++) {
    const b = row[i];
    out +=
      `<polygon class="bead" style="animation-delay:${(i * 40) % 480}ms" ` +
      `points="${tri(i * BW, BW, BH, b.flip)}" fill="${b.fill}" />`;
  }
  return out;
}

function strandSVG(strand, count, cls): string {
  return `<svg viewBox="0 0 ${count * BW} ${BH}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" class="${cls || ""}">${polysFor(strand, count, false)}</svg>`;
}

/** Distractor concords: forms from other classes, never the right one. */
function chipOptions(round): { form: string; cls: string }[] {
  const pool = classes.filter((c) => c.class !== round.class).map((c) => ({ form: c.subj1, cls: c.class }));
  const seen = new Set([round.expected]);
  const picks = [];
  while (picks.length < 3 && pool.length) {
    const i = Math.floor(Math.random() * pool.length);
    const cand = pool.splice(i, 1)[0];
    if (seen.has(cand.form)) continue;
    seen.add(cand.form);
    picks.push(cand);
  }
  const right = { form: round.expected, cls: round.class };
  const all = [right, ...picks];
  // simple deterministic-ish shuffle
  all.sort(() => Math.random() - 0.5);
  return all;
}

function showRound(round): void {
  state.round = round;
  state.answered = false;
  state.roundsSeen += 1;
  const st = strandFor(round.class);
  if (question) {
    question.innerHTML =
      `<span class="class-line">Class ${esc(round.class)} &middot; ${hy(esc(round.prefix))}</span> ` +
      `<span class="gloss">&ldquo;${esc(round.gloss)}&rdquo; — pick the subject concord that threads:</span>` +
      `<strong class="noun-display">${esc(round.noun)}</strong>` +
      `<div class="strandline" style="margin-top:0.75rem">${strandSVG(st, 14, "thread")}</div>`;
  }
  if (chipsEl) {
    chipsEl.innerHTML = "";
    for (const opt of chipOptions(round)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip drop";
      btn.setAttribute("aria-label", `concord ${opt.form}`);
      btn.dataset.form = opt.form;
      const bead = strandFor(opt.cls);
      btn.innerHTML =
        `<svg class="chip-bead" viewBox="0 0 30 34" aria-hidden="true">${chipBead(bead)}</svg>` +
        `<span><span class="chip-form">${hy(esc(opt.form))}<i class="hy"></i></span></span>`;
      btn.addEventListener("click", () => answer(opt.form, btn));
      chipsEl.appendChild(btn);
    }
  }
  state.hinted = false;
  const hintBtn = document.getElementById("hint-btn");
  if (hintBtn) hintBtn.hidden = false;
  if (feedback) feedback.innerHTML = "";
  drawBelt();
  updateCounters();
}

function requestHint(): void {
  if (!chipsEl || !state.round || state.answered) return;
  state.hinted = true;
  const c = chipsEl.querySelector(`[data-form="${state.round.expected}"]`);
  if (c) c.classList.add("hinted");
  const hb = document.getElementById("hint-btn");
  if (hb) hb.hidden = true;
}

function chipBead(strand): string {
  const c = strandRow(strand, 1)[0];
  return `<polygon points="${tri(3, 24, 34, c.flip)}" fill="${c.fill}" stroke="#000000" stroke-width="2" />`;
}

function answer(form, btn): void {
  const round = state.round;
  if (!round || state.answered) return;
  state.answered = true;
  if (chipsEl) for (const b of chipsEl.querySelectorAll(".chip")) { b.classList.add("still"); b.classList.remove("hinted"); }
  const hb = document.getElementById("hint-btn");
  if (hb) hb.hidden = true;
  const result = checkAnswer(round, form);
  if (chipsEl) for (const b of chipsEl.querySelectorAll("button")) b.disabled = true;
  if (btn) btn.classList.add("chosen", result.right ? "chosen-right" : "chosen-wrong");

  const strand = strandFor(round.class);
  state.log.push({ n: state.log.length + 1, noun: round.noun, gloss: round.gloss, cls: round.class, prefix: round.prefix, given: form, expected: round.expected, hinted: !!state.hinted, right: result.right, fill: beadHex(beadAt(strand, 0)), flip: strand.orientation === "down" });
  if (result.right) {
    state.streak += 1;
    // the bead is taken from the noun's own strand, at the streak position
    state.belt.push({
      fill: beadHex(beadAt(strand, state.belt.length)),
      flip: strand.orientation === "down",
    });
  } else {
    state.streak = 0;
    state.belt.pop(); // a wrong answer drops a bead out of the belt
  }
  state.best = Math.max(state.best, state.streak);
  drawBelt();
  updateCounters();

  if (feedback) {
    const labelUrl = (result.labelSource.match(/https?:\/\/\S+/) || [])[0] ?? "";
    feedback.innerHTML =
      `<p class="verdict ${result.right ? "match" : "mismatch"}">${esc(result.label)}</p>` +
      `<p class="verdict-sub">${result.right
        ? "Iyahlangana — the bead locks onto the strand."
        : "Iyawa — the bead drops out of the belt."}</p>` +
      `<p class="verdict-sub">${hy(esc(result.rule))}</p>` +
      (labelUrl
        ? `<p class="source-note">${esc(result.label)} — <a href="${esc(labelUrl)}" target="_blank" rel="noopener">rule source</a></p>`
        : `<p class="source-note">${esc(result.label)} — no rule covers this</p>`);
  }

  const last = state.roundsSeen >= TOTAL_ROUNDS;
  if (feedback) {
    // handoff: check this round's noun as a full phrase in uMlungisi
    const check = document.createElement("a");
    check.className = "pill-link";
    check.href = `../umlungisi/index.html?noun=${encodeURIComponent(round.noun)}`;
    check.textContent = "Check a phrase";
    feedback.appendChild(check);

    const next = document.createElement("button");
    next.type = "button";
    next.id = "next-round";
    next.textContent = last ? "Next: see the belt" : "Next";
    next.addEventListener("click", () => {
      if (last) {
        finishRun();
      } else {
        state.roundNo += 1;
        const r = runRounds[state.roundNo - 1];
        if (r) showRound(r);
      }
    });
    feedback.appendChild(next);
    next.focus({ preventScroll: true });
  }
}

function updateCounters(): void {
  const r = document.getElementById("score-round");
  const s = document.getElementById("score-streak");
  const p = document.getElementById("score-pace");
  if (r) r.textContent = String(Math.min(state.roundNo, TOTAL_ROUNDS));
  const tk = document.getElementById("round-ticker");
  if (tk) tk.textContent = `round ${Math.min(state.roundNo, TOTAL_ROUNDS)} of ${TOTAL_ROUNDS}`;
  if (s) s.textContent = String(state.streak);
  if (p) {
    const elapsed = (Date.now() - state.startedAt) / 1000;
    const per = state.roundsSeen > 0 ? elapsed / state.roundsSeen : 0;
    p.textContent = per > 0 ? per.toFixed(1) : "–";
  }
}

const wide = window.matchMedia("(min-width: 980px)");
wide.addEventListener("change", () => drawBelt());

function drawBelt(): void {
  if (!beltEl) return;
  const n = state.belt.length;
  if (beltCount) beltCount.textContent = `${n} of ${TOTAL_ROUNDS} beads held`;
  const cols = wide.matches ? 5 : TOTAL_ROUNDS;
  const rows = TOTAL_ROUNDS / cols;
  const gap = 14;
  const gx = wide.matches ? 5 : 0;
  const W = cols * BW + (cols - 1) * gx;
  const H = rows * BH + (rows - 1) * gap;
  let out = "";
  const cur = Math.min(state.belt.length, TOTAL_ROUNDS - 1);
  for (let i = 0; i < TOTAL_ROUNDS; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = c * (BW + gx);
    const y = r * (BH + gap);
    const flip = (r + c) % 2 === 1;
    const pts = tri(x, BW, BH, flip).split(" ").map((pt) => { const [px, py] = pt.split(","); return `${px},${Number(py) + y}`; }).join(" ");
    if (i < n) {
      const b = state.belt[i];
      const bp = tri(x, BW, BH, b.flip).split(" ").map((pt) => { const [px, py] = pt.split(","); return `${px},${Number(py) + y}`; }).join(" ");
      out += `<polygon class="bead" style="animation-delay:${i * 40}ms" points="${bp}" fill="${b.fill}" stroke="#000000" stroke-width="1.5" vector-effect="non-scaling-stroke" />`;
    } else if (i === cur && !state.answered) {
      out += `<polygon class="slot now" points="${pts}" fill="none" stroke="#000000" stroke-width="3" vector-effect="non-scaling-stroke" />`;
    } else {
      out += `<polygon class="slot" points="${pts}" fill="none" stroke="#000000" stroke-width="1" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" />`;
    }
  }
  beltEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMin meet" aria-label="belt with ${n} of ${TOTAL_ROUNDS} beads">${out}</svg>`;
  const mv = document.getElementById("moves");
  if (mv) {
    let rowsHtml = "";
    for (let k = 0; k < TOTAL_ROUNDS; k++) {
      const r = state.log[k];
      rowsHtml += r
        ? `<li><span class="mn">${r.n}</span><span class="mw">${esc(r.noun)}</span><span class="mc">${hy(esc(r.given))}<i class="hy"></i></span><span class="ms">${r.right ? "Held" : "Dropped"}</span></li>`
        : `<li class="open"><span class="mn">${k + 1}</span><span class="mw"></span><span class="mc"></span><span class="ms"></span></li>`;
    }
    mv.innerHTML = rowsHtml;
  }
}

/** The finished belt: drawn from the real answers, exported as PNG. */
function finishRun(): void {
  const beads = state.belt.slice();
  if (!finishEl) return;
  const held = state.log.filter((r) => r.right).length;
  let bestTag = "";
  try {
    const prev = localStorage.getItem("zck-best-held");
    if (prev !== null && held > Number(prev)) bestTag = `<p class="best-tag">New best. Previous best: ${Number(prev)}.</p>`;
    if (prev === null || held > Number(prev)) localStorage.setItem("zck-best-held", String(held));
  } catch (_e) { /* storage unavailable: no best tag */ }
  finishEl.innerHTML =
    `<div class="finish-head"><h2 class="display">The belt is done.</h2>` +
    `<p class="bignum" id="bignum" data-to="${held}">${held}<small>/${state.log.length}</small></p>` +
    `<p class="lede">Beads held. Longest run ${state.best}.</p>` + bestTag +
    `<p class="challenge-seed">Can you match my ten? #${runSeed}</p>` +
    `<div class="copy-row">` +
    `<button type="button" id="copy-link" class="pill">Copy challenge link</button>` +
    `<span id="copy-done" class="copy-done" hidden>Copied</span>` +
    `</div>` +
    `<button type="button" id="play-again" class="late">Play again</button>` +
    `</div><div class="finish-body">` +
    `<div class="belt-final">${beltSVG(beads)}</div>` +
    `<button type="button" id="export-png" class="link">Save the belt as PNG</button>` +
    ledgerHTML() +
    `</div>`;
  countUp();
  finishEl.hidden = false;
  for (const el of [question, chipsEl, feedback, document.getElementById('belt-wrap'), document.getElementById('round-ticker')]) if (el) el.hidden = true;
  const btn = document.getElementById("export-png");
  if (btn) btn.addEventListener("click", () => exportBelt(beads));
  const copyBtn = document.getElementById("copy-link");
  if (copyBtn) copyBtn.addEventListener("click", () => copyChallengeLink());
  const again = document.getElementById("play-again");
  if (again) {
    again.addEventListener("click", () => location.reload());
    again.addEventListener("animationend", () => again.focus({ preventScroll: true }));
  }
  const skip = () => { finishEl.classList.add("skip"); const bn = document.getElementById("bignum"); if (bn && bn.firstChild) bn.firstChild.nodeValue = bn.getAttribute("data-to"); skipDone = true; if (again) again.focus({ preventScroll: true }); };
  finishEl.addEventListener("click", skip, { once: true });
  window.addEventListener("keydown", skip, { once: true });
  finishEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

let skipDone = false;

/** Copy the replayable challenge URL, "Copied" for 2 seconds. */
function copyChallengeLink(): void {
  const url = location.href;
  const done = document.getElementById("copy-done");
  const show = () => {
    if (!done) return;
    done.hidden = false;
    setTimeout(() => { done.hidden = true; }, 2000);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(show, () => fallbackCopy(url, show));
  } else {
    fallbackCopy(url, show);
  }
}

/** No clipboard API: select a readonly input and copy from it. */
function fallbackCopy(url, show) {
  const input = document.createElement("input");
  input.readOnly = true;
  input.value = url;
  input.setAttribute("aria-hidden", "true");
  input.style.position = "fixed";
  input.style.left = "-9999px";
  document.body.appendChild(input);
  input.select();
  input.setSelectionRange(0, url.length);
  try {
    if (document.execCommand("copy")) show();
  } catch (_e) { /* copy unavailable: the URL stays in the address bar */ }
  document.body.removeChild(input);
}

function countUp(): void {
  const el = document.getElementById("bignum");
  if (!el) return;
  const to = Number(el.getAttribute("data-to"));
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || to === 0) return;
  const t0 = performance.now() + 700;
  el.firstChild.nodeValue = "0";
  const tick = (now) => {
    if (skipDone) return;
    const p = Math.min(1, Math.max(0, (now - t0) / 1100));
    el.firstChild.nodeValue = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function miniBead(fill: string, flip: boolean, right: boolean): string {
  const pts = flip ? "1,1 29,1 15,31" : "1,31 15,1 29,31";
  return right
    ? `<svg class="lg-bead" viewBox="0 0 30 32" aria-hidden="true"><polygon points="${pts}" fill="${fill}" stroke="#000" stroke-width="2"/></svg>`
    : `<svg class="lg-bead" viewBox="0 0 30 32" aria-hidden="true"><polygon points="${pts}" fill="none" stroke="#000" stroke-width="2" stroke-dasharray="4 3"/></svg>`;
}

/** The record: one row per round, from what was really answered. */
function ledgerHTML(): string {
  const rows = state.log
    .map(
      (r) =>
        `<tr class="${r.right ? "ok" : "miss"}"><td class="n">${r.n}</td>` +
        `<td class="noun">${esc(r.noun)}<span class="g">${esc(r.gloss)}</span></td>` +
        `<td class="cl">class ${esc(r.cls)}</td>` +
        `<td class="pick">${esc(r.given)}<i class="hy"></i>${r.hinted ? " <span class=\"hint-tag\">hint</span>" : ""}</td>` +
        `<td class="rule">${r.right ? "locked" : esc(r.expected) + '<i class="hy"></i>'}</td>` +
        `<td class="mk">${miniBead(r.fill, r.flip, r.right)}</td></tr>`
    )
    .join("");
  const by = new Map();
  for (const r of state.log) {
    const t = by.get(r.cls) || { prefix: r.prefix, ok: 0, all: 0 };
    t.all += 1;
    if (r.right) t.ok += 1;
    by.set(r.cls, t);
  }
  const tally = [...by.entries()]
    .sort((a, b) => parseInt(a[0]) - parseInt(b[0]) || String(a[0]).localeCompare(String(b[0])))
    .map(([c, t]) => {
      const first = state.log.find((r) => r.cls === c);
      const share = Math.round((100 * t.all) / state.log.length);
      const ticks = state.log.filter((r) => r.cls === c).map((r) => miniBead(r.fill, r.flip, r.right)).join("");
      return `<li>${miniBead(first.fill, first.flip, true)}<span class="tc">Class ${esc(String(c))} <em>${hy(esc(t.prefix))}</em><span class="ticks">${ticks}</span></span><span class="tn">${t.ok}/${t.all}</span><span class="ts">${share}%</span></li>`;
    })
    .join("");
  return (
    `<div class="ledger"><div class="tally-head"><span>By class</span><span>Held</span><span>Share of run</span></div><ul class="tally">${tally}</ul>` +
    `<details class="record"><summary>Record, ${state.log.length} moves</summary>` +
    `<table><thead><tr><th>#</th><th>noun</th><th>class</th><th>you</th><th>rule</th><th></th></tr></thead><tbody>${rows}</tbody></table></details></div>`
  );
}

/** One slot per recorded move, in move order. A held bead is filled; a missed move is a dashed outline. */
function beltSVG(_beads): string {
  const narrow = typeof window !== "undefined" && window.innerWidth < 600;
  const total = state.log.length;
  const per = narrow ? Math.ceil(total / 2) : total;
  let out = "";
  for (let row = 0; row * per < total; row++) {
    let polys = "";
    for (let k = 0; k < per && row * per + k < total; k++) {
      const i = row * per + k;
      const r = state.log[i];
      const pts = tri(k * BW, BW, BH, i % 2 === 1);
      polys += r.right
        ? `<polygon class="bead" style="animation-delay:${900 + i * 55}ms" points="${pts}" fill="${r.fill}" stroke="#000000" stroke-width="1.5" vector-effect="non-scaling-stroke" />`
        : `<polygon points="${pts}" fill="none" stroke="#000000" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" />`;
    }
    out += `<svg viewBox="0 0 ${per * BW} ${BH}" preserveAspectRatio="xMinYMin meet" class="locked" aria-label="run strip row ${row + 1}: ${state.log.filter((r) => r.right).length} of ${total} moves held">${polys}</svg>`;
  }
  return out;
}

function exportBelt(_beads): void {
  const log = state.log;
  const held = log.filter((r) => r.right).length;
  const scale = 4;
  const pad = 16 * scale;
  const w = log.length * BW * scale + pad * 2;
  const h = BH * scale + pad * 2 + 60 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#000000";
  ctx.font = `700 ${12 * scale}px "Public Sans", sans-serif`;
  ctx.fillText(`iQhoshambazo: ${held} of ${log.length} beads held`, pad, pad + 10 * scale);
  const top = pad + 22 * scale;
  for (let i = 0; i < log.length; i++) {
    const x = i * BW * scale + pad;
    const flip = i % 2 === 1;
    const y0 = top + (flip ? 0 : BH * scale);
    const yTip = top + (flip ? BH * scale : 0);
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (BW / 2) * scale, yTip);
    ctx.lineTo(x + BW * scale, y0);
    ctx.closePath();
    ctx.strokeStyle = "#000000";
    if (log[i].right) {
      ctx.fillStyle = log[i].fill;
      ctx.fill();
      ctx.setLineDash([]);
      ctx.lineWidth = 1.5 * scale;
    } else {
      ctx.setLineDash([5 * scale, 4 * scale]);
      ctx.lineWidth = 2 * scale;
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.fillStyle = "#000000";
  ctx.font = `400 ${8 * scale}px "Public Sans", sans-serif`;
  const footer = "Draft rules, not checked by a speaker. Dashed = missed move.";
  ctx.fillText(footer, pad, top + BH * scale + 16 * scale);
  ctx.font = `700 ${9 * scale}px "Public Sans", sans-serif`;
  ctx.fillText(`Can you match my ten? #${runSeed}`, pad, top + BH * scale + 32 * scale);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "isigege-belt.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
}

if (chipsEl && question) {
  const statusEl = document.getElementById("rule-status");
  if (statusEl) statusEl.textContent = ruleSetStatus();
  // the challenge link: a valid "#c=<seed>" hash replays exactly those
  // rounds; a normal start picks a random seed and writes it into the URL
  const fromHash = typeof location !== "undefined" ? parseChallengeHash(location.hash) : null;
  if (fromHash !== null) {
    runSeed = fromHash;
  } else {
    runSeed = 1 + Math.floor(Math.random() * 2147483646);
    try {
      history.replaceState(null, "", `#c=${runSeed}`);
    } catch (_e) { /* no history API: the run still works, the URL just is not shareable */ }
  }
  runRounds = seededRounds(runSeed, TOTAL_ROUNDS);
  allRounds();
  showRound(runRounds[0]);
  const round = state.round;
  if (round) renderSideBand(strandFor(round.class));
}

/** The structural band: full-height triangles from the round's own strand. */
function renderSideBand(strand): void {
  const sideBand = document.getElementById("side-band");
  if (!sideBand) return;
  const rows = 14;
  let v = "";
  for (let i = 0; i < rows * 2; i++) {
    const fill = beadHex(beadAt(strand, i));
    const col = i % 2;
    const x = col * 120;
    const y = Math.floor(i / 2) * 104;
    const flip = (strand.orientation === "down") !== (col === 1);
    v += `<polygon transform="translate(0 ${y})" points="${tri(x, 120, 104, flip)}" fill="${fill}" stroke="#000000" stroke-width="3" />`;
  }
  const n = 9;
  let h = "";
  for (let i = 0; i < n; i++) {
    const fill = beadHex(beadAt(strand, i));
    h += `<polygon points="${tri(i * 120, 120, 96, strand.orientation === "down")}" fill="${fill}" stroke="#000000" stroke-width="4" />`;
  }
  sideBand.innerHTML =
    `<svg class="band-v" viewBox="0 0 240 ${rows * 104}" preserveAspectRatio="xMidYMin slice" aria-hidden="true" focusable="false">${v}</svg>` +
    `<svg class="band-h" viewBox="0 0 ${n * 120} 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${h}</svg>`;
}

const hintBtnEl = document.getElementById("hint-btn");
if (hintBtnEl) hintBtnEl.addEventListener("click", requestHint);
