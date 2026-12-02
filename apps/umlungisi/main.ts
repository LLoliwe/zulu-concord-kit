/**
 * uMlungisi DOM wiring, Isigqoko redesign.
 * All grammar comes from core/ via logic.ts; strands from shared beads.ts
 * (bundled ahead of this file, no import needed).
 */
import { analyse } from "./logic.ts";
import { classes, meta } from "../../core/index.ts";

const form = document.getElementById("check-form");
const nounInput = document.getElementById("giant-noun");
const verbInput = document.getElementById("giant-verb");
const stage = document.getElementById("stage");
const sideBand = document.getElementById("side-band");

const BW = 26; // bead width in viewBox units
const BH = 22;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function value(el): string {
  return el && el.value ? el.value : "";
}

/**
 * Build one strand row as inline SVG markup.
 * opts: count (beads), flip (invert orientation = broken strand),
 * animate ("thread" | "lock" | "snap" | none), gapAt (index to skip).
 */
function strandSVG(strand, opts): string {
  const count = opts.count || 20;
  const flip = !!opts.flip;
  const gapAt = typeof opts.gapAt === "number" ? opts.gapAt : -1;
  const row = strandRow(strand, count, flip);
  let polys = "";
  for (let i = 0; i < row.length; i++) {
    if (i === gapAt) {
      // visible gap: outline-only ghost bead
      polys +=
        `<polygon class="bead" points="${i * BW},22 ${i * BW + BW / 2},22 ${i * BW + BW},22" fill="none" />` +
        `<polygon points="${i * BW + 3},${21} ${i * BW + BW / 2},4 ${i * BW + BW - 3},21" fill="none" stroke="#15110E" stroke-width="1" stroke-dasharray="3 3" />`;
      continue;
    }
    const b = row[i];
    const y0 = b.flip ? 0 : 22;
    const yTip = b.flip ? 22 : 0;
    polys +=
      `<polygon class="bead" style="animation-delay:${(i * 32) % 400}ms" ` +
      `points="${i * BW},${y0} ${i * BW + BW / 2},${yTip} ${i * BW + BW},${y0}" fill="${b.fill}" />`;
  }
  const cls = opts.animate ? `thread ${opts.animate}` : "";
  return `<svg viewBox="0 0 ${count * BW} ${BH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(strandLabel(strand))}">${polys}</svg>`;
}

function miniStrand(strand): string {
  return strandSVG(strand, { count: 6 });
}

/** The class whose subject concord is the one found in the verb. */
function classOfConcord(concord): string | null {
  if (!concord) return null;
  const hit = classes.find((c) => c.subj1 === concord);
  return hit ? hit.class : null;
}

const verdictText = {
  match: "Zihlangana — the strands lock.",
  mismatch: "Awehlangani — the strands snap out of phase.",
  unsure: "Asiqiniseki — v0 cannot judge this one.",
};

function render(report): void {
  if (!stage) return;
  const nounClass = report.candidates[0]?.class ?? null;
  const nounStrand = nounClass ? strandFor(nounClass) : null;
  const verbClass = classOfConcord(report.concord);
  const verbStrand = verbClass ? strandFor(verbClass) : null;

  const sameStrand =
    nounStrand !== null &&
    verbStrand !== null &&
    nounStrand.classId === verbStrand.classId &&
    report.status === "match";

  const cs = report.candidates
    .map((c, i) => {
      const rule = classes.find((k) => k.class === c.class);
      const st = strandFor(c.class);
      return (
        `<li>` +
        `<svg class="mini-strand" viewBox="0 0 ${6 * BW} ${BH}" aria-hidden="true">` +
        miniPolys(st) +
        `</svg>` +
        `<span class="cls">class ${esc(c.class)}${rule ? " · " + esc(rule.prefix_full) : ""}</span>` +
        `<span class="form">${esc(c.subjectConcord)}-</span>` +
        (c.sourceUrl
          ? `<a class="src" href="${esc(c.sourceUrl)}" target="_blank" rel="noopener">source</a>`
          : `<span class="src">no source — this rule should not exist</span>`) +
        `</li>`
      );
    })
    .join("");

  const nounRow = nounStrand
    ? `<div class="strandline"><span class="strand-label">noun strand — ${esc(report.noun || "—")} (class ${esc(nounClass)})</span>${strandSVG(nounStrand, { count: 18, animate: "thread" })}</div>`
    : "";
  const verbRow = verbStrand
    ? `<div class="strandline ${sameStrand ? "" : "broken"}"><span class="strand-label">verb strand — concord ${esc(report.concord)} (class ${esc(verbClass)})</span>${strandSVG(verbStrand, { count: 18, flip: !sameStrand, gapAt: sameStrand ? -1 : 4, animate: sameStrand ? "locked" : "snapped" })}</div>`
    : "";

  stage.innerHTML = `
    ${nounRow}
    <div class="lockbar ${sameStrand ? "locked" : report.status === "mismatch" ? "snapped" : ""}"></div>
    ${verbRow}
    <p class="verdict ${esc(report.status)}">${verdictText[report.status]}</p>
    <p class="verdict-sub">${esc(report.reason)}</p>
    ${cs ? `<ul class="candidate-list">${cs}</ul>` : `<p class="verdict-sub">No candidate class for &ldquo;${esc(report.noun)}&rdquo; by prefix — unsure, not an error.</p>`}
    <p class="source-note">Rule set: ${esc(report.ruleStatus)}. Known gaps: ${esc(report.gaps)}</p>`;
  stage.hidden = false;
  if (sameStrand && nounStrand) renderSideBand(nounStrand);
}

function miniPolys(strand): string {
  const row = strandRow(strand, 6);
  let out = "";
  for (let i = 0; i < row.length; i++) {
    const b = row[i];
    const y0 = b.flip ? 0 : 22;
    const yTip = b.flip ? 22 : 0;
    out += `<polygon points="${i * BW},${y0} ${i * BW + BW / 2},${yTip} ${i * BW + BW},${y0}" fill="${b.fill}" stroke="#15110E" stroke-width="2" />`;
  }
  return out;
}

/** The structural band: the noun's strand runs full height on desktop. */
function renderSideBand(strand): void {
  if (!sideBand) return;
  const count = 16;
  const row = strandRow(strand, count);
  let polys = "";
  for (let i = 0; i < count; i++) {
    const b = row[i];
    polys += `<polygon points="0,${i * 60} 60,${i * 60 + 30} 0,${i * 60 + 60}" fill="${b.flip ? "#FFFFFF" : b.fill}" stroke="#15110E" stroke-width="2" transform="translate(30, ${i * 8})" />`;
  }
  sideBand.innerHTML = `<svg viewBox="0 0 90 ${count * 68 + 40}" width="90" preserveAspectRatio="xMidYMin meet" style="height:100%">${polys}</svg>`;
}

if (form && nounInput && verbInput) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    render(analyse(value(nounInput), value(verbInput)));
  });
}

const statusEl = document.getElementById("rule-status");
if (statusEl) statusEl.textContent = meta.status;

// Idle band before any check: a neutral strand from class 15 (uku-).
renderSideBand(strandFor("15"));
