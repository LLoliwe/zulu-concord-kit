/**
 * iQhoshambazo DOM wiring, Isigqoko redesign.
 * Grammar comes from core/ via logic.ts only; strands from shared beads.ts
 * (bundled ahead of this file, no import needed).
 */
import { nextRound, checkAnswer, ruleSetStatus, allRounds } from "./logic.ts";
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
  startedAt: Date.now(),
};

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
      `<span class="class-line">Class ${esc(round.class)} &middot; ${esc(round.prefix)}</span> ` +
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
      const bead = strandFor(opt.cls);
      btn.innerHTML =
        `<svg class="chip-bead" viewBox="0 0 30 34" aria-hidden="true">${chipBead(bead)}</svg>` +
        `<span><span class="chip-form">${esc(opt.form)}-</span></span>`;
      btn.addEventListener("click", () => answer(opt.form, btn));
      chipsEl.appendChild(btn);
    }
  }
  if (chipsEl) { if (state.log.length === 0) chipsEl.setAttribute("data-hint", ""); else chipsEl.removeAttribute("data-hint"); }
  if (feedback) feedback.innerHTML = "";
  updateCounters();
}

function chipBead(strand): string {
  const c = strandRow(strand, 1)[0];
  return `<polygon points="${tri(3, 24, 34, c.flip)}" fill="${c.fill}" stroke="#000000" stroke-width="2" />`;
}

