/**
 * iQhoshambazo DOM wiring: round loop and score.
 * Grammar comes from core/ via logic.ts only.
 */
import { nextRound, checkAnswer, ruleSetStatus } from "./logic.ts";

const question = document.getElementById("question");
const answerForm = document.getElementById("answer-form");
const answerInput = document.getElementById("answer");
const feedback = document.getElementById("feedback");
const scoreEl = document.getElementById("score");
const banner = document.getElementById("rule-status");

const state = { round: null, right: 0, wrong: 0 };

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function showRound(round): void {
  state.round = round;
  if (question) {
    question.innerHTML =
      `Noun: <strong>${esc(round.noun)}</strong> (${esc(round.gloss)})<br>` +
      `<small>class ${esc(round.class)}, prefix ${esc(round.prefix)}</small>`;
  }
  if (feedback) feedback.innerHTML = "";
  if (answerInput) answerInput.value = "";
  if (answerInput) answerInput.focus();
}

function updateScore(): void {
  if (scoreEl) {
    scoreEl.textContent = `right ${state.right} / wrong ${state.wrong}`;
  }
}

if (banner) banner.textContent = ruleSetStatus();

if (answerForm && answerInput) {
  answerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const round = state.round;
    if (!round) return;
    const result = checkAnswer(round, answerInput.value);
    if (result.right) state.right += 1;
    else state.wrong += 1;
    updateScore();
    if (feedback) {
      feedback.innerHTML = result.right
        ? `<p class="right">Right!</p>`
        : `<p class="wrong">Not this one (draft rules: check this with a teacher).</p>`;
      feedback.innerHTML +=
        `<p>${esc(result.rule)}</p>` +
        (result.sourceUrl
          ? `<p>source: <a href="${esc(result.sourceUrl)}" target="_blank" rel="noopener">${esc(result.sourceUrl)}</a></p>`
          : `<p>no source (this rule should not exist)</p>`);
    }
    showRound(nextRound(Math.random(), round.noun));
  });
}

if (question && answerForm) {
  showRound(nextRound(Math.random()));
  updateScore();
}
