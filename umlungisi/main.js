import { checkAgreement, classify, subjectConcord, ruleSource, labelFor, meta, knownGaps, classes } from "./core.js";
/**
 * Isigqoko strand grammar: every noun class owns one bead strand.
 * Pure, dependency-free, plain erasable TS (the build strips the types).
 *
 * A strand is a repeating row of triangles defined by
 *   orientation  (up / down)
 *   colour pair  (two flat bead colours, always drawn with an ink outline)
 *   rhythm       (how the pair repeats: ab, aab, abb, aabb)
 * 15 canonical classes map deterministically to 15 distinct strands.
 * A concord that agrees repeats the noun's strand exactly; a mismatch
 * breaks the strand with a flipped orientation and a visible gap.
 *
 * Colour names are never given fixed meanings: meanings are regional
 * (see the footer citation in each app).
 */


/** The 15 canonical isiZulu noun classes, in grammar order. */
export const CANONICAL_CLASSES = [
  "1", "1a", "2", "2a", "3", "4", "5", "6",
  "7", "8", "9", "10", "11", "14", "15",
];

/** Flat palette only. No gradients, no glow. */
export const BEAD_HEX = {
  royal: "#1D4E89",
  signal: "#D1232A",
  green: "#00743F",
  yellow: "#F2B705",
  ink: "#000000",
  white: "#FFFFFF",
  pink: "#C2185B",
  orange: "#E8590C",
  teal: "#007C89",
};

const PAIRS = [
  ["royal", "white"],
  ["signal", "ink"],
  ["green", "yellow"],
  ["teal", "yellow"],
  ["orange", "ink"],
  ["green", "orange"],
  ["ink", "white"],
  ["pink", "ink"],
];

const RHYTHMS = ["ab", "aab", "abb", "aabb"];

/** All orientation x pair x rhythm combos, in a fixed order. */
const ALL_COMBOS = [];
for (let o = 0; o < 2; o++) {
  for (let p = 0; p < PAIRS.length; p++) {
    for (let r = 0; r < RHYTHMS.length; r++) {
      ALL_COMBOS.push({
        orientation: o === 0 ? "up" : "down",
        pair: PAIRS[p],
        rhythm: RHYTHMS[r],
      });
    }
  }
}

function comboIndex(orientation, pair, rhythm) {
  return (orientation * PAIRS.length + pair) * RHYTHMS.length + rhythm;
}

/** Combos not used by any canonical class (non-canonical ids live here). */
const FREE_COMBOS = (() => {
  const used = new Set();
  for (let i = 0; i < CANONICAL_CLASSES.length; i++) {
    used.add(comboIndex(Math.floor(i / PAIRS.length) % 2, i % PAIRS.length, Math.floor(i / 2) % RHYTHMS.length));
  }
  return ALL_COMBOS.filter((_, idx) => !used.has(idx));
})();

/** Turn any string into a stable non-negative int (FNV-1a). */
function stableHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * strandFor(classId): the deterministic strand for a noun class.
 * Canonical classes 1..15 each get a unique orientation x pair x rhythm;
 * anything else (person concords, unknown ids) is hashed into the free
 * combos, so it can never reuse a canonical strand.
 */
export function strandFor(classId) {
  const canonical = CANONICAL_CLASSES.indexOf(classId);
  if (canonical >= 0) {
    const i = canonical;
    const pair = PAIRS[i % PAIRS.length];
    const orientation = Math.floor(i / PAIRS.length) % 2 === 0 ? "up" : "down";
    const rhythm = RHYTHMS[Math.floor(i / 2) % RHYTHMS.length];
    return { classId, orientation, a: pair[0], b: pair[1], rhythm };
  }
  const free = FREE_COMBOS[stableHash(classId) % FREE_COMBOS.length];
  return { classId, orientation: free.orientation, a: free.pair[0], b: free.pair[1], rhythm: free.rhythm };
}

const PERIOD = {
  ab: "ab",
  aab: "aab",
  abb: "abb",
  aabb: "aabb",
};

/** Colour of bead index i (0-based) in the strand. */
export function beadAt(strand, i) {
  const period = PERIOD[strand.rhythm];
  const c = period[Math.abs(i) % period.length];
  return c === "a" ? strand.a : strand.b;
}

/** Hex fill for a bead colour. */
export function beadHex(c) {
  return BEAD_HEX[c];
}

/**
 * strandRow(strand, count): an array of {fill, flip} describing the row.
 * `flip` inverts the triangle orientation (used for a broken strand).
 */