function answer(form, btn): void {
  const round = state.round;
  if (!round || state.answered) return;
  state.answered = true;
  if (chipsEl) chipsEl.removeAttribute("data-hint");
  const result = checkAnswer(round, form);
  if (chipsEl) for (const b of chipsEl.querySelectorAll("button")) b.disabled = true;
  if (btn) btn.classList.add("chosen");

  const strand = strandFor(round.class);
  state.log.push({ n: state.log.length + 1, noun: round.noun, gloss: round.gloss, cls: round.class, prefix: round.prefix, given: form, expected: round.expected, right: result.right, fill: beadHex(beadAt(strand, 0)), flip: strand.orientation === "down" });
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
    feedback.innerHTML =
      `<p class="verdict ${result.right ? "match" : "mismatch"}">${result.right
        ? "Iyahlangana — the bead locks onto the strand."
        : "Iyawa — the bead drops out of the belt."}</p>` +
      `<p class="verdict-sub">${esc(result.rule)}</p>` +
      (result.sourceUrl
        ? `<p class="source-note">source: <a href="${esc(result.sourceUrl)}" target="_blank" rel="noopener">Zulu grammar, Wikipedia</a></p>`
        : `<p class="source-note">no source — this rule should not exist</p>`);
  }

  const last = state.roundsSeen >= TOTAL_ROUNDS;
  if (feedback) {
    const next = document.createElement("button");
    next.type = "button";
    next.id = "next-round";
    next.textContent = last ? "Next: see the belt" : "Next";
    next.addEventListener("click", () => {
      if (last) {
        finishRun();
      } else {
        state.roundNo += 1;
        showRound(nextRound(Math.random(), round.noun));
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
  if (s) s.textContent = String(state.streak);
  if (p) {
    const elapsed = (Date.now() - state.startedAt) / 1000;
    const per = state.roundsSeen > 0 ? elapsed / state.roundsSeen : 0;
    p.textContent = per > 0 ? per.toFixed(1) : "–";
  }
}

function drawBelt(): void {
  if (!beltEl) return;
  const n = state.belt.length;
  if (beltCount) beltCount.textContent = `${n} bead${n === 1 ? "" : "s"}`;
  if (n === 0) {
    let slots = "";
    for (let i = 0; i < TOTAL_ROUNDS; i++) slots += `<polygon points="${tri(i * BW, BW, BH, i % 2 === 1)}" fill="none" stroke="#000000" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" />`;
    beltEl.innerHTML = `<svg viewBox="0 0 ${TOTAL_ROUNDS * BW} ${BH}" preserveAspectRatio="xMinYMin meet" aria-label="empty belt, ten places">${slots}</svg>`;
    return;
  }
  let polys = "";
  for (let i = 0; i < n; i++) {
    const b = state.belt[i];
    polys +=
      `<polygon class="bead" style="animation-delay:${i * 40}ms" ` +
      `points="${tri(i * BW, BW, BH, b.flip)}" fill="${b.fill}" />`;
  }
  beltEl.innerHTML =
    `<svg viewBox="0 0 ${n * BW} ${BH}" preserveAspectRatio="xMinYMin meet" class="drop" aria-label="belt with ${n} beads">${polys}</svg>`;
}

/** The finished belt: drawn from the real answers, exported as PNG. */
function finishRun(): void {
  const beads = state.belt.slice();
  if (!finishEl) return;
  const clean = new Set(state.log.map((r) => r.cls)).size - new Set(state.log.filter((r) => !r.right).map((r) => r.cls)).size;
  const nClasses = new Set(state.log.map((r) => r.cls)).size;
  finishEl.innerHTML =
    `<div class="finish-head"><p class="kicker">Isigege siphelele</p>` +
    `<h2 class="display">The belt is done.</h2>` +
    `<p class="bignum" id="bignum" data-to="${beads.length}">${beads.length}<small>/${TOTAL_ROUNDS}</small></p>` +
    `<p class="lede">Beads held. Every one is a concord you checked against the draft rules. Check the rules with a speaker.</p>` +
    `<p class="best-tag">Longest run: ${state.best}. Classes clean: ${clean} of ${nClasses}.</p>` +
    (beads.length ? `<button type="button" id="export-png" class="late">Download the belt (PNG)</button>` : ``) +
    `</div><div class="finish-body">` +
    `<div class="belt-final">${beltSVG(beads)}</div>` +
    ledgerHTML() +
    `</div>`;
  countUp();
  finishEl.hidden = false;
  for (const el of [question, chipsEl, feedback, document.getElementById('belt-wrap'), document.getElementById('round-ticker')]) if (el) el.hidden = true;
  const btn = document.getElementById("export-png");
  if (btn) btn.addEventListener("click", () => exportBelt(beads));
  finishEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function countUp(): void {
  const el = document.getElementById("bignum");
  if (!el) return;
  const to = Number(el.getAttribute("data-to"));
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || to === 0) return;
  const t0 = performance.now() + 700;
  el.firstChild.nodeValue = "0";
  const tick = (now) => {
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
        `<td class="pick">${esc(r.given)}-</td>` +
        `<td class="rule">${r.right ? "locked" : esc(r.expected) + "-"}</td>` +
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
      const share = Math.round((100 * t.ok) / t.all);
      return `<li>${miniBead(first.fill, first.flip, true)}<span class="tc">Class ${esc(String(c))} <em>${esc(t.prefix)}</em></span><span class="tn">${t.ok}/${t.all}</span><span class="ts">${share}%</span></li>`;
    })
    .join("");
  return (
    `<div class="ledger"><h3 class="h-tally">By class</h3><ul class="tally">${tally}</ul>` +
    `<h3>Record</h3>` +
    `<table><thead><tr><th>#</th><th>noun</th><th>class</th><th>you</th><th>rule</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
  );
}

function beltSVG(beads): string {
  const narrow = typeof window !== "undefined" && window.innerWidth < 600;
  const per = narrow ? TOTAL_ROUNDS / 2 : TOTAL_ROUNDS;
  let out = "";
  for (let row = 0; row < TOTAL_ROUNDS / per; row++) {
    let polys = "";
    for (let k = 0; k < per; k++) {
      const i = row * per + k;
      const flip = i % 2 === 1;
      const pts = tri(k * BW, BW, BH, flip);
      polys += i < beads.length
        ? `<polygon class="bead" style="animation-delay:${900 + i * 55}ms" points="${pts}" fill="${beads[i].fill}" stroke="#000000" stroke-width="1.5" vector-effect="non-scaling-stroke" />`
        : `<polygon points="${pts}" fill="none" stroke="#000000" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke" />`;
    }
    out += `<svg viewBox="0 0 ${per * BW} ${BH}" preserveAspectRatio="xMinYMin meet" class="locked" aria-label="finished belt row ${row + 1}, ${beads.length} of ${TOTAL_ROUNDS} places filled">${polys}</svg>`;
  }
  return out;
}

function exportBelt(beads): void {
  const scale = 4;
  const pad = 6 * scale;
  const w = Math.max(beads.length, TOTAL_ROUNDS) * BW * scale + pad * 2;
  const h = (BH + 26) * scale + pad;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < beads.length; i++) {
    const b = beads[i];
    const x = i * BW * scale + pad;
    ctx.beginPath();
    if (b.flip) {
      ctx.moveTo(x, pad);
      ctx.lineTo(x + (BW / 2) * scale, BH * scale + pad);
      ctx.lineTo(x + BW * scale, pad);
    } else {
      ctx.moveTo(x, BH * scale + pad);
      ctx.lineTo(x + (BW / 2) * scale, pad);
      ctx.lineTo(x + BW * scale, BH * scale + pad);
    }
    ctx.closePath();
    ctx.fillStyle = b.fill;
    ctx.fill();
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = "#000000";
    ctx.stroke();
  }
  ctx.fillStyle = "#000000";
  ctx.font = `bold ${7 * scale}px sans-serif`;
  ctx.fillText("isigege, iQhoshambazo belt. Draft rules, not speaker-checked.", pad, (BH + 16) * scale + pad);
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
  // warm the rounds list once so allRounds is exercised
  allRounds();
  showRound(nextRound(Math.random()));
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
