/**
 * uMlungisi DOM wiring. All grammar comes from core/ via logic.ts.
 */
import { analyse } from "./logic.ts";

const form = document.getElementById("check-form");
const nounInput = document.getElementById("noun");
const verbInput = document.getElementById("verb");
const out = document.getElementById("result");

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function value(el): string {
  return el && el.value ? el.value : "";
}

function render(report): void {
  if (!out) return;
  const cs = report.candidates
    .map(
      (c) =>
        `<li>class ${esc(c.class)} &rarr; subject concord <strong>${esc(c.subjectConcord)}</strong>` +
        (c.sourceUrl
          ? ` &middot; source: <a href="${esc(c.sourceUrl)}" target="_blank" rel="noopener">${esc(c.sourceUrl)}</a>`
          : " &middot; no source (this rule should not exist)")
    )
    .join("");
  const label =
    report.status === "match"
      ? "Possible match (draft rules, not a replacement for a teacher)"
      : report.status === "mismatch"
        ? "Mismatch (check this)"
        : "Unsure (v0 cannot judge this)";
  out.innerHTML = `
    <p class="status ${esc(report.status)}">${label}</p>
    <p>${esc(report.reason)}</p>
    ${cs ? `<ul class="candidates">${cs}</ul>` : `<p>No candidate class for "${esc(report.noun)}" by prefix.</p>`}
    <p class="meta">Rule set: ${esc(report.ruleStatus)}. Known gaps: ${esc(report.gaps)}</p>`;
}

if (form && nounInput && verbInput && out) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    render(analyse(value(nounInput), value(verbInput)));
  });
}