export function strandRow(strand, count, flip = false) {
  const row = [];
  const baseFlip = strand.orientation === "down";
  for (let i = 0; i < count; i++) {
    row.push({
      fill: beadHex(beadAt(strand, i)),
      flip: baseFlip !== flip,
    });
  }
  return row;
}

/** The strand's rhythm rendered as a short pattern word, for alt text. */
export function strandLabel(strand) {
  return `class ${strand.classId}: ${strand.orientation} triangles, ${strand.a} and ${strand.b}, rhythm ${strand.rhythm}`;
}

/**
 * uMlungisi logic: pure view model for the writing checker.
 * Imports grammar data ONLY from core/. No grammar is duplicated here.
 */



/** Pull the first URL out of a source citation string. */
export function sourceUrl(source) {
  const m = source.match(/https?:\/\/\S+/);
  return m ? m[0] : "";
}

/**
 * splitPhrase(input): one input for a whole phrase ("abantu bakhanya").
 * First token is the noun, the rest is the verb (hyphen or space form
 * both accepted). Falls back to analyse()'s existing noun+verb logic:
 * a single token is a noun with no verb, an empty input is empty.
 */
export function splitPhrase(input) {
  const tokens = input
    .trim()
    .toLowerCase()
    .replace(/\s*-\s*/g, "-")
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return { noun: "", verb: "" };
  if (tokens.length === 1) return { noun: tokens[0], verb: "" };
  return { noun: tokens[0], verb: tokens.slice(1).join(" ") };
}

/** analysePhrase(phrase): the whole-phrase entry point. */
export function analysePhrase(phrase) {
  const parts = splitPhrase(phrase);
  return analyse(parts.noun, parts.verb);
}

/**
 * nounFromSearch(search): read ?noun=<value> from a location.search
 * string. Returns the URL-decoded noun, or null when there is no noun
 * param (empty search, other params only, empty value).
 */
export function nounFromSearch(search) {
  if (typeof search !== "string" || search.charAt(0) !== "?") return null;
  const params = new URLSearchParams(search);
  const noun = params.get("noun");
  if (!noun) return null;
  return noun;
}

/** analyse(noun, verb): everything the page shows for one check. */
export function analyse(noun, verb) {
  const result = checkAgreement(noun, verb);
  const candidates = classify(noun).map((cls) => {
    const source = ruleSource(cls) ?? "no source";
    return {
      class: cls,
      subjectConcord: subjectConcord(cls) ?? "?",
      sourceUrl: sourceUrl(source),
      source,
    };
  });
  // Result names: the label is always one of the three agreed phrases,
  // shown with the deciding rule's source or "no rule covers this".
  const label = labelFor(result.status);
  const labelSource =
    result.status === "unsure" || !candidates[0]?.source || !candidates[0].source.startsWith("http")
      ? "no rule covers this"
      : candidates[0].source;
  return {
    noun: result.noun,
    verb: result.verb,
    concord: result.concord,
    candidates,
    status: result.status,
    label,
    labelSource,
    reason: result.reason,
    ruleStatus: meta.status,
    gaps: knownGaps.join(" "),
  };
}

/**
 * uMlungisi DOM wiring, Isigqoko redesign.
 * One giant phrase input ("abantu bakhanya"); the split happens in
 * logic.ts, the strands are the hero, and the verdict is the strand
 * joined, broken, or hollow. Grammar comes from core/ via logic.ts;
 * strands from shared beads.ts (bundled ahead, no import needed).
 */

const form = document.getElementById("check-form");
const phraseInput = document.getElementById("giant-phrase");
const stage = document.getElementById("stage");
const sideBand = document.getElementById("side-band");

const BW = 34; // bead width in viewBox units
const BH = 72; // tall triangles: the strand is the hero, not a trim

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function value(el) {
  return el && el.value ? el.value : "";
}

/** One triangle: points for a bead of width w, height h at x, up or down. */
function tri(x, w, h, flip) {
  const y0 = flip ? 0 : h;
  const yTip = flip ? h : 0;
  return `${x},${y0} ${x + w / 2},${yTip} ${x + w},${y0}`;
}

/**
 * Build one strand row as inline SVG markup.
 * opts: count (beads), flip (invert orientation = broken strand),
 * animate ("thread" | "locked" | "snapped"), gapAt (index to skip),
 * hollow (unsure: unfilled, dashed outline instead of a verdict),
 * delay (base ms before the first bead threads).
 */
