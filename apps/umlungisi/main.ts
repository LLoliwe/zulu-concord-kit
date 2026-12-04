/**
 * uMlungisi: check a phrase, volt look.
 * Grammar comes from core/ via logic.ts, untouched. The verdict UI is a
 * plain two-chip lock: noun chip and concord chip join (green), break
 * apart (red), or stay dashed (unsure). No bead visuals.
 */
import { analysePhrase, nounFromSearch } from "./logic.ts";
import { classes, meta } from "../../core/index.ts";

const form = document.getElementById("check-form");
const phraseInput = document.getElementById("giant-phrase");
const stage = document.getElementById("stage");

function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function value(el) { return el && el.value ? el.value : ""; }

const verdictText = {
  match: "Zihlangana: they agree.",
  mismatch: "Awehlangani: they do not agree.",
  unsure: "Asiqiniseki: not sure yet.",
};

function classOfConcord(concord) {
  if (!concord) return null;
  const hit = classes.find((c) => c.subj1 === concord);
  return hit ? hit.class : null;
}

function sourceUrlOf(source) {
  const m = String(source || "").match(/https?:\/\/\S+/);
  return m ? m[0] : "";
}

function render(report) {
  if (!stage) return;
  const nounClass = report.candidates.length ? report.candidates[0].class : null;
  const verbClass = classOfConcord(report.concord);
  const st = report.status;

  const cs = report.candidates
    .map((c) => {
      const rule = classes.find((k) => k.class === c.class);
      return (
        "<li>" +
        '<span class="cls">class ' + esc(c.class) + (rule ? " · " + esc(rule.prefix_full) : "") + "</span>" +
        '<span class="form">' + esc(c.subjectConcord) + "-</span>" +
        (c.sourceUrl
          ? '<a class="src" href="' + esc(c.sourceUrl) + '" target="_blank" rel="noopener">source</a>'
          : '<span class="src">no source: this rule should not exist</span>') +
        "</li>"
      );
    })
    .join("");

  const url = sourceUrlOf(report.labelSource);
  const labelLine =
    '<p class="verdict-label">' + esc(report.label) +
    (url ? ': <a href="' + esc(url) + '" target="_blank" rel="noopener">rule source</a></p>' : ": no rule covers this</p>");

  stage.innerHTML =
    '<div class="vbanner ' + esc(st) + '"><div class="vword">' + esc(verdictText[st].split(":")[0]) + "</div>" +
    '<div class="vsub">' + esc(verdictText[st].split(": ")[1]) + "</div></div>" +
    '<div class="pair ' + esc(st) + '">' +
      '<div class="pchip"><span class="pk">noun</span><b>' + esc(report.noun || "?") + "</b>" +
      (nounClass ? '<span class="pc">class ' + esc(nounClass) + "</span>" : '<span class="pc">class unknown</span>') + "</div>" +
      '<div class="plink" aria-hidden="true">' + (st === "match" ? '<svg viewBox="0 0 48 24"><path d="M4 12h40M34 4l10 8-10 8" fill="none" stroke="currentColor" stroke-width="5"/></svg>' : st === "mismatch" ? '<svg viewBox="0 0 48 24"><path d="M8 4l14 8-14 8M26 4l14 8-14 8" fill="none" stroke="currentColor" stroke-width="5"/></svg>' : '<svg viewBox="0 0 48 24"><path d="M4 12h40" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="7 6"/></svg>') + "</div>" +
      '<div class="pchip"><span class="pk">you wrote</span><b>' + esc(report.concord || "?") + '-</b>' +
      (verbClass ? '<span class="pc">fits class ' + esc(verbClass) + "</span>" : '<span class="pc">no class takes it</span>') + "</div>" +
    "</div>" +
    '<dl class="reading">' +
      "<div><dt>noun</dt><dd>" + esc(report.noun || "?") + "</dd></div>" +
      "<div><dt>class</dt><dd>" + (report.candidates.length ? report.candidates.map((c) => esc(String(c.class))).join(", ") : "none by prefix") + "</dd></div>" +
      "<div><dt>rule says</dt><dd>" + (report.candidates.length ? report.candidates.map((c) => esc(c.subjectConcord) + "-").join(", ") : "?") + "</dd></div>" +
      "<div><dt>you wrote</dt><dd>" + esc(report.concord || "?") + (report.concord ? "-" : "") + "</dd></div>" +
      "<div><dt>result</dt><dd>" + esc(report.label) + "</dd></div>" +
    "</dl>" +
    labelLine +
    '<p class="verdict-sub">' + esc(report.reason) + "</p>" +
    (cs ? '<ul class="candidate-list">' + cs + "</ul>" : '<p class="verdict-sub">No candidate class for "' + esc(report.noun) + '" by prefix: unsure, not an error.</p>') +
    '<p class="source-note">Rule set: ' + esc(report.ruleStatus) + ". Known gaps: " + esc(report.gaps) + "</p>";
  stage.hidden = false;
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
  phraseInput.addEventListener("input", run);
}

const statusEl = document.getElementById("rule-status");
if (statusEl) statusEl.textContent = meta.status;

// Handoff from Hlanga: a ?noun= param prefills the noun, and only
// the noun. No verb is invented, nothing beyond the honest no-verb
// reading is auto-run.
const handoffNoun = typeof location !== "undefined" ? nounFromSearch(location.search) : null;
if (handoffNoun) {
  if (phraseInput) phraseInput.value = handoffNoun;
} else if (phraseInput && !phraseInput.value) {
  phraseInput.value = "abantu bakhanya";
}
run();