function strandSVG(strand, opts) {
  const count = opts.count || 16;
  const flip = !!opts.flip;
  const hollow = !!opts.hollow;
  const gapAt = typeof opts.gapAt === "number" ? opts.gapAt : -1;
  const delay = opts.delay || 0;
  const row = strandRow(strand, count, flip);
  let polys = "";
  for (let i = 0; i < row.length; i++) {
    const style = ` style="animation-delay:${(delay + i * 40) % 640}ms"`;
    if (i === gapAt) {
      // visible gap: a dashed ghost bead where the weave should be
      polys +=
        `<polygon class="bead"${style} points="${tri(i * BW + 2, BW - 4, BH, row[i].flip)}" fill="none" ` +
        `stroke="#000000" stroke-width="2" stroke-dasharray="6 6" />`;
      continue;
    }
    const b = row[i];
    if (hollow) {
      polys +=
        `<polygon class="bead hollow"${style} points="${tri(i * BW, BW, BH, b.flip)}" fill="none" ` +
        `stroke="#000000" stroke-width="3" stroke-dasharray="8 6" />`;
      continue;
    }
    polys +=
      `<polygon class="bead"${style} points="${tri(i * BW, BW, BH, b.flip)}" fill="${b.fill}" />`;
  }
  const cls = opts.animate ? `thread ${opts.animate}` : "";
  return `<svg viewBox="0 0 ${count * BW} ${BH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(strandLabel(strand))}" class="${cls}">${polys}</svg>`;
}

/** The class whose subject concord is the one found in the verb. */
function classOfConcord(concord) {
  if (!concord) return null;
  const hit = classes.find((c) => c.subj1 === concord);
  return hit ? hit.class : null;
}

const verdictText = {
  match: "Zihlangana: the strands lock.",
  mismatch: "Awehlangani: the strands snap out of phase.",
  unsure: "Asiqiniseki: a hollow bead: v0 cannot judge this one.",
};

/** Result names (owner rule, 2 Dec 2026): the label line is always the
 *  agreed phrase, with the rule source or "no rule covers this". */
function labelLine(report) {
  const url = sourceUrlOf(report.labelSource);
  return `<p class="verdict-label">${esc(report.label)}` +
    (url
      ? `: <a href="${esc(url)}" target="_blank" rel="noopener">rule source</a></p>`
      : `: no rule covers this</p>`);
}

function sourceUrlOf(source) {
  const m = String(source || "").match(/https?:\/\/\S+/);
  return m ? m[0] : "";
}

function render(report) {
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
    .map((c) => {
      const rule = classes.find((k) => k.class === c.class);
      return (
        `<li>` +
        `<svg class="mini-strand" viewBox="0 0 ${6 * 20} ${34}" aria-hidden="true">` +
        miniPolys(strandFor(c.class)) +
        `</svg>` +
        `<span class="cls">class ${esc(c.class)}${rule ? " · " + esc(rule.prefix_full) : ""}</span>` +
        `<span class="form">${esc(c.subjectConcord)}<i class="hy"></i></span>` +
        (c.sourceUrl
          ? `<a class="src" href="${esc(c.sourceUrl)}" target="_blank" rel="noopener">source</a>`
          : `<span class="src">no source: this rule should not exist</span>`) +
        `</li>`
      );
    })
    .join("");

  // unsure: the noun's strand threads, but hollow (no claim of a verdict)
  const nounRow = nounStrand
    ? `<div class="strandline"><span class="strand-label">${esc(report.noun || "·")} · class ${esc(nounClass)}</span>${strandSVG(nounStrand, { count: 16, animate: "thread", hollow: report.status === "unsure" })}</div>`
    : "";
  const verbRow = verbStrand
    ? `<div class="strandline ${sameStrand ? "" : "broken"}"><span class="strand-label">${esc(report.concord)}<i class="hy"></i> · class ${esc(verbClass)}</span>${strandSVG(verbStrand, { count: 16, flip: !sameStrand, gapAt: sameStrand ? -1 : 6, delay: sameStrand ? 480 : 560, animate: sameStrand ? "locked" : "snapped" })}</div>`
    : "";

  const reading =
    `<aside class="reading" aria-label="the reading"><h2 class="reading-h">Ukufunda: the reading</h2><dl>` +
    `<div><dt>noun</dt><dd>${esc(report.noun || "·")}</dd></div>` +
    `<div><dt>class</dt><dd>${report.candidates.length ? report.candidates.map((c) => esc(String(c.class))).join(", ") : "none by prefix"}</dd></div>` +
    `<div><dt>rule says</dt><dd>${report.candidates.length ? report.candidates.map((c) => esc(c.subjectConcord) + '<i class="hy"></i>').join(", ") : "·"}</dd></div>` +
    `<div><dt>you wrote</dt><dd>${esc(report.concord || "·")}${report.concord ? '<i class="hy"></i>' : ""}</dd></div>` +
    `<div><dt>result</dt><dd>${esc(report.label)}</dd></div>` +
    `</dl></aside>`;
  stage.innerHTML = `
    <div class="weave"><div class="weave-strands">
    ${nounRow}
    <div class="lockbar ${sameStrand ? "locked" : report.status === "mismatch" ? "snapped" : "hollow"}"></div>
    ${verbRow}
    </div>${reading}</div>
    <p class="verdict ${esc(report.status)}">${verdictText[report.status]}</p>
    ${labelLine(report)}
    <p class="verdict-sub">${esc(report.reason)}</p>
    ${cs ? `<ul class="candidate-list">${cs}</ul>` : `<p class="verdict-sub">No candidate class for &ldquo;${esc(report.noun)}&rdquo; by prefix: unsure, not an error.</p>`}
    <p class="source-note">Rule set: ${esc(report.ruleStatus)}. Known gaps: ${esc(report.gaps)}</p>`;
  stage.hidden = false;
  // the structural band takes the noun's strand; fall back to class 15 (uku-)
  renderSideBand(nounStrand ?? strandFor("15"));
}

function miniPolys(strand) {
  const row = strandRow(strand, 6);
  let out = "";
  for (let i = 0; i < row.length; i++) {
    const b = row[i];
    out += `<polygon points="${tri(i * 20, 20, 34, b.flip)}" fill="${b.fill}" stroke="#000000" stroke-width="2" />`;
  }
  return out;
}

/**
 * The structural band, the beadwork itself.
 * Desktop: a full-height woven column of big triangles (two
 * interlocking columns) down the right edge, drawn from the strand's
 * own colours and rhythm. Mobile: a thick horizontal band of the same
 * big triangles, placed directly under the masthead.
 */
function renderSideBand(strand) {
  if (!sideBand) return;
  // vertical weave: two interlocking columns, triangles 130 wide, 112 tall
  const rows = 24;
  const colW = 130;
  const rowH = 112;
  let v = "";
  for (let i = 0; i < rows; i++) {
    for (let col = 0; col < 2; col++) {
      const idx = i * 2 + col;
      const fill = beadHex(beadAt(strand, idx));
      const flip = (strand.orientation === "down") !== (col === 1);
      v += `<polygon points="${tri(col * colW, colW, rowH, flip)}" transform="translate(0 ${i * rowH})" fill="${fill}" stroke="#000000" stroke-width="3" />`;
    }
  }
  // horizontal band: big triangles, 84 wide, 112 tall, edge to edge
  const n = 9;
  let h = "";
  for (let i = 0; i < n; i++) {
    const fill = beadHex(beadAt(strand, i));
    h += `<polygon points="${tri(i * 120, 120, 96, strand.orientation === "down")}" fill="${fill}" stroke="#000000" stroke-width="4" />`;
  }
  sideBand.innerHTML =
    `<svg class="band-v" viewBox="0 0 ${2 * colW} ${rows * rowH}" preserveAspectRatio="xMidYMin slice" ` +
    `aria-hidden="true" focusable="false">${v}</svg>` +
    `<svg class="band-h" viewBox="0 0 ${n * 120} 96" preserveAspectRatio="xMidYMid slice" ` +
    `aria-hidden="true" focusable="false">${h}</svg>`;
}

function run() {
  const report = analysePhrase(value(phraseInput));
  render(report);
}

if (form && phraseInput) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    run();
  });
  // beads live as the user types
  phraseInput.addEventListener("input", run);
}

const statusEl = document.getElementById("rule-status");
if (statusEl) statusEl.textContent = meta.status;

// Run immediately so the first paint (and headless DOM dumps) show the
// strands; the thread-in animation is CSS, keyed to insertion time.
// Handoff from iQhoshambazo: a ?noun= param prefills the noun, and only
// the noun. No verb is invented, nothing beyond the honest no-verb
// reading is auto-run.
const handoffNoun = typeof location !== "undefined" ? nounFromSearch(location.search) : null;
if (handoffNoun) {
  if (phraseInput) phraseInput.value = handoffNoun;
} else if (phraseInput && !phraseInput.value) {
  phraseInput.value = "abantu bakhanya";
}
run();

