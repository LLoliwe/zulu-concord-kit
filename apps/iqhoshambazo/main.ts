/**
 * Daily isiZulu: consumer habit app (private branch). Rule engine untouched:
 * rounds, chips, answers come from logic.ts.
 */
import { checkAnswer, seededRounds, seededChips, drillTypes, uiNorm, parseChallengeHash, allRounds, mulberry32 } from "./logic.ts";
import { forfeitFires } from "./forfeit.ts";
import { msg } from "./plural.ts";
import { validateHint, canCheck, commitAttempt, resumeOffer, packHash, judgeTurn, defaultProposal, stepCoffee, makeAttemptGate, NO_HINT, NOT_COVERED } from "./hint.ts";
import { srsReview, srsDue, srsNext, srsRecall, aiFlag, aiSwitchHtml } from "./srs.ts";

const TOTAL = 10;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const DISC = {
  cities: ["Durban", "Johannesburg", "Cape Town"],
  people: [{ n: "Thandi", i: "face_thandi.jpg" }, { n: "Ma", i: "face_ma.jpg" }, { n: "Sipho", i: "face_sipho.jpg" }, { n: "Bonga", i: "face_b24.jpg" }],
  items: [
    { id: "e1", k: "event", c: "Durban", d: "Sat 5 Dec", day: 5, t: "09:00", ttl: "Market morning: phrases for buying and haggling", host: "Nandi Khumalo", img: "scene_durban_stall.jpg", price: 0, going: 18, loc: "Durban, city level", about: "Practise the phrases you need at a market stall, with other learners. Bring a friend. Hosted by Nandi in her own words: come and say it badly, then say it again." },
    { id: "e2", k: "event", c: "Durban", d: "Sun 6 Dec", day: 6, t: "10:00", ttl: "Sunday isiZulu coffee circle", host: "Nandi Khumalo", img: "scene_gather.jpg", price: 60, going: 9, loc: "Durban, city level", about: "A small table, one hour, coffee and conversation at your level. Seats are limited to twelve." },
    { id: "e3", k: "event", c: "Durban", d: "Thu 10 Dec", day: 10, t: "18:00", ttl: "Words and football", host: "Sipho M.", img: "person_young_m1.jpg", price: 40, going: 22, loc: "Durban, city level", about: "Watch the match, learn the words people shout. Host-set price, shown before you pay." },
    { id: "t1", k: "tutor", c: "Durban", ttl: "Conversation practice, one to one", host: "Thandi N.", img: "person_young_w2.jpg", price: 180, unit: "per hour", ver: "Not verified yet" },
    { id: "t2", k: "tutor", c: "Johannesburg", ttl: "Beginner lessons for families", host: "Ma Z.", img: "person_w_trad.jpg", price: 150, unit: "per hour", ver: "Not verified yet" },
    { id: "b1", k: "biz", c: "Durban", ttl: "Kwa Gogo kitchen", host: "Nandi Khumalo", own: "Nandi Khumalo", vd: "2 Dec 2026", img: "scene_gather.jpg", cat: "Food", st: 2 },
    { id: "b2", k: "biz", c: "Durban", ttl: "Mama Ndlovu's baking", host: "Nandi Khumalo", own: "Nandi Khumalo", vd: "", img: "scene_durban_stall.jpg", cat: "Food", st: 1 }
  ],
  stLabel: ["Owner-declared Zulu-owned", "Papers sent, not yet seen", "Documents seen"]
};
const Q = new URLSearchParams(location.search);
const REVIEW = Q.get("review") === "1";
if (REVIEW) document.body.classList.add("rev");
const DEMO = REVIEW ? Q.get("demo") : null, SAMPLE = REVIEW && Q.get("hist") === "1";
const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
function applyTheme() { document.documentElement.dataset.theme = "dark"; }

/* ---- stored on this device ---- */
const HK = "zck-habit-v1";
const dkey = (d) => d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
function habit() { try { return JSON.parse(localStorage.getItem(HK)) || {}; } catch (e) { return {}; } }
function save(h) { try { localStorage.setItem(HK, JSON.stringify(h)); } catch (e) {} }
function patch(o) { const h = habit(); for (const k in o) h[k] = o[k]; save(h); }
function yday() { const y = new Date(); y.setDate(y.getDate() - 1); return dkey(y); }
function streakNow() { const h = habit(); if (h.last === dkey(new Date()) || h.last === yday()) return h.streak || 0; if (h.last === twoDaysAgo() && (h.freeze || 0) > 0) return h.streak || 0; return 0; }
function doneToday() { const h = habit(); return h.last === dkey(new Date()) ? h.todayScore : null; }
function level(xp) { return 1 + Math.floor((xp || 0) / 150); }
function record(score, points, daily, rightNouns, scoredN) {
  const h = habit(); const t = dkey(new Date()); let bonus = 0;
  if (scoredN) h.todayN = scoredN;
  if (h.last !== t) { if (h.last && !h.forfeitOffer && h.celebration_forfeit_enabled !== false && missedDays(h.last, t) >= (h.grace_b_free_miss === false ? 1 : 2)) h.forfeitOffer = "1"; h.streak = h.last === yday() ? (h.streak || 0) + 1 : 1; h.last = t; h.todayScore = score; h.days = (h.days || []).concat([t]).slice(-60); bonus = 20; }
  h.best = Math.max(h.best || 0, h.streak || 0); h.games = (h.games || 0) + 1; h.correct = (h.correct || 0) + score; h.top = Math.max(h.top || 0, score);
  const gain = points + bonus; h.xp = (h.xp || 0) + gain;
  h.xpd = h.xpd || {}; h.xpd[t] = (h.xpd[t] || 0) + gain;
  if (rightNouns && rightNouns.length) { const w = h.words || [], wm = h.wmeta || {}, tk = dkey(new Date()); for (const n2 of rightNouns) { if (w.indexOf(n2) < 0) w.push(n2); wm[n2] = tk; } h.words = w; h.wmeta = wm; }
  if ((h.streak || 0) > 0 && (h.streak || 0) % 7 === 0 && h.last === t && !h.fzToday) { h.freeze = Math.min((h.freeze || 0) + 1, 2); h.fzToday = t; }
  save(h); return { streak: h.streak, bonus };
}
function twoDaysAgo() { const y = new Date(); y.setDate(y.getDate() - 2); return dkey(y); }
function useFreeze() { const h = habit(); if ((h.freeze || 0) > 0 && h.last === twoDaysAgo()) { h.freeze -= 1; h.last = yday(); h.days = (h.days || []).concat([yday()]).slice(-60); save(h); return true; } return false; }
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], DAYN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
function weekDots() {
  const days = habit().days || [], now = new Date(), dow = (now.getDay() + 6) % 7, names = ["M", "T", "W", "T", "F", "S", "S"]; let out = "";
  for (let i = 0; i < 7; i++) { const d = new Date(now); d.setDate(now.getDate() - dow + i); const done = days.indexOf(dkey(d)) >= 0 || (i === dow && doneToday() !== null); out += "<div>" + names[i] + '<i class="' + (done ? "on " : (i === dow ? "today" : "")) + '"></i></div>'; }
  return '<div class="week">' + out + "</div>";
}
function monthGrid() {
  const days = habit().days || [], now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const first = (new Date(y, m, 1).getDay() + 6) % 7, len = new Date(y, m + 1, 0).getDate(); let out = "";
  for (let i = 0; i < first; i++) out += "<u></u>";
  for (let d = 1; d <= len; d++) out += '<u class="' + (days.indexOf(y + "-" + (m + 1) + "-" + d) >= 0 ? "on" : "") + (d === now.getDate() ? " today" : "") + '">' + d + "</u>";
  return '<div class="mh">' + MON[m] + " " + y + '</div><div class="month">' + out + "</div>";
}
/* ---- retention: levels, unlocks, daily content, collections ---- */
const UNLOCKS = [
  { l: 2, t: "Streak freeze", d: "One missed day, auto-saved. Earned, not bought." },
  { l: 3, t: "Scenes", d: "Real chats in isiZulu. Reply right, story moves on." },
  { l: 4, t: "Match marathon", d: "Harder matching runs in Practice." },
  { l: 5, t: "New face", d: "A new character for your profile." },
  { l: 6, t: "Meetup lines", d: "Phrases for a coffee meetup." },
];
function nextUnlock(xp) { const lv = level(xp); for (const u of UNLOCKS) if (u.l > lv) return Object.assign({ need: (u.l - 1) * 150 - xp }, u); return null; }
function unlocked(name) { const lv = level(habit().xp || 0); const u = UNLOCKS.find((x) => x.t === name); return u ? lv >= u.l : true; }
const PHRASES = [
  { l: 1, zu: "Sawubona", en: "Hello (to one person)" },
  { l: 2, zu: "Unjani?", en: "How are you?" },
  { l: 3, zu: "Ngiyabonga", en: "Thank you" },
  { l: 4, zu: "Ngicela usizo", en: "Please help me" },
  { l: 5, zu: "Kangaki?", en: "How much is it?" },
  { l: 6, zu: "Ngiyeza manje", en: "I am coming now" },
];
function todayPhrase() { const lv = level(habit().xp || 0); const c = PHRASES.filter((p) => p.l <= lv); return c[(dailySeed() % c.length + c.length) % c.length]; }
const PROVERBS = [
  { zu: "Umuntu ngumuntu ngabantu.", en: "A person is a person through other people.", c: "Widely documented proverb. Draft: not yet checked by a first-language speaker." },
  { zu: "Inkunzi isematholeni.", en: "The bull is among the calves: tomorrow's leaders are the young.", c: "Widely documented proverb. Draft: not yet checked by a first-language speaker." },
  { zu: "Izandla ziyagezana.", en: "Hands wash each other: people need each other.", c: "Widely documented proverb. Draft: not yet checked by a first-language speaker." },
];
function todayProverb() { return PROVERBS[dailySeed() % PROVERBS.length]; }
function wordOfDay() { const all = allRounds(); return all[dailySeed() % all.length]; }
function weekChart() {
  const h = habit(), xpd = h.xpd || {}, now = new Date(), dow = (now.getDay() + 6) % 7, target = 120;
  let out = "", maxv = target;
  const vals = [];
  for (let i = 0; i < 7; i++) { const d = new Date(now); d.setDate(now.getDate() - dow + i); const v = xpd[dkey(d)] || 0; vals.push(v); if (v > maxv) maxv = v; }
  const linePct = Math.round(target / maxv * 100);
  for (let i = 0; i < 7; i++) { const pct = Math.min(Math.round(vals[i] / maxv * 100), 84); let lp = pct + 4; if (Math.abs(lp - linePct) < 9) lp = pct >= linePct - 12 ? Math.max(linePct - 13, 6) : linePct + 9; out += '<div class="cb' + (i > dow ? " ahead" : "") + '"><em style="bottom:calc(' + lp + '%)">' + (vals[i] || "") + '</em><i style="height:' + Math.round(vals[i] / maxv * 100) + '%"></i><span>' + "MTWTFSS"[i] + "</span></div>"; }
  return '<div class="chart" style="height:140px"><div class="tgt" style="bottom:' + Math.round(target / maxv * 100) + '%"><b>GOAL ' + target + '</b></div>' + out + "</div>";
}
const BADGES = [
  { id: "first", n: "First round", has: (h) => (h.games || 0) >= 1 },
  { id: "week", n: "7-day streak", has: (h) => (h.best || 0) >= 7 },
  { id: "words50", n: "50 words", has: (h) => (h.words || []).length >= 50 },
  { id: "perfect", n: "Perfect 10", has: (h) => (h.top || 0) >= 10 },
  { id: "lvl5", n: "Level 5", has: (h) => level(h.xp || 0) >= 5 },
  { id: "scene", n: "First scene", has: (h) => (h.scenes || 0) >= 1 },
  { id: "hundred", n: "100 rounds", has: (h) => (h.games || 0) >= 100 },
  { id: "sharp", n: "1000 right", has: (h) => (h.correct || 0) >= 1000 },
];
const TRAIL = [
  ["Start", "The daily ten"], ["Streak freeze", "Saves one missed day"], ["Scenes", "Chats in isiZulu"],
  ["Match marathon", "Harder matching"], ["New face", "New profile character"], ["Meetup lines", "Phrases for today"],
  ["Level 7", "More soon"], ["Level 8", "More soon"],
];
function trailHtml(xp) {
  const lv = level(xp), items = [];
  for (let l = 1; l <= TRAIL.length; l++) {
    const st2 = l < lv ? "past" : l === lv ? "now" : "";
    const inner = l === lv ? '<span class="tnav">' + myFaceHtml() + "</span>" : l < lv ? "&#10003;" : String(l);
    items.push('<div class="tnode ' + st2 + '"><div class="tn">' + inner + '</div><div><div class="tt">' + TRAIL[l - 1][0] + '</div><div class="ts">' + TRAIL[l - 1][1] + (l > lv ? " · " + ((l - 1) * 150 - xp) + " XP to go" : "") + "</div></div></div>");
  }
  return '<div class="mh" style="margin-top:18px">Your path</div><div class="trail">' + items.join("") + "</div>";
}
function badgeSvg(on) { return '<svg viewBox="0 0 24 24" fill="' + (on ? "#101010" : "#444") + '"><path d="M12 1l3 5 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z"/></svg>'; }
function dailySeed() { const d = new Date(); return 1000000 + d.getFullYear() * 400 + (d.getMonth() + 1) * 31 + d.getDate(); }

/* ---- people: flat illustration, face reacts ---- */
const SKIN = ["#7a4325", "#5a2e18", "#9a6234", "#6b3a1f"];
function flame(c, w) { return '<svg class="flame" width="' + (w || 26) + '" height="' + (w ? w * 1.15 : 30) + '" viewBox="0 0 26 30" aria-hidden="true"><path d="M13 1c1 6 8 9 8 18a8 8 0 0 1-16 0c0-4 2-6 3-8 1 3 2 4 3 4 0-5-1-9 2-14z" fill="' + c + '"/></svg>'; }
function person(k, mood, cloth, crop) {
  k = ((k % 4) + 4) % 4; const sk = SKIN[k], cl = cloth || ["#101010", "#ffffff", "#101010", "#ffffff"][k];
  const sad = mood === "sad";
  const mouth = mood === "happy" ? '<path d="M-18 14 Q0 42 18 14 Z" fill="#fff" stroke="#2a1008" stroke-width="3.5" stroke-linejoin="round"/><path d="M-9 28 Q0 36 9 28" fill="#e0524a"/>'
    : sad ? '<path d="M-14 30 Q0 16 14 30" fill="none" stroke="#2a1008" stroke-width="4.5" stroke-linecap="round"/>'
    : '<path d="M-14 20 Q0 32 14 20" fill="none" stroke="#2a1008" stroke-width="4.5" stroke-linecap="round"/>';
  const brows = sad ? '<path d="M-28 -24 L-10 -31 M28 -24 L10 -31" stroke="#1a0a05" stroke-width="5" stroke-linecap="round"/>' : '<path d="M-29 -28 Q-19 -35 -9 -28 M29 -28 Q19 -35 9 -28" fill="none" stroke="#1a0a05" stroke-width="5" stroke-linecap="round"/>';
  let hair = "";
  if (k === 0) hair = '<circle cx="0" cy="-30" r="60" fill="#101010"/><ellipse cx="0" cy="4" rx="44" ry="51" fill="' + sk + '"/>';
  else if (k === 1) hair = '<path d="M-47 -6 C-52 -66 52 -66 47 -6 C34 -36 -34 -36 -47 -6 Z" fill="#101010"/>';
  else if (k === 2) hair = '<path d="M-49 -4 C-54 -84 54 -84 49 -4 L43 -24 C24 -42 -24 -42 -43 -24 Z" fill="#2F5BFF"/><path d="M-49 -27 H49" stroke="#2F5BFF" stroke-width="8"/>';
  else hair = '<path d="M-46 -8 C-48 -58 48 -58 46 -8 C30 -30 -30 -30 -46 -8Z" fill="#101010"/><path d="M-46 -20 C-60 -10 -58 30 -46 40" fill="none" stroke="#101010" stroke-width="9" stroke-linecap="round"/><path d="M46 -20 C60 -10 58 30 46 40" fill="none" stroke="#101010" stroke-width="9" stroke-linecap="round"/>';
  const vb = crop ? "-62 -78 124 134" : "-130 -90 260 300";
  const body = crop ? "" : '<path d="M-118 210 C-118 120 -70 96 0 96 C70 96 118 120 118 210 Z" fill="' + cl + '" stroke="#101010" stroke-width="4"/><path d="M-28 97 L0 128 L28 97" fill="' + sk + '"/><path d="M-30 96 L0 132 L30 96" fill="none" stroke="#101010" stroke-width="3"/>';
  return '<svg class="person" viewBox="' + vb + '" aria-hidden="true">' + body +
    '<rect x="-20" y="46" width="40" height="56" fill="' + sk + '"/><ellipse cx="0" cy="0" rx="43" ry="50" fill="' + sk + '"/>' +
    '<ellipse cx="-44" cy="6" rx="8" ry="12" fill="' + sk + '"/><ellipse cx="44" cy="6" rx="8" ry="12" fill="' + sk + '"/>' + hair +
    '<ellipse cx="-17" cy="-6" rx="5.5" ry="' + (sad ? 5 : 7.5) + '" fill="#1a0a05"/><ellipse cx="17" cy="-6" rx="5.5" ry="' + (sad ? 5 : 7.5) + '" fill="#1a0a05"/>' +
    '<circle cx="-15.5" cy="-8.5" r="2" fill="#fff"/><circle cx="18.5" cy="-8.5" r="2" fill="#fff"/>' +
    '<path d="M-4 4 Q0 12 6 8" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="3.5" stroke-linecap="round"/>' +
    '<ellipse cx="-30" cy="16" rx="8" ry="5" fill="rgba(255,120,90,.28)"/><ellipse cx="30" cy="16" rx="8" ry="5" fill="rgba(255,120,90,.28)"/>' +
    brows + '<g transform="translate(0,6)">' + mouth + "</g></svg>";
}
const PAL = [
  { hb: "#101010", ht: "#ffffff", bb: "#ffffff", bt: "#101010", cl: "#2F5BFF" },
  { hb: "#101010", ht: "#ffffff", bb: "#ffffff", bt: "#101010", cl: "#2F5BFF" },
  { hb: "#101010", ht: "#ffffff", bb: "#ffffff", bt: "#101010", cl: "#2F5BFF" },
];

/* ---- views ---- */
const VIEWS = ["home", "friends", "practice", "ranks", "me", "play", "end", "onb", "scene"];
const ZONES = { home: "street", friends: "market", practice: "stage", ranks: "pitch", me: "studio", play: "stage", end: "city", onb: "street", scene: "stage" };
function view(v) {
  document.body.dataset.zone = ZONES[v] || "street";
  if (v !== "me") { const sc9 = document.querySelector(".scue"); if (sc9) sc9.remove(); }
  for (const id of VIEWS) $(id).hidden = id !== v;
  const tabbed = ["home", "friends", "practice", "ranks", "me"].indexOf(v) >= 0;
  $("tabs").hidden = !tabbed;
  for (const t of document.querySelectorAll(".tab")) t.classList.toggle("on", t.dataset.t === v);
  const el = $(v); el.classList.remove("vin"); void el.offsetWidth; el.classList.add("vin");
  window.scrollTo(0, 0);
}
function soonSheet(name) {
  const old = document.getElementById("soon"); if (old) old.remove();
  const d = document.createElement("div"); d.id = "soon"; d.setAttribute("role", "status");
  d.textContent = name + " is coming soon. Not live yet.";
  document.body.appendChild(d); setTimeout(() => d.remove(), 3500);
}
function goTab(t) {
  if (!REVIEW) { for (const pt of document.querySelectorAll(".tab[data-t=friends], .tab[data-t=ranks]")) { pt.setAttribute("aria-disabled", "true"); pt.setAttribute("tabindex", "-1"); pt.classList.add("planned"); if (!pt.querySelector(".pl")) pt.insertAdjacentHTML("beforeend", '<em class="pl">Planned</em>'); } if (t === "friends" || t === "ranks") { soonSheet(t === "friends" ? "Friends" : "Versus"); return; } }
  if (t === "home") renderHome(); else if (t === "friends") renderFriends(); else if (t === "practice") renderPractice(); else if (t === "ranks") renderRanks(); else renderMe();
  if (REVIEW && (t === "home" || t === "friends")) nearEntry($(t));
  if (t === "practice") bandFor($("practice"), "p", "scene_soccer.jpg", "#19b36b", "DRILLS", "Ten words. Two minutes.");
  if (t === "me") bandFor($("me"), "m", "city_durban.jpg", "#0F1F66", "YOU", "Your words, your week.");
  view(t);
}
const MARK = '<svg class="mark" viewBox="0 0 44 24" aria-hidden="true"><rect x="2" y="4" width="24" height="16" rx="8" fill="none" stroke="#176249" stroke-width="6"/><rect x="18" y="4" width="24" height="16" rx="8" fill="none" stroke="currentColor" stroke-width="6"/></svg>';
const LOCKUP = MARK + '<span style="font-weight:700;letter-spacing:-.02em">Hlanga</span>';
const myAv = () => habit().av || 0;
const FACE_DIR = "faces/";
const FACES = ["face_you1.jpg", "face_you2.jpg", "face_you3.jpg", "face_you4.jpg"];
function faceImg(f, alt) { if (!f) return '<div class="fimg yph" aria-hidden="true">' + esc((alt || 'Y').slice(0, 1).toUpperCase()) + '</div>'; return '<img class="fimg" src="' + FACE_DIR + f + '" alt="' + (alt || "sample person") + '" loading="lazy" onerror="this.style.display=\'none\'" onload="this.classList.add(\'ld\')">'; }
function waveHtml() { return '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'; }
function playWave(btn, ms) { if (!btn) return; const w = btn.querySelector ? btn.querySelector(".wave") : null; if (!w) return; w.classList.add("play"); setTimeout(() => w.classList.remove("play"), ms || 1600); }
function ring(pct, size, stroke, label, sub) {
  const r = (size - stroke) / 2, c = (2 * Math.PI * r).toFixed(1), off = (2 * Math.PI * r * (1 - Math.min(1, Math.max(0, pct)))).toFixed(1), h = size / 2;
  return '<svg class="pring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true"><circle cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" stroke="var(--ringbg)" stroke-width="' + stroke + '"/><circle class="pringv" cx="' + h + '" cy="' + h + '" r="' + r + '" fill="none" stroke="var(--mag)" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + c + '" data-off="' + off + '" transform="rotate(-90 ' + h + ' ' + h + ')"/><text x="50%" y="47%" text-anchor="middle" class="pringt">' + label + '</text>' + (sub ? '<text x="50%" y="63%" text-anchor="middle" class="prings">' + sub + "</text>" : "") + "</svg>";
}
function animateRings(root) { for (const c of root.querySelectorAll(".pringv")) { const el = c; requestAnimationFrame(() => requestAnimationFrame(() => { el.style.strokeDashoffset = el.dataset.off; })); } }
function countUp(root) { for (const el of root.querySelectorAll("[data-cnt]")) { const tg = Number(el.dataset.cnt); if (Q.get("t") || REVIEW || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { el.textContent = String(tg); continue; } const t0 = performance.now(); const step = (tm) => { const k = Math.min(1, (tm - t0) / 900); el.textContent = String(Math.round(tg * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); } }
function closeSheet() { const b = $("bk"), s = $("bsheet"); if (b) b.remove(); if (s) s.remove(); }
function openSheet(html) {
  closeSheet();
  const bk = document.createElement("div"); bk.className = "bk"; bk.id = "bk";
  const sh = document.createElement("div"); sh.className = "bsheet"; sh.id = "bsheet"; sh.setAttribute("role", "dialog");
  sh.innerHTML = '<div class="bhandle"></div>' + html;
  document.body.appendChild(bk); document.body.appendChild(sh);
  requestAnimationFrame(() => requestAnimationFrame(() => { bk.classList.add("on"); sh.classList.add("on"); }));
  bk.addEventListener("click", closeSheet); buzz(8);
}
function wordSheet(w) {
  const r = allRounds().find((x) => x.noun === w);
  openSheet('<div class="bsw">' + esc(w) + "</div>" +
    (r ? '<div class="bsg">' + esc(r.gloss) + " \u00b7 takes " + esc(String(r.expected)) + "-</div>" : "") +
    '<div class="bmeta"><span>IN YOUR WORDS</span><span>' + ((habit().hard || {})[w] ? "back today" : "comes back in 3 days") + '</span></div>' +
    '<button class="listen" id="bslisten" type="button">LISTEN' + waveHtml() + "</button>" +
    '<button class="btn p" id="bsclose" type="button" style="margin-top:10px">CLOSE</button>');
  $("bsclose").addEventListener("click", closeSheet);
  if (window.speechSynthesis) $("bslisten").addEventListener("click", () => { sayZu(w, $("bslisten")); }); else $("bslisten").hidden = true;
}
function faceOf(x) { return x.img ? faceImg(x.img, x.n) : person(x.k, x.mood || "happy", null, true); }
function myFaceHtml() { const f = habit().face; return f ? '<img class="fimg" src="' + (f.indexOf("data:") === 0 ? f : FACE_DIR + f) + '" alt="you" onload="this.classList.add(\'ld\')">' : '<div class="fimg yph" aria-hidden="true">Y</div>'; }
function bubsHtml(list, say1, say2) {
  const pos = [{ l: 4, t: 58, w: 86 }, { l: 63, t: 20, w: 76 }, { l: 70, t: 128, w: 92 }];
  let out = '<div class="bubs photo" style="--bbimg:url(faces/hero_ma.jpg)">';
  list.forEach((p, i) => { const q = pos[i % pos.length]; out += '<div class="bub" data-bub="1" style="left:' + q.l + '%;top:' + q.t + 'px;width:' + q.w + 'px;height:' + q.w + 'px;animation-delay:' + (i * 0.45).toFixed(2) + 's"><div class="bubf">' + faceOf(p) + '</div>' + (p.st ? '<span class="st">' + p.st + "</span>" : "") + "</div>"; });
  if (say1) out += '<div class="bub say" style="left:36%;top:112px;animation-delay:.3s">' + say1 + "<i></i></div>";
  if (say2) out += '<div class="bub say" style="left:8%;top:6px;animation-delay:.9s">' + say2 + "<i></i></div>";
  return out + "</div>";
}
function crowdHtml(ks, more) { return '<div class="crowd">' + ks.map((k) => '<div class="cp">' + person(k, "happy", null, true) + "</div>").join("") + (more ? '<div class="cp more">+' + more + "</div>" : "") + "</div>"; }
const SAMPLEF = [{ n: "Sample A", s: 9, img: "face_thandi.jpg" }, { n: "Sample B", s: 7, img: "face_sipho.jpg" }, { n: "Sample C", s: 0, img: "face_ma.jpg" }];
const CWEEK = SAMPLE ? [{ n: "Thandi", d: [1, 0, 1, 1, 1, 0, 0] }, { n: "You", d: [1, 1, 1, 1, 1, 0, 0] }, { n: "Ayanda", d: [1, 1, 1, 0, 0, 0, 0] }, { n: "Bonga", d: [0, 0, 0, 1, 0, 0, 0] }] : [];

function wpath() {
  const h = habit(), xpd = h.xpd || {}, now = new Date(), dow = (now.getDay() + 6) % 7;
  let out = "";
  for (let i = 0; i < 7; i++) { const dd = new Date(now); dd.setDate(now.getDate() - dow + i); const v = xpd[dkey(dd)] || 0, fut = i > dow; out += '<div class="wp' + (v > 0 ? " on" : "") + (i === dow ? " today" : "") + (fut ? " fut" : "") + '" style="transform:translateY(' + (18 - i * 3) + 'px)"><b>' + (v || "") + '</b><span>' + "MTWTFSS"[i] + '</span></div>'; }
  return '<div class="wpath">' + out + '</div>';
}
function renderHome() {
  const st = streakNow(), d = new Date(), done = doneToday(), xp = habit().xp || 0;
  const ph = todayPhrase(), wd = wordOfDay(), pv = todayProverb(), atRisk = done === null && st > 0;
  const wn = (habit().words || []).length, hard = hardList();
  const wchips = hard.length ? hard.slice(0, 3) : (SAMPLE ? ["umuntu", "iqanda", "isicebi"] : []);
  const wex = (function(){ const hit = PHRASES.filter((x) => x.l <= level(xp)).find((x) => x.zu.toLowerCase().indexOf(String(wd.noun).toLowerCase()) >= 0); return hit ? "<b>" + esc(hit.zu) + "</b> \u00b7 " + esc(hit.en) : "<b>" + esc(wd.noun) + "</b>, out loud, three times"; })();
  const cset = [{ img: "face_thandi.jpg", n: "Thandi" }, { img: "face_sipho.jpg", n: "Bonga" }, { img: "face_gogo.jpg", n: "Ayanda" }];
  const burst = '<span class="burst">' + [[8, 20, "#2F5BFF"], [20, 68, "#176249"], [34, 30, "#19b36b"], [46, 74, "#0F1F66"], [58, 22, "#4B73FF"], [66, 60, "#2F5BFF"], [12, 52, "#0F1F66"], [40, 48, "#176249"], [26, 14, "#19b36b"], [52, 44, "#4B73FF"]].map((c) => '<i style="left:' + c[0] + '%;top:' + c[1] + '%;--c:' + c[2] + '"></i>').join("") + '</span>';
  const hn = habit().todayN || 10;
  $("home").innerHTML = '<div class="hzbar"><span class="hhword">' + LOCKUP + '</span><span class="hhpill">' + (st > 0 ? "Streak " + st + " \u00b7 " : "") + "Level " + level(xp) + '</span></div>' +
    '<section class="hm-hero" id="pcard"><p class="hm-date">' + DAYN[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()] + '</p><h1>' + (done === null ? "Today\u2019s ten" : "Done for today") + '</h1><p class="hm-sub">' + (done === null ? "Ten isiZulu words." : "You got " + done + " of " + hn + " first try. Back tomorrow with a new ten.") + '</p><button class="start" id="startd" type="button">' + (done === null ? "Start" : "Practice") + '</button></section>' +
    '<dl class="ledger hm-ledger">' +
    '<div><dt>Streak</dt><dd>' + (st > 0 ? st + " " + (st === 1 ? "day" : "days") + "" : "Starts with your first ten") + '</dd></div>' +
    '<div><dt>Words kept</dt><dd>' + wn + '</dd></div>' +
    '<div><dt>XP</dt><dd>' + xp + ' \u00b7 level ' + level(xp) + '</dd></div>' +
    '</dl>' +
    '<section class="hm-week"><h2>This week</h2>' + weekDots() + '</section>' +
    '<section class="hm-wod"><h2>Word of the day</h2><p>' + wex + '</p></section>' +
    (hard.length ? '<p class="hm-due"><button class="linkbtn" type="button" data-go="practice">' + hard.length + ' hard word' + (hard.length > 1 ? "s" : "") + ' due today</button></p>' : "") +
    '<div class="pagefoot">Hlanga \u00b7 free isiZulu drill, ten a day \u00b7 on this device until you sign in</div>';
  $("startd").addEventListener("click", () => { if (done === null) { const pc = $("pcard"); begin(dailySeed(), "daily"); flyTo(pc, document.querySelector("#hero .lcard")); } else goTab("practice"); });
  if ($("sitgo")) $("sitgo").addEventListener("click", () => { sceneNext = true; begin(dailySeed(), "daily"); });
  for (const b of $("home").querySelectorAll("[data-bub]")) b.addEventListener("click", () => goTab("friends"));
  if ($("meet")) $("meet").addEventListener("click", () => goTab("friends"));
  for (const bg of $("home").querySelectorAll("[data-go]")) bg.addEventListener("click", () => goTab(bg.dataset.go));
  if ($("mission")) $("mission").addEventListener("click", () => { patch({ mission: dkey(new Date()) }); record(0, 10, false, []); buzz(18); renderHome(); });
  animateRings($("home"));
  if ($("secgo")) $("secgo").addEventListener("click", () => { buzz(8); renderAuth("2fa"); });
}
function flyTo(fromEl, toEl) {
  try {
    if (!fromEl || !toEl) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const a = fromEl.getBoundingClientRect(); if (!a.width) return;
    const b = toEl.getBoundingClientRect(); if (!b.width) return;
    const c = fromEl.cloneNode(true); c.removeAttribute("id");
    c.style.cssText += ";position:fixed;left:" + a.left + "px;top:" + a.top + "px;width:" + a.width + "px;height:" + a.height + "px;margin:0;z-index:55;pointer-events:none;transform-origin:top left";
    document.body.appendChild(c);
    const dx = b.left - a.left, dy = b.top - a.top, sx = b.width / a.width, sy = b.height / a.height;
    const anim = c.animate([{ transform: "translate(0px,0px) scale(1,1)", opacity: 1 }, { transform: "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")", opacity: 0.92 }], { duration: 460, easing: "cubic-bezier(.32,.72,0,1)", fill: "forwards" });
    toEl.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
    anim.onfinish = () => c.remove();
  } catch (e) {}
}
function link() { return location.origin + location.pathname + "#c=" + dailySeed(); }
function shareText(t, u) { if (navigator.share) navigator.share(Object.assign({}, { title: "Daily isiZulu" }, { text: t }, { url: u })).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(t + " " + u); }
function renderFriends() {
  const CIRCLE = [{ img: "face_thandi.jpg", n: "Thandi", sh: 4, act: "played today", on: 1, btn: "SAY WELL DONE" }, { img: "face_gogo.jpg", n: "Ayanda", sh: 3, act: "yet to play today", on: 0, btn: "NUDGE" }, { img: "face_sipho.jpg", n: "Bonga", sh: 2, act: "played Thursday", on: 0, btn: "SAY HEY" }];
  const FEEDX = [
    { n: "Thandi", t: "learned umuntu today", chips: ["4 shared words", "new this week"], btn: "SAY WELL DONE" },
    { n: "Bonga", t: "kept a scene alive 5 replies with Ayanda", chips: ["2 shared words"], btn: "PLAY TODAY\u2019S TEN" },
  ];
  const SCOREX = [{ n: "Thandi", t: "scored 4/10 on today\u2019s ten", chips: ["4 shared words"], btn: "PLAY TODAY\u2019S TEN" }];
  const ranked = habit().ranks === 1;
  $("friends").innerHTML =
    '<div class="fhero"><img src="faces/scene_durban_stall.jpg" alt="a market stall with beadwork in Durban (sample photo)"><span class="fcap">SAMPLE SCENE \u00b7 Durban, South Africa</span></div>' +
    '<div class="fhz"><div class="fhzin"><span class="hhword">' + LOCKUP + '</span><h1>Friends</h1><p class="fsub">People you learn with. Planned, not live yet.</p></div></div>' +
    (SAMPLE ? '<div class="mh">Your bubble <span class="tag">SAMPLE</span></div><div class="bubs" role="list" aria-label="People you share words with, bigger bubble means more shared words">' + CIRCLE.map((c, i) => { const sz = 58 + Math.min(c.sh, 8) * 9; return '<div class="bub b' + (i % 4) + '" role="listitem" style="width:' + sz + 'px;height:' + sz + 'px"><div class="bf">' + faceImg(c.img, c.n) + '</div><span>' + c.n + '</span></div>'; }).join("") + '</div><div class="fine">Bigger bubble, more shared words. Not a ranking.</div>' : "") +
    (SAMPLE ? '<div class="mh">Faces of the market <span class="tag">SAMPLE</span></div><div class="fstrip" role="list">' + [["person_young_w1.jpg","Thando","Joburg"],["person_elder_m2.jpg","Baba Dlamini","Durban"],["person_young_m2.jpg","Lwazi","Soweto"],["person_w_trad.jpg","Gogo Zulu","Durban"],["person_mid_m.jpg","Mandla","Cape Town"]].map((x, i) => '<div class="fs fs' + i + '" role="listitem"><img src="faces/' + x[0] + '" alt=""><span>' + x[1] + '<small>' + x[2] + '</small></span></div>').join("") + '</div><div class="fine">STOCK PHOTO \u00b7 SAMPLE. Models in stock photos, not app users. Names are made up.</div>' : "") +
    '<div class="mh">Your circle' + (SAMPLE ? ' <span class="tag">SAMPLE</span>' : "") + "</div>" +
    (SAMPLE ? '<div class="fgrid">' + CIRCLE.map((c) => { const wk = CWEEK.find((g) => g.n === c.n); return '<div class="pc"><div class="pc-top"><div class="pf play">' + faceImg(c.img, c.n) + '</div><div class="pc-n">' + c.n + '<small>' + c.sh + ' shared word' + msg.sharedWord(c.sh) + '</small></div><span class="pc-st' + (c.on ? " on" : "") + '">' + c.act + '</span></div>' + (wk ? '<div class="pc-week">' + wk.d.map((x) => '<i' + (x ? ' class="on"' : "") + '></i>').join("") + '</div>' : "") + '<button class="btn s" data-nudge="' + esc(c.n) + '" type="button">' + c.btn + '</button></div>'; }).join("") + '<div class="pc invite" id="inv2"><b>+</b><span>Invite \u00b7 one away</span></div></div>'
      : emptyState(ICO_PERSON, "No one here yet", "Share your link: when someone plays today\u2019s ten, they join your circle.", '<button class="btn p" id="inv2" type="button" style="margin-top:12px">INVITE YOUR FIRST PERSON</button>')) +
    (SAMPLE ? '<div class="picnote">Stock photos of models, not Hlanga users.</div>' : "") +
    '<div class="bento" style="padding:2px 14px 4px">' +
    (SAMPLE ? '<section class="bt" style="grid-column:span 6"><span class="bt-kick"><i style="--k:#0F1F66"></i>This week\u2019s circle goal <span class="tag">SAMPLE</span></span><div style="font-weight:700;font-size:13.5px;margin-top:8px;color:var(--fg)">Goal: each person plays on 5 days this week. 3 of 4 people are on track.</div><div class="goalbar"><i style="width:75%"></i></div></section>' : "") +
    (SAMPLE ? '<section class="bt" style="grid-column:span 6"><span class="bt-kick"><i style="--k:#2F5BFF"></i>Shared words <span class="tag">SAMPLE</span></span><div class="cons" style="margin-top:10px;margin-bottom:0">' + [{ w: "umuntu", s: 21, l: 8, t: 8, r: -4 }, { w: "iqanda", s: 14, l: 60, t: 4, r: 3 }, { w: "abantu", s: 16, l: 32, t: 36, r: -2 }, { w: "isicebi", s: 13, l: 68, t: 44, r: 4 }, { w: "izinja", s: 14, l: 10, t: 62, r: -5 }, { w: "ukukhanya", s: 12, l: 48, t: 70, r: 2 }].map((c) => '<span style="left:' + c.l + "%;top:" + c.t + "%;font-size:" + c.s + "px;transform:rotate(" + c.r + 'deg)">' + c.w + "</span>").join("") + [{ l: 28, t: 20 }, { l: 52, t: 56 }, { l: 80, t: 22 }, { l: 38, t: 78 }, { l: 90, t: 62 }].map((d) => '<i style="left:' + d.l + "%;top:" + d.t + '%"></i>').join("") + '</div><div class="bt-sub" style="margin-top:8px">Words you and your circle both kept. Bigger = more of you keep it.</div></section>' : "") +
    '<div class="mh" style="grid-column:span 6;margin-top:4px">Today in your circle' + (SAMPLE ? ' <span class="tag">SAMPLE</span>' : "") + "</div>" +
    (SAMPLE ? (ranked ? SCOREX.concat(FEEDX) : FEEDX).map((f) => '<section class="bt ftick" style="grid-column:span 6"><div class="qbody" style="margin-top:0"><b>' + f.n + "</b> " + f.t + "<br>" + f.chips.map((c) => '<span class="chip2">' + c + "</span>").join("") + (f.btn ? '<button class="btn" data-play="1" type="button" style="margin-top:10px">' + f.btn + "</button>" : "") + "</div></section>").join("")
      : '<div style="grid-column:span 6">' + emptyState(ICO_CHAT, "Nothing here yet", "Activity from your circle shows up here. No scores unless everyone joins Versus.") + '</div>') +
    '<div class="mh" style="grid-column:span 6">Groups' + (SAMPLE ? ' <span class="tag">SAMPLE</span>' : "") + "</div>" +
    (SAMPLE ?
      '<section class="bt pcard fstall" style="grid-column:span 6;padding:0"><div class="pimg"><img src="faces/scene_gather.jpg" alt="people sharing a meal (sample photo)">' + (SAMPLE ? '<span class=\'tag ptag\'>SAMPLE</span>' : '') + '</div><div class="pbody"><b>Family circle</b> \u00b7 4 members<br><span class="chip2">2 of 4 played today</span><span class="chip2">word of the week: ubuntu</span></div></section>' +
      '<section class="bt" style="grid-column:span 6"><b style="color:var(--mag)">Work isiZulu</b> \u00b7 6 members<br>Phrase of the week: <b>Kangaki?</b> (How much is it?) \u00b7 5 of 6 said it to someone this week.</section>'
      : '<div style="grid-column:span 6">' + emptyState(ICO_CIRCLES, "Groups will live here", "A family circle, a work group, a class.") + '</div>') +
    '</div>' +
    '<div class="pagefoot">Your circle is invite-only \u00b7 nothing public, no global board</div>';
  if ($("inv")) $("inv").addEventListener("click", () => shareText("Learn isiZulu with me: today\u2019s ten is live, let\u2019s compare after.", link()));
  if ($("inv2")) $("inv2").addEventListener("click", () => shareText("Learn isiZulu with me: today\u2019s ten is live, let\u2019s compare after.", link()));
  for (const b of $("friends").querySelectorAll("[data-nudge]")) b.addEventListener("click", () => { const nm = b.dataset.nudge; shareText(nm === "Ayanda" ? "Today\u2019s ten is live - want to do it together tonight?" : nm === "Thandi" ? "Well done on today\u2019s ten!" : "Hey! Today\u2019s ten takes two minutes.", link()); b.textContent = "SENT"; });
  for (const b of $("friends").querySelectorAll("[data-play]")) b.addEventListener("click", () => begin(dailySeed(), "daily"));
}
function renderPractice() {
  const h = habit(), hardN = Object.keys(h.hard || {}).length, scn = unlocked("Scenes"), scnNeed = Math.max(0, 2 * 150 - (h.xp || 0));
  const reco = hardN > 0
    ? { m: "build", t: "Build it", why: hardN + msg.hardIs(hardN) + " due for spacing. It comes back just before you forget it." }
    : scn ? { m: "scene", t: "Today\u2019s scene", why: "Real replies with " + SCENE_CHARS[dailySeed() % SCENE_CHARS.length].n + ". Words you use stick." }
    : { m: "pick", t: "Pick the start", why: "Ten words, two minutes. The daily habit, sharpened." };
  const recoName = { scene: "Today\u2019s scene", pick: "Pick the start", build: "Build it", match: "Match" };
  const MART = {
    scene: '<u class="mb l"></u><u class="mb r"></u><u class="mb l s"></u>',
    pick: '<u class="mo"></u><u class="mo on"></u><u class="mo"></u><u class="mo"></u>',
    build: '<u class="ms"></u><u class="ms f"></u><u class="mtl"></u><u class="mtl"></u>',
    match: '<u class="mp a"></u><u class="mp b"></u><u class="mln"></u>',
    check: '<u class="mty"></u><u class="mcar"></u>',
  };
  const skipRow = (mm) => mm === reco.m;
  const PIMG = { scene: "person_young_w1.jpg", pick: "person_young_m2.jpg", build: "person_mid_m.jpg", match: "person_elder_m1.jpg", check: "person_w_trad.jpg" };
  const row = (mm, ic, t, s, state) => '<button class="mode mtile ph' + (state ? " " + state : "") + '" data-m="' + mm + '" type="button"><div class="mart ma-' + mm + '" aria-hidden="true"><img src="faces/' + PIMG[mm] + '" alt=""><em class="stk">STOCK PHOTO \u00b7 SAMPLE</em></div><i>' + ic + '</i><b>' + t + '</b><span>' + s + '</span>' + (state === "reco2" ? '<em class="rchip">PICK FOR YOU</em>' : "") + (state === "locked" ? '<em class="rchip lk">LOCKED</em>' : "") + '</button>';
  $("practice").innerHTML = '<div class="big" style="font-size:40px;line-height:1.05;margin:18px 0 6px">Practice</div><p style="margin:0 0 16px;color:var(--px-mute,#555)">Pick a drill. Ten words, two minutes.</p>' +
    '<div class="bento pgrid"><section class="bt bt-reco"><span class="bt-kick"><i style="--k:#2F5BFF"></i>Recommended now</span><h3>' + reco.t + '</h3><p>' + reco.why + '</p><button class="start" id="recogo" type="button">START \u00b7 ' + reco.t.toUpperCase() + '</button></section>' +
    (hardN ? '<section class="bt bt-hard"><span class="bt-kick"><i style="--k:#2448D6"></i>Repair bench</span><b>' + hardN + '</b><span class="bth-s">hard word' + msg.hardS(hardN) + ' on the bench \u00b7 build ' + (hardN === 1 ? "it" : "them") + ' to clear</span><div class="bw">' + Object.keys(h.hard || {}).slice(0, 3).map((w) => "<span>" + esc(w) + "</span>").join("") + '</div></section>' : '<section class="bt bt-hard"><span class="bt-kick"><i style="--k:#19b36b"></i>Repair bench</span><b>0</b><span class="bth-s">nothing due \u00b7 clean bench</span></section>') +
    (skipRow("scene") ? "" : row("scene", scn ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 3h20v13H8l-6 5z"/></svg>' : '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M12 3a5 5 0 0 0-5 5v2H5v11h14V10h-2V8a5 5 0 0 0-5-5zm-3 7V8a3 3 0 1 1 6 0v2H9z"/></svg>', recoName.scene, scn ? "Chat with " + SCENE_CHARS[dailySeed() % SCENE_CHARS.length].n + ", keep it going" : "Level 3 \u00b7 " + scnNeed + " XP to go", scn ? (reco.m === "scene" ? "reco2" : "") : "locked")) +
    (skipRow("pick") ? "" : row("pick", "A", recoName.pick, "Ten words, four choices", reco.m === "pick" ? "reco2" : "")) +
    (skipRow("build") ? "" : row("build", "B", recoName.build, "Tap letters to spell the start", reco.m === "build" ? "reco2" : "")) +
    row("match", "M", recoName.match, "Pair four words with their start", "") +
    row("check", "?", "Check a phrase", "Type a phrase, see if it agrees", "") +
    '<section class="bt" style="grid-column:span 6"><span class="bt-kick"><i style="--k:#19b36b"></i>How a hard word comes back</span><div class="sppath"><div class="sp"><b>Miss</b><small>back tomorrow</small></div><em></em><div class="sp"><b>Keep</b><small>back in 3 days</small></div><em></em><div class="sp on"><b>Kept</b><small>in your words</small></div></div><div class="bt-sub">Spacing rule, same for every word. Nothing here is a score.</div></section></div>' +
    '<div style="margin-top:6px;font-weight:700;font-size:13px">Listening drills need licensed audio. Not included yet.</div>';
  renderCoffee($("practice"));
  const launch = (mm) => { if (mm === "check") location.href = "../umlungisi/index.html"; else if (mm === "scene") { if (unlocked("Scenes") || SAMPLE) beginScene(true); } else if (mm === "match") beginMatch(); else begin(1 + Math.floor(Math.random() * 2147483000), mm); };
  $("recogo").addEventListener("click", () => { buzz(8); launch(reco.m); });
  for (const b of $("practice").querySelectorAll(".mode")) b.addEventListener("click", () => {
    const m = b.dataset.m; if (m === "check") location.href = "../umlungisi/index.html"; else if (m === "scene") { if (unlocked("Scenes") || SAMPLE) beginScene(true); else { b.querySelector("span").textContent = "Reach level 3 to unlock scenes. " + scnNeed + " XP to go."; } } else if (m === "match") beginMatch(); else begin(1 + Math.floor(Math.random() * 2147483000), m);
  });
}
function renderRanks() {
  const vhead = '<div class="fhero vpitch"><img src="faces/city_jhb.jpg" alt="Johannesburg skyline at twilight (sample photo)"><span class="fcap">SAMPLE SCENE \u00b7 Johannesburg, South Africa</span></div>' +
    '<div class="fhz"><div class="fhzin"><span class="hhword">' + LOCKUP + '</span><h1>Versus</h1><p class="fsub">Optional friendly races. Planned, not live yet.</p></div></div>';
  if (habit().ranks !== 1) {
    $("ranks").innerHTML = vhead +
      '<div class="feed"><b>Opt-in only.</b><br>Friendly competition with people who choose to join. Nothing public, no global board.</div>' +
      '<div class="li"><span class="n">1</span><div class="t">Same ten, same day<small>Everyone plays today\u2019s ten. Nothing extra to do.</small></div></div>' +
      '<div class="li"><span class="n">2</span><div class="t">Scores stay in the circle<small>Only people you invited see them. Leave any time.</small></div></div>' +
      '<div class="li"><span class="n">3</span><div class="t">Missing a day is fine<small>No penalties, no shame rows. Come back when you can.</small></div></div>' +

      '<button class="btn" id="joinr" type="button" style="margin-top:14px">JOIN FRIENDLY RANKS</button>' +
      '<button class="btn" id="nor" type="button" style="min-height:44px;box-shadow:none;border-color:transparent;color:var(--mut)">NOT FOR ME</button>';
    $("joinr").addEventListener("click", () => { patch({ ranks: 1 }); renderRanks(); });
    $("nor").addEventListener("click", () => goTab("home"));
    return;
  }
  const xp = habit().xp || 0;
  const rows = [Object.assign({ n: "You", you: 1 }, { x: xp })].concat(SAMPLE ? [{ n: "Thandi", x: 410, img: "face_thandi.jpg" }, { n: "Ayanda", x: 180, img: "face_gogo.jpg" }, { n: "Bonga", x: 95, img: "face_sipho.jpg" }] : []);
  rows.sort((a, b) => b.x - a.x);
  const podSrc = rows.slice(0, 3), rest = rows.slice(3), podOrder = [podSrc[1], podSrc[0], podSrc[2]].filter(Boolean), podCls = ["second", "first", "third"];
  const youIdx = rows.findIndex((r) => r.you), above = youIdx > 0 ? rows[youIdx - 1] : null, gap = above ? above.x - xp : 0;
  const chaseH = (above && gap > 0) ? '<div class="mh">The chase' + (SAMPLE ? ' <span class="tag">SAMPLE</span>' : "") + '</div><div class="chase"><div class="ch-end"><div class="pa">' + faceImg(above.img, above.n) + '</div><b>' + esc(above.n) + '</b></div><div class="ch-bar"><i style="--pos:' + Math.max(8, 50 - Math.min(38, Math.round(gap / above.x * 100))) + '%"></i></div><div class="ch-end you"><div class="pa">' + myFaceHtml() + '</div><b>You</b></div></div><div class="picnote" style="margin-top:6px">' + gap + ' XP behind ' + esc(above.n) + ' \u00b7 one sharp ten closes it.</div>' : "";
  const tableH = SAMPLE ? '<div class="mh">Tonight\u2019s table <span class="tag">SAMPLE</span></div><div class="vtable"><div class="vt-side"><div class="pa">' + faceImg("face_thandi.jpg", "Thandi") + '</div><b>Thandi</b><div class="vt-sc">4<small>/10</small></div><span class="vt-cap">first try \u00b7 played today</span></div><div class="vt-vs">VS</div><div class="vt-side you"><div class="pa">' + myFaceHtml() + '</div><b>You</b><div class="vt-sc">7<small>/9</small></div><span class="vt-cap">first try \u00b7 1 review, no points</span></div></div><div class="picnote" style="margin-top:6px">Same ten for both seats tonight. Review rounds don\u2019t score, so totals can differ. You take today.</div>' : "";
  $("ranks").innerHTML = vhead +
    '<h1 style="font-size:30px;margin-top:18px">This week' + (SAMPLE ? ' <span class="tag">SAMPLE</span>' : "") + '</h1>' +
    chaseH + tableH +
    (podOrder.length >= 3 ? '<div class="podium">' + podOrder.map((r, i) => '<div class="pod ' + podCls[i] + '"><div class="pa">' + (podCls[i] === "first" ? '<span class="crown">' + flame("var(--mag2)", 22) + "</span>" : "") + (r.you ? myFaceHtml() : faceImg(r.img, r.n)) + '</div><div class="pn">' + esc(r.n) + '</div><div class="pv"><span data-cnt="' + r.x + '">' + r.x + '</span> XP \u00b7 L' + level(r.x) + '</div><div class="pstep">' + (podCls[i] === "first" ? "1" : podCls[i] === "second" ? "2" : "3") + '</div></div>').join("") + "</div>" : "") +
    (SAMPLE ? '<div class="mh">Week grid <span class="tag">SAMPLE</span></div><div class="wgrid"><div class="wgrow wgh"><span></span>' + "MTWTFSS".split("").map((d) => '<i>' + d + '</i>').join("") + '</div>' + CWEEK.map((g) => '<div class="wgrow"><span>' + esc(g.n) + '</span>' + g.d.map((x, di) => '<i class="' + (x ? "on" : (di >= 5 ? "" : "tod")) + '"></i>').join("") + '</div>').join("") + '</div><div class="picnote" style="margin-top:6px">A filled cell is a played day. Empty is fine: no shame rows here.</div>' : "") +
    '<div class="list">' +
    (podOrder.length >= 3 ? rest : rows).map((r, i) => '<div class="li' + (r.you ? " you" : "") + '"><span class="n">' + (podOrder.length >= 3 ? i + 4 : i + 1) + '</span><div class="a">' + (r.you ? myFaceHtml() : faceImg(r.img, r.n)) + '</div><div class="t">' + r.n + "<small>Level " + level(r.x) + '</small></div><div class="sc">' + r.x + "</div></div>").join("") + "</div>" +
    '' + (SAMPLE ? '<div class="picnote" style="text-align:left">Stock photos of models, not Hlanga users.</div>' : "") +
    (SAMPLE ? "" : '<p style="color:#888;font-size:13px;margin-top:16px">Invite friends to see a real ranking. XP is points plus a daily bonus.</p>');
  countUp($("ranks"));
}
/* ---- v8.0: the recap story. Full-screen beats, one idea each. Motion is driven by IN (xp, streak, correct, total) so a Rive state machine can take over the same inputs later. ---- */
function recapData(rec, score, tot, points, words) {
  const h = habit(), xpd = h.xpd || {}, now = new Date(), dow = (now.getDay() + 6) % 7, wk = [];
  for (let i = 0; i < 7; i++) { const dd = new Date(now); dd.setDate(now.getDate() - dow + i); wk.push((xpd[dkey(dd)] || 0) > 0 ? 1 : 0); }
  const dxp = []; for (let i = 0; i < 7; i++) { const dd = new Date(now); dd.setDate(now.getDate() - dow + i); dxp.push(xpd[dkey(dd)] || 0); }
  const wm = h.wmeta || {}, hd = h.hard || {};
  return { streak: rec.streak, correct: score, total: tot, points: points, bonus: rec.bonus || 0, xp: h.xp || 0, words: words, week: wk, dayXp: dxp, wordRows: words.map((w) => ({ w: w, f: wm[w] || "today", r: hd[w] ? 0 : 1, n: hd[w] ? "back today" : "in 3 days" })) };
}
const RECAP_SAMPLE = { sample: true, streak: 5, correct: 7, total: 9, points: 70, bonus: 20, xp: 340, words: ["isicebi", "umuntu", "amaqanda", "iqanda", "abantu", "ukukhanya", "izinja", "izicebi"], week: [1, 1, 1, 1, 1, 0, 0], dayXp: [50, 60, 60, 80, 90, 0, 0], wordRows: [{ w: "isicebi", f: "Mon 30 Nov", r: 3 }, { w: "umuntu", f: "Mon 30 Nov", r: 4 }, { w: "amaqanda", f: "Tue 1 Dec", r: 2 }, { w: "iqanda", f: "Tue 1 Dec", r: 2 }, { w: "abantu", f: "Wed 2 Dec", r: 2 }, { w: "ukukhanya", f: "Wed 2 Dec", r: 1 }, { w: "izinja", f: "Thu 3 Dec", r: 1 }, { w: "izicebi", f: "Fri 4 Dec", r: 1 }].map((x) => ({ w: x.w, f: x.f, r: x.r, n: "Mon 7 Dec" })) };
RECAP_SAMPLE.music = { streams: 212, artists: [{ n: "Zodwa Mkhize Choir", p: 41 }, { n: "Lindiwe Ndaba", p: 33 }, { n: "Themba and the Brass", p: 27 }, { n: "Sipho Dube", p: 19 }, { n: "Ntombi Zulu Trio", p: 12 }, { n: "DJ Mazi", p: 6 }], songs: [{ t: "Sawubona Sunrise", a: "Zodwa Mkhize Choir", p: 27 }, { t: "Umoya Wami", a: "Lindiwe Ndaba", p: 21 }, { t: "Ngiyabonga Baba", a: "Themba and the Brass", p: 18 }], missed: [{ t: "Sunday isiZulu coffee circle", w: "Sun 29 Nov, 10:00" }, { t: "Words and football", w: "Thu 3 Dec, 18:00" }] };
const spotUrl = (n) => "https://open.spotify.com/search/" + encodeURIComponent(n);
function storyCount(el, to, ms) {
  const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still) { el.textContent = String(to); return; }
  const t0 = performance.now(); const step = (tm) => { const k = Math.min(1, (tm - t0) / ms); el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1 && el.isConnected) requestAnimationFrame(step); }; el.textContent = "0"; requestAnimationFrame(step);
}
function drawCardSq(d) {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1080; const x = c.getContext("2d");
  x.fillStyle = "#2F5BFF"; x.fillRect(0, 0, 1080, 1080); x.strokeStyle = "rgba(255,255,255,.22)"; x.lineWidth = 3; for (let r = 60; r < 1100; r += 52) { x.beginPath(); x.ellipse(780, 300, r * 1.2, r * .8, 0, 0, 6.2832); x.stroke(); }
  x.fillStyle = "#fff"; x.textAlign = "left"; x.font = "800 48px 'Instrument Sans', sans-serif"; x.fillText("DAY " + d.streak + " \u00b7 FIRST TRY", 70, 120);
  x.font = "400 520px Anton, sans-serif"; x.fillText(String(d.correct), 50, 690); x.font = "400 200px Anton, sans-serif"; x.fillText("/" + d.total, 470, 690);
  x.fillStyle = "#17131c"; x.fillRect(0, 760, 1080, 320); x.fillStyle = "#fff"; x.font = "400 120px Anton, sans-serif"; x.fillText("LEVEL " + level(d.xp), 70, 890);
  x.font = "800 44px 'Instrument Sans', sans-serif"; x.fillText(d.xp + " XP \u00b7 " + d.week.reduce((a, b) => a + b, 0) + " of 7 days", 72, 950); x.fillText("Hlanga", 72, 1030);
  if (SAMPLE || d.sample) { x.fillStyle = "#fff"; x.fillRect(560, 990, 480, 56); x.fillStyle = "#17131c"; x.font = "800 30px 'Instrument Sans', sans-serif"; x.fillText("SAMPLE \u00b7 not a real user", 574, 1028); }
  return c;
}
function drawCard(d) {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1920; const x = c.getContext("2d");
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = "#2F5BFF"; x.fillRect(0, 0, 1080, 1180);
  x.strokeStyle = "rgba(23,19,28,.14)"; x.lineWidth = 4; for (let k = -1200; k < 1200; k += 40) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 1180, 1180); x.stroke(); }
  x.fillStyle = "#17131c"; x.textAlign = "left";
  x.font = "800 64px 'Instrument Sans', sans-serif"; x.fillText("DAY " + d.streak + " \u00b7 FIRST TRY", 70, 170);
  x.font = "400 640px Anton, sans-serif"; x.fillText(String(d.correct), 50, 960);
  x.font = "400 260px Anton, sans-serif"; x.fillText("/" + d.total, 520, 960);
  x.fillStyle = "#17131c"; x.font = "400 190px Anton, sans-serif"; x.fillText("LEVEL " + level(d.xp), 70, 1400);
  x.fillStyle = "#4d4757"; x.font = "800 70px 'Instrument Sans', sans-serif"; x.fillText(d.xp + " XP \u00b7 " + d.week.reduce((a, b) => a + b, 0) + " of 7 days", 74, 1500);
  for (let i = 0; i < 7; i++) { x.fillStyle = d.week[i] ? "#2F5BFF" : "#ece8df"; x.fillRect(74 + i * 140, 1550, 116, 116); x.fillStyle = "#17131c"; x.font = "800 52px 'Instrument Sans', sans-serif"; x.fillText("MTWTFSS"[i], 112 + i * 140, 1640); }
  x.fillStyle = "#17131c"; x.font = "800 70px 'Instrument Sans', sans-serif"; x.fillText("Hlanga", 74, 1790);
  if (SAMPLE || d.sample) { x.fillStyle = "#17131c"; x.fillRect(560, 230, 450, 90); x.fillStyle = "#fff"; x.font = "800 54px 'Instrument Sans', sans-serif"; x.fillText("SAMPLE", 600, 294); x.fillStyle = "#17131c"; x.fillRect(74, 1820, 930, 78); x.fillStyle = "#fff"; x.font = "800 50px 'Instrument Sans', sans-serif"; x.fillText("SAMPLE \u00b7 fixture, not a real user", 94, 1876); }
  return c;
}

/* ---- v8.2: Near you. SAMPLE fixtures only. No live listings, no invented venues, no real people. ---- */
const NEAR = {
  groups: [
    { t: "Sunday isiZulu coffee circle", k: "CIRCLE", w: "Sundays, 10:00", n: 6, d: "2.4 km", img: "scene_gather.jpg", f: ["face_thandi.jpg", "face_b33.jpg", "face_ma.jpg"], v: "Public caf\u00e9, shown once the host approves you", a: "#2F5BFF" },
    { t: "Words and football", k: "MEETUP", w: "Thursdays, 18:00", n: 9, d: "4.1 km", img: "scene_soccer.jpg", f: ["face_b24.jpg", "face_sipho.jpg"], v: "Public pitch, shown once the host approves you", a: "#19b36b" },
    { t: "Market morning walk", k: "WALK", w: "Saturdays, 08:30", n: 5, d: "6.8 km", img: "scene_durban_stall.jpg", f: ["face_gogo.jpg", "face_you3.jpg"], v: "Public market, shown once the host approves you", a: "#8FA9FF" },
  ],
  teachers: [
    { n: "Nandi Khumalo", r: "isiZulu tutor", img: "face_b33.jpg", c: "Small class, 6 seats \u00b7 Tue 18:30", d: "3.0 km", a: "#4B73FF" },
    { n: "Lwazi D.", r: "Conversation coach", img: "face_b24.jpg", c: "One hour, two learners \u00b7 Wed 17:00", d: "5.2 km", a: "#0F1F66" },
    { n: "Thando M.", r: "Beginner classes", img: "face_gogo.jpg", c: "Weekend class, 8 seats \u00b7 Sat 10:00", d: "7.5 km", a: "#2F5BFF" },
  ],
};
/* Provider seam: a verified API (places/events/teachers) plugs in here and must return the NEAR shape below. kind = "groups" | "teachers"; place = {lat, lon, radiusKm} only after the user grants location. Until a verified provider is wired, the SAMPLE fixtures render and are labelled SAMPLE. */
const NEAR_PROVIDER = { id: "sample-fixtures", live: false, search: (kind, place) => Promise.resolve(NEAR[kind]) };
function openNear(tab) {
  const old = $("near"); if (old) old.remove();
  const ov = document.createElement("div"); ov.id = "near"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Zulu near you");
  const tg = '<span class="nr-tag">SAMPLE</span>';
  const gH = NEAR.groups.map((g) => '<article class="nr-c" style="--a:' + g.a + '"><div class="nr-ph"><img src="faces/' + g.img + '" alt=""><span class="nr-k">' + g.k + '</span><span class="nr-d">' + g.d + '</span><span class="nr-st">STOCK PHOTO \u00b7 SAMPLE SCENE</span></div><div class="nr-b"><h3>' + g.t + '</h3><div class="nr-m">' + g.w + ' \u00b7 ' + g.n + ' learners</div><div class="nr-row"><div class="nr-av">' + g.f.map((f) => '<img src="faces/' + f + '" alt="stock photo of a model">').join("") + '</div><span class="nr-v">' + g.v + '</span></div><button type="button" class="nr-go">ASK TO JOIN</button></div></article>').join("");
  const tH = NEAR.teachers.map((t) => '<article class="nr-t" style="--a:' + t.a + '"><img class="nr-tp" src="faces/' + t.img + '" alt="stock photo of a model"><div class="nr-tb"><b>' + t.n + '</b><span>' + t.r + '</span><em>' + t.c + '</em><small>' + t.d + ' \u00b7 not verified yet</small></div><button type="button" class="nr-go sm">ASK</button><span class="nr-st2">STOCK PHOTO \u00b7 SAMPLE</span></article>').join("");
  const LS = [{ d: "TUE", t: "18:30", ti: "Small class", w: "Nandi Khumalo \u00b7 isiZulu tutor", s: 6, k: 2, km: "3.0 km" }, { d: "WED", t: "17:00", ti: "Conversation hour", w: "Lwazi D. \u00b7 conversation coach", s: 2, k: 1, km: "5.2 km" }, { d: "SAT", t: "10:00", ti: "Beginner weekend class", w: "Thando M. \u00b7 beginner classes", s: 8, k: 5, km: "7.5 km" }];
  const tH2 = '<div class="ls-top"><img src="faces/scene_gather.jpg" alt=""><span class="nr-st2">STOCK PHOTO \u00b7 SAMPLE SCENE</span><b>Learn with a person.</b></div><div class="ls-board"><div class="ls-h"><span>THIS WEEK, NEAR YOU</span>' + tg + '</div>' + LS.map((l) => '<button type="button" class="ls-r"><span class="ls-t"><b>' + l.t + '</b><i>' + l.d + '</i></span><span class="ls-m"><strong>' + l.ti + '</strong><span>' + l.w + '</span><span class="ls-seats" aria-label="' + (l.s - l.k) + ' of ' + l.s + ' seats open">' + Array.from({ length: l.s }, (_, i) => '<u class="' + (i < l.k ? "x" : "") + '"></u>').join("") + '<em>' + (l.s - l.k) + ' of ' + l.s + ' open</em></span></span><span class="ls-d">' + l.km + '<em>\u2192</em><small>not verified yet</small></span></button>').join("") + '<div class="ls-r ls-teach"><span class="ls-t"><b>+</b></span><span class="ls-m"><strong>Teach isiZulu?</strong><span>Applications are not open yet. Placeholder in the sample build.</span></span></div></div>';
  ov.innerHTML = '<div class="nr-hero"><img src="faces/scene_street.jpg" alt=""><button class="gl-go" type="button" id="nr_gl">'+GLOBE_SVG+'GLOBE</button><button class="nr-x" type="button" aria-label="Close">\u00d7</button><div class="nr-hh"><span class="nr-kick">NEAR YOU ' + tg + '</span><h2>Zulu,<br>near you.</h2></div><span class="nr-st">STOCK PHOTO \u00b7 SAMPLE SCENE</span></div>' +
    '<div class="nr-tabs" role="tablist"><button type="button" role="tab" data-n="c" class="on">COMMUNITY</button><button type="button" role="tab" data-n="l">LESSONS</button></div>' +
    '<div class="nr-body" id="nr_c">' + gH + '</div><div class="nr-body" id="nr_l" hidden>' + tH2 + '</div>' +
    '<div class="nr-foot"><b>How this works</b>No live listings yet. Host and teacher checks are planned, not built. You join a group; there is no matching with strangers. Meet in public places. Photos are stock photos of models, not Hlanga users. Location is not read in this build.</div>';
  document.body.appendChild(ov);
  const show = (n) => { for (const b of ov.querySelectorAll(".nr-tabs button")) b.classList.toggle("on", b.dataset.n === n); $("nr_c").hidden = n !== "c"; $("nr_l").hidden = n !== "l"; ov.scrollTop = 0; };
  for (const b of ov.querySelectorAll(".nr-tabs button")) b.addEventListener("click", () => show(b.dataset.n));
  for (const b of ov.querySelectorAll(".nr-go")) b.addEventListener("click", () => { b.textContent = "SAMPLE ONLY"; b.disabled = true; });
  ov.querySelector(".nr-x").addEventListener("click", () => ov.remove());
  $("nr_gl").addEventListener("click", () => { ov.remove(); openGlobe(); });
  show(tab === "l" ? "l" : "c");
}
const GLOBE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>';
/* ---- v8.6: Globe. SAMPLE pins only. No location is read; city level; provider seam below. ---- */
const GLOBE_LAND = "-54,-67.7;-52,-72.8;-52,-69.5;-50,-74.2;-50,-71.1;-48,-72.4;-48,-69.4;-48,-66.4;-46,-73.5;-46,-70.6;-46,-67.7;-46,168.4;-44,-71.6;-44,-68.8;-44,-66;-44,170.3;-42,-72.3;-42,-69.7;-42,-67;-42,145.6;-42,148.3;-42,172.6;-40,-73;-40,-70.3;-40,-67.7;-40,-65.1;-40,-62.5;-40,175.1;-38,-73.4;-38,-70.9;-38,-68.3;-38,-65.8;-38,-63.3;-38,-60.7;-38,-58.2;-38,142.3;-38,147.4;-38,175.3;-38,177.9;-36,-71.2;-36,-68.8;-36,-66.3;-36,-63.8;-36,-61.3;-36,-58.9;-36,141.4;-36,143.8;-36,146.3;-36,148.8;-34,-71.4;-34,-69;-34,-66.6;-34,-64.2;-34,-61.8;-34,-59.4;-34,-57;-34,-54.6;-34,20.2;-34,116.7;-34,119.1;-34,136;-34,138.4;-34,140.9;-34,143.3;-34,145.7;-34,148.1;-34,150.5;-32,-69.2;-32,-66.8;-32,-64.4;-32,-62.1;-32,-59.7;-32,-57.4;-32,-55;-32,-52.6;-32,20.5;-32,22.8;-32,25.2;-32,27.5;-32,117.2;-32,119.5;-32,121.9;-32,124.2;-32,126.6;-32,133.7;-32,136;-32,138.4;-32,140.7;-32,143.1;-32,145.5;-32,147.8;-32,150.2;-32,152.5;-30,-69.1;-30,-66.8;-30,-64.5;-30,-62.2;-30,-59.9;-30,-57.6;-30,-55.3;-30,-53;-30,-50.7;-30,18.6;-30,20.9;-30,23.2;-30,25.5;-30,27.8;-30,30.2;-30,115.6;-30,117.9;-30,120.2;-30,122.5;-30,124.8;-30,127.2;-30,129.5;-30,131.8;-30,134.1;-30,136.4;-30,138.7;-30,141;-30,143.3;-30,145.6;-30,147.9;-30,150.2;-30,152.6;-28,-69;-28,-66.7;-28,-64.5;-28,-62.2;-28,-59.9;-28,-57.7;-28,-55.4;-28,-53.2;-28,-50.9;-28,17.1;-28,19.3;-28,21.6;-28,23.9;-28,26.1;-28,28.4;-28,30.7;-28,114.5;-28,116.7;-28,119;-28,121.3;-28,123.5;-28,125.8;-28,128.1;-28,130.3;-28,132.6;-28,134.9;-28,137.1;-28,139.4;-28,141.6;-28,143.9;-28,146.2;-28,148.4;-28,150.7;-28,153;-26,-68.7;-26,-66.5;-26,-64.3;-26,-62.1;-26,-59.8;-26,-57.6;-26,-55.4;-26,-53.2;-26,-50.9;-26,-48.7;-26,15.8;-26,18;-26,20.3;-26,22.5;-26,24.7;-26,26.9;-26,29.2;-26,31.4;-26,113.7;-26,116;-26,118.2;-26,120.4;-26,122.6;-26,124.9;-26,127.1;-26,129.3;-26,131.5;-26,133.8;-26,136;-26,138.2;-26,140.4;-26,142.7;-26,144.9;-26,147.1;-26,149.3;-26,151.6;-24,-68.3;-24,-66.2;-24,-64;-24,-61.8;-24,-59.6;-24,-57.4;-24,-55.2;-24,-53;-24,-50.8;-24,-48.6;-24,-46.5;-24,14.8;-24,17;-24,19.2;-24,21.4;-24,23.6;-24,25.8;-24,28;-24,30.2;-24,32.4;-24,34.5;-24,45.5;-24,115.6;-24,117.7;-24,119.9;-24,122.1;-24,124.3;-24,126.5;-24,128.7;-24,130.9;-24,133.1;-24,135.3;-24,137.4;-24,139.6;-24,141.8;-24,144;-24,146.2;-24,148.4;-24,150.6;-22,-70;-22,-67.8;-22,-65.7;-22,-63.5;-22,-61.4;-22,-59.2;-22,-57;-22,-54.9;-22,-52.7;-22,-50.6;-22,-48.4;-22,-46.3;-22,-44.1;-22,-41.9;-22,16.3;-22,18.5;-22,20.6;-22,22.8;-22,24.9;-22,27.1;-22,29.2;-22,31.4;-22,33.5;-22,44.3;-22,46.5;-22,115.5;-22,117.7;-22,119.8;-22,122;-22,124.1;-22,126.3;-22,128.5;-22,130.6;-22,132.8;-22,134.9;-22,137.1;-22,139.2;-22,141.4;-22,143.6;-22,145.7;-22,147.9;-20,-69.3;-20,-67.2;-20,-65.1;-20,-62.9;-20,-60.8;-20,-58.7;-20,-56.6;-20,-54.4;-20,-52.3;-20,-50.2;-20,-48;-20,-45.9;-20,-43.8;-20,-41.7;-20,13.7;-20,15.8;-20,17.9;-20,20.1;-20,22.2;-20,24.3;-20,26.5;-20,28.6;-20,30.7;-20,32.8;-20,45.6;-20,47.7;-20,120.1;-20,122.2;-20,124.4;-20,126.5;-20,128.6;-20,130.7;-20,132.9;-20,135;-20,137.1;-20,139.3;-20,141.4;-20,143.5;-20,145.6;-20,147.8;-18,-70.6;-18,-68.5;-18,-66.4;-18,-64.3;-18,-62.2;-18,-60.1;-18,-58;-18,-55.9;-18,-53.8;-18,-51.7;-18,-49.6;-18,-47.5;-18,-45.4;-18,-43.3;-18,-41.2;-18,13.5;-18,15.6;-18,17.7;-18,19.8;-18,21.9;-18,24;-18,26.1;-18,28.2;-18,30.3;-18,32.4;-18,34.5;-18,36.6;-18,45;-18,47.1;-18,49.2;-18,122.8;-18,124.9;-18,127;-18,129.1;-18,131.2;-18,133.3;-18,135.4;-18,137.5;-18,139.6;-18,141.7;-18,143.9;-18,146;-18,177.5;-16,-73.9;-16,-71.8;-16,-69.7;-16,-67.6;-16,-65.6;-16,-63.5;-16,-61.4;-16,-59.3;-16,-57.2;-16,-55.2;-16,-53.1;-16,-51;-16,-48.9;-16,-46.8;-16,-44.8;-16,-42.7;-16,-40.6;-16,13.5;-16,15.6;-16,17.7;-16,19.7;-16,21.8;-16,23.9;-16,26;-16,28.1;-16,30.1;-16,32.2;-16,34.3;-16,36.4;-16,38.5;-16,46.8;-16,48.9;-16,125.8;-16,127.9;-16,130;-16,132.1;-16,134.2;-16,136.3;-16,142.5;-16,144.6;-14,-74.9;-14,-72.8;-14,-70.8;-14,-68.7;-14,-66.6;-14,-64.6;-14,-62.5;-14,-60.4;-14,-58.4;-14,-56.3;-14,-54.3;-14,-52.2;-14,-50.1;-14,-48.1;-14,-46;-14,-44;-14,-41.9;-14,-39.8;-14,13.8;-14,15.8;-14,17.9;-14,19.9;-14,22;-14,24.1;-14,26.1;-14,28.2;-14,30.2;-14,32.3;-14,34.4;-14,36.4;-14,38.5;-14,40.6;-14,48.8;-14,127.1;-14,131.2;-14,133.3;-14,135.4;-14,143.6;-12,-75.7;-12,-73.7;-12,-71.6;-12,-69.6;-12,-67.5;-12,-65.5;-12,-63.5;-12,-61.4;-12,-59.4;-12,-57.3;-12,-55.3;-12,-53.2;-12,-51.2;-12,-49.1;-12,-47.1;-12,-45.1;-12,-43;-12,-41;-12,-38.9;-12,14.2;-12,16.3;-12,18.3;-12,20.4;-12,22.4;-12,24.5;-12,26.5;-12,28.6;-12,30.6;-12,32.6;-12,34.7;-12,36.7;-12,38.8;-12,132.8;-12,143.1;-10,-76.4;-10,-74.4;-10,-72.4;-10,-70.3;-10,-68.3;-10,-66.3;-10,-64.2;-10,-62.2;-10,-60.2;-10,-58.1;-10,-56.1;-10,-54.1;-10,-52.1;-10,-50;-10,-48;-10,-46;-10,-43.9;-10,-41.9;-10,-39.9;-10,-37.8;-10,15;-10,17;-10,19;-10,21.1;-10,23.1;-10,25.1;-10,27.1;-10,29.2;-10,31.2;-10,33.2;-10,35.3;-10,37.3;-10,39.3;-10,120.6;-10,149;-8,-79;-8,-77;-8,-75;-8,-73;-8,-70.9;-8,-68.9;-8,-66.9;-8,-64.9;-8,-62.9;-8,-60.8;-8,-58.8;-8,-56.8;-8,-54.8;-8,-52.8;-8,-50.7;-8,-48.7;-8,-46.7;-8,-44.7;-8,-42.7;-8,-40.6;-8,-38.6;-8,-36.6;-8,13.9;-8,15.9;-8,17.9;-8,19.9;-8,22;-8,24;-8,26;-8,28;-8,30;-8,32.1;-8,34.1;-8,36.1;-8,38.1;-8,110.8;-8,112.8;-8,114.9;-8,139.1;-8,141.1;-8,143.1;-8,147.2;-8,159.3;-6,-79.4;-6,-77.4;-6,-75.4;-6,-73.4;-6,-71.4;-6,-69.4;-6,-67.4;-6,-65.4;-6,-63.4;-6,-61.4;-6,-59.3;-6,-57.3;-6,-55.3;-6,-53.3;-6,-51.3;-6,-49.3;-6,-47.3;-6,-45.3;-6,-43.3;-6,-41.2;-6,-39.2;-6,-37.2;-6,-35.2;-6,13.1;-6,15.1;-6,17.1;-6,19.1;-6,21.1;-6,23.1;-6,25.1;-6,27.1;-6,29.1;-6,31.2;-6,33.2;-6,35.2;-6,37.2;-6,139.8;-6,141.8;-6,143.8;-6,145.8;-6,149.8;-4,-79.8;-4,-77.8;-4,-75.7;-4,-73.7;-4,-71.7;-4,-69.7;-4,-67.7;-4,-65.7;-4,-63.7;-4,-61.7;-4,-59.7;-4,-57.7;-4,-55.7;-4,-53.7;-4,-51.7;-4,-49.7;-4,-47.7;-4,-45.7;-4,-43.7;-4,-41.7;-4,-39.7;-4,12.5;-4,14.5;-4,16.5;-4,18.5;-4,20.5;-4,22.5;-4,24.5;-4,26.5;-4,28.5;-4,30.5;-4,32.5;-4,34.5;-4,36.5;-4,38.5;-4,102.7;-4,104.7;-4,134.8;-4,136.8;-4,138.8;-4,140.8;-4,142.8;-4,152.8;-2,-79.9;-2,-77.9;-2,-75.9;-2,-73.9;-2,-71.9;-2,-69.9;-2,-67.9;-2,-65.9;-2,-63.9;-2,-61.9;-2,-59.9;-2,-57.9;-2,-55.9;-2,-53.9;-2,-51.9;-2,-49.9;-2,-47.9;-2,-45.9;-2,10.1;-2,12.1;-2,14.1;-2,16.1;-2,18.1;-2,20.1;-2,22.1;-2,24.1;-2,26.1;-2,28.1;-2,30.1;-2,32.1;-2,34.1;-2,36.1;-2,38.1;-2,40.1;-2,102.2;-2,104.2;-2,110.2;-2,112.2;-2,114.2;-2,116.2;-2,120.2;-2,132.2;-2,134.2;-2,138.2;0,-80;0,-78;0,-76;0,-74;0,-72;0,-70;0,-68;0,-66;0,-64;0,-62;0,-60;0,-58;0,-56;0,-54;0,-52;0,10;0,12;0,14;0,16;0,18;0,20;0,22;0,24;0,26;0,28;0,30;0,32;0,34;0,36;0,38;0,40;0,42;0,100;0,102;0,110;0,112;0,114;0,116;0,120;0,128;2,-77.9;2,-75.9;2,-73.9;2,-71.9;2,-69.9;2,-67.9;2,-65.9;2,-63.9;2,-61.9;2,-59.9;2,-57.9;2,-55.9;2,-53.9;2,-51.9;2,10.1;2,12.1;2,14.1;2,16.1;2,18.1;2,20.1;2,22.1;2,24.1;2,26.1;2,28.1;2,30.1;2,32.1;2,34.1;2,36.1;2,38.1;2,40.1;2,42.1;2,44.1;2,100.2;2,112.2;2,114.2;2,116.2;4,-75.7;4,-73.7;4,-71.7;4,-69.7;4,-67.7;4,-65.7;4,-63.7;4,-61.7;4,-59.7;4,-57.7;4,-55.7;4,-53.7;4,-51.7;4,10.5;4,12.5;4,14.5;4,16.5;4,18.5;4,20.5;4,22.5;4,24.5;4,26.5;4,28.5;4,30.5;4,32.5;4,34.5;4,36.5;4,38.5;4,40.5;4,42.5;4,44.5;4,46.6;4,96.7;4,102.7;4,114.7;4,116.7;6,-75.4;6,-73.4;6,-71.4;6,-69.4;6,-67.4;6,-65.4;6,-63.4;6,-61.4;6,-59.3;6,-57.3;6,-55.3;6,-9.1;6,-7.1;6,-5;6,-3;6,-1;6,1;6,5;6,7;6,9;6,11;6,13.1;6,15.1;6,17.1;6,19.1;6,21.1;6,23.1;6,25.1;6,27.1;6,29.1;6,31.2;6,33.2;6,35.2;6,37.2;6,39.2;6,41.2;6,43.2;6,45.2;6,47.2;6,101.5;6,117.6;8,-81;8,-77;8,-75;8,-73;8,-70.9;8,-68.9;8,-66.9;8,-64.9;8,-62.9;8,-60.8;8,-12.4;8,-10.3;8,-8.3;8,-6.3;8,-4.3;8,-2.3;8,-0.3;8,1.8;8,3.8;8,5.8;8,7.8;8,9.8;8,11.9;8,13.9;8,15.9;8,17.9;8,19.9;8,22;8,24;8,26;8,28;8,30;8,32.1;8,34.1;8,36.1;8,38.1;8,40.1;8,42.2;8,44.2;8,46.2;8,48.2;8,80.5;8,122.9;8,125;10,-84.5;10,-74.4;10,-72.4;10,-70.3;10,-68.3;10,-66.3;10,-64.2;10,-13.5;10,-11.4;10,-9.4;10,-7.4;10,-5.3;10,-3.3;10,-1.3;10,0.7;10,2.8;10,4.8;10,6.8;10,8.9;10,10.9;10,12.9;10,15;10,17;10,19;10,21.1;10,23.1;10,25.1;10,27.1;10,29.2;10,31.2;10,33.2;10,35.3;10,37.3;10,39.3;10,41.4;10,43.4;10,45.4;10,47.5;10,49.5;10,77.9;10,106.4;12,-85.9;12,-83.9;12,-71.6;12,-14.4;12,-12.3;12,-10.3;12,-8.2;12,-6.2;12,-4.2;12,-2.1;12,-0.1;12,2;12,4;12,6.1;12,8.1;12,10.2;12,12.2;12,14.2;12,16.3;12,18.3;12,20.4;12,22.4;12,24.5;12,26.5;12,28.6;12,30.6;12,32.6;12,34.7;12,36.7;12,38.8;12,40.8;12,42.9;12,51;12,75.6;12,77.6;12,79.7;12,104.2;12,106.3;12,108.3;14,-91.4;14,-89.3;14,-87.2;14,-85.2;14,-15.1;14,-13;14,-11;14,-8.9;14,-6.9;14,-4.8;14,-2.7;14,-0.7;14,1.4;14,3.4;14,5.5;14,7.6;14,9.6;14,11.7;14,13.8;14,15.8;14,17.9;14,19.9;14,22;14,24.1;14,26.1;14,28.2;14,30.2;14,32.3;14,34.4;14,36.4;14,38.5;14,40.6;14,44.7;14,46.7;14,75.6;14,77.7;14,79.7;14,98.3;14,100.3;14,102.4;14,104.4;14,106.5;14,108.6;14,120.9;14,123;16,-96.8;16,-92.6;16,-90.5;16,-15.6;16,-13.6;16,-11.5;16,-9.4;16,-7.3;16,-5.2;16,-3.1;16,-1.1;16,1;16,3.1;16,5.2;16,7.3;16,9.3;16,11.4;16,13.5;16,15.6;16,17.7;16,19.7;16,21.8;16,23.9;16,26;16,28.1;16,30.1;16,32.2;16,34.3;16,36.4;16,38.5;16,44.7;16,46.8;16,48.9;16,50.9;16,73.8;16,75.9;16,78;16,80.1;16,94.6;16,98.8;16,100.9;16,103;16,105;16,107.1;16,121.7;18,-102.2;18,-100.1;18,-98;18,-95.9;18,-93.8;18,-91.7;18,-89.6;18,-77;18,-66.4;18,-16;18,-13.9;18,-11.8;18,-9.7;18,-7.6;18,-5.5;18,-3.4;18,-1.3;18,0.9;18,3;18,5.1;18,7.2;18,9.3;18,11.4;18,13.5;18,15.6;18,17.7;18,19.8;18,21.9;18,24;18,26.1;18,28.2;18,30.3;18,32.4;18,34.5;18,36.6;18,42.9;18,45;18,47.1;18,49.2;18,51.3;18,53.4;18,55.5;18,74.5;18,76.6;18,78.7;18,80.8;18,82.9;18,95.5;18,97.6;18,99.7;18,101.8;18,103.9;18,106;18,120.7;20,-105.5;20,-103.4;20,-101.3;20,-99.1;20,-97;20,-88.5;20,-75.7;20,-16.1;20,-14;20,-11.9;20,-9.7;20,-7.6;20,-5.5;20,-3.3;20,-1.2;20,0.9;20,3;20,5.2;20,7.3;20,9.4;20,11.6;20,13.7;20,15.8;20,17.9;20,20.1;20,22.2;20,24.3;20,26.5;20,28.6;20,30.7;20,32.8;20,35;20,41.3;20,43.5;20,45.6;20,47.7;20,49.9;20,52;20,54.1;20,56.2;20,73.3;20,75.4;20,77.5;20,79.7;20,81.8;20,83.9;20,86;20,94.6;20,96.7;20,98.8;20,100.9;20,103.1;20,105.2;22,-104.5;22,-102.3;22,-100.2;22,-98;22,-78.6;22,-16.1;22,-13.9;22,-11.7;22,-9.6;22,-7.4;22,-5.3;22,-3.1;22,-1;22,1.2;22,3.4;22,5.5;22,7.7;22,9.8;22,12;22,14.1;22,16.3;22,18.5;22,20.6;22,22.8;22,24.9;22,27.1;22,29.2;22,31.4;22,33.5;22,35.7;22,40;22,42.2;22,44.3;22,46.5;22,48.6;22,50.8;22,53;22,55.1;22,57.3;22,59.4;22,70.2;22,72.4;22,74.5;22,76.7;22,78.8;22,81;22,83.2;22,85.3;22,87.5;22,89.6;22,93.9;22,96.1;22,98.3;22,100.4;22,102.6;22,104.7;22,106.9;22,109;22,111.2;24,-109.9;24,-105.6;24,-103.4;24,-101.2;24,-99;24,-13.6;24,-11.4;24,-9.2;24,-7;24,-4.9;24,-2.7;24,-0.5;24,1.7;24,3.9;24,6.1;24,8.3;24,10.5;24,12.7;24,14.8;24,17;24,19.2;24,21.4;24,23.6;24,25.8;24,28;24,30.2;24,32.4;24,34.5;24,38.9;24,41.1;24,43.3;24,45.5;24,47.7;24,49.9;24,52.1;24,54.3;24,56.4;24,69.6;24,71.8;24,74;24,76.1;24,78.3;24,80.5;24,82.7;24,84.9;24,87.1;24,89.3;24,91.5;24,93.7;24,95.8;24,98;24,100.2;24,102.4;24,104.6;24,106.8;24,109;24,111.2;24,113.4;24,115.6;24,117.7;26,-108.8;26,-106.6;26,-104.3;26,-102.1;26,-99.9;26,-97.7;26,-13.1;26,-10.9;26,-8.7;26,-6.4;26,-4.2;26,-2;26,0.2;26,2.5;26,4.7;26,6.9;26,9.1;26,11.4;26,13.6;26,15.8;26,18;26,20.3;26,22.5;26,24.7;26,26.9;26,29.2;26,31.4;26,33.6;26,38.1;26,40.3;26,42.5;26,44.7;26,47;26,49.2;26,58.1;26,60.3;26,62.5;26,64.8;26,67;26,69.2;26,71.4;26,73.7;26,75.9;26,78.1;26,80.3;26,82.6;26,84.8;26,87;26,89.2;26,91.5;26,93.7;26,95.9;26,98.2;26,100.4;26,102.6;26,104.8;26,107.1;26,109.3;26,111.5;26,113.7;26,116;26,118.2;28,-114.3;28,-109.8;28,-107.5;28,-105.3;28,-103;28,-100.7;28,-98.5;28,-82.6;28,-12.4;28,-10.1;28,-7.8;28,-5.6;28,-3.3;28,-1.1;28,1.2;28,3.5;28,5.7;28,8;28,10.3;28,12.5;28,14.8;28,17.1;28,19.3;28,21.6;28,23.9;28,26.1;28,28.4;28,30.7;28,32.9;28,35.2;28,37.5;28,39.7;28,42;28,44.2;28,46.5;28,53.3;28,55.6;28,57.8;28,60.1;28,62.4;28,64.6;28,66.9;28,69.2;28,71.4;28,73.7;28,76;28,78.2;28,80.5;28,82.8;28,85;28,87.3;28,89.6;28,91.8;28,94.1;28,96.3;28,98.6;28,100.9;28,103.1;28,105.4;28,107.7;28,109.9;28,112.2;28,114.5;28,116.7;28,119;30,-115.3;30,-110.7;30,-108.4;30,-106.1;30,-103.8;30,-101.5;30,-99.2;30,-96.9;30,-94.6;30,-92.2;30,-89.9;30,-85.3;30,-83;30,-9.1;30,-6.8;30,-4.5;30,-2.2;30,0.1;30,2.4;30,4.8;30,7.1;30,9.4;30,11.7;30,14;30,16.3;30,18.6;30,20.9;30,23.2;30,25.5;30,27.8;30,30.2;30,32.5;30,34.8;30,37.1;30,39.4;30,41.7;30,44;30,46.3;30,48.6;30,50.9;30,53.2;30,55.6;30,57.9;30,60.2;30,62.5;30,64.8;30,67.1;30,69.4;30,71.7;30,74;30,76.3;30,78.7;30,81;30,83.3;30,85.6;30,87.9;30,90.2;30,92.5;30,94.8;30,97.1;30,99.4;30,101.7;30,104.1;30,106.4;30,108.7;30,111;30,113.3;30,115.6;30,117.9;30,120.2;32,-116.3;32,-114;32,-111.6;32,-109.2;32,-106.9;32,-104.5;32,-102.2;32,-99.8;32,-97.5;32,-95.1;32,-92.7;32,-90.4;32,-88;32,-85.7;32,-83.3;32,-80.9;32,-7.8;32,-5.5;32,-3.1;32,-0.8;32,1.6;32,4;32,6.3;32,8.7;32,11;32,13.4;32,20.5;32,22.8;32,37;32,39.3;32,41.7;32,44;32,46.4;32,48.8;32,51.1;32,53.5;32,55.8;32,58.2;32,60.6;32,62.9;32,65.3;32,67.6;32,70;32,72.3;32,74.7;32,77.1;32,79.4;32,81.8;32,84.1;32,86.5;32,88.9;32,91.2;32,93.6;32,95.9;32,98.3;32,100.6;32,103;32,105.4;32,107.7;32,110.1;32,112.4;32,114.8;32,117.2;32,119.5;32,131.3;34,-117.3;34,-114.9;34,-112.5;34,-110;34,-107.6;34,-105.2;34,-102.8;34,-100.4;34,-98;34,-95.6;34,-93.2;34,-90.7;34,-88.3;34,-85.9;34,-83.5;34,-81.1;34,-78.7;34,-6.3;34,-3.9;34,-1.5;34,0.9;34,3.3;34,5.8;34,8.2;34,37.1;34,39.5;34,41.9;34,44.4;34,46.8;34,49.2;34,51.6;34,54;34,56.4;34,58.8;34,61.2;34,63.7;34,66.1;34,68.5;34,70.9;34,73.3;34,75.7;34,78.1;34,80.5;34,83;34,85.4;34,87.8;34,90.2;34,92.6;34,95;34,97.4;34,99.8;34,102.3;34,104.7;34,107.1;34,109.5;34,111.9;34,114.3;34,116.7;34,119.1;34,131.2;34,133.6;34,136;36,-120.7;36,-118.2;36,-115.7;36,-113.3;36,-110.8;36,-108.3;36,-105.8;36,-103.4;36,-100.9;36,-98.4;36,-95.9;36,-93.5;36,-91;36,-88.5;36,-86.1;36,-83.6;36,-81.1;36,-78.6;36,-76.2;36,0.5;36,2.9;36,5.4;36,7.9;36,10.4;36,37.5;36,40;36,42.5;36,45;36,47.4;36,49.9;36,52.4;36,54.9;36,57.3;36,59.8;36,62.3;36,64.7;36,67.2;36,69.7;36,72.2;36,74.6;36,77.1;36,79.6;36,82;36,84.5;36,87;36,89.5;36,91.9;36,94.4;36,96.9;36,99.4;36,101.8;36,104.3;36,106.8;36,109.2;36,111.7;36,114.2;36,116.7;36,119.1;36,126.5;36,129;36,136.4;36,138.9;38,-121.6;38,-119.1;38,-116.5;38,-114;38,-111.5;38,-108.9;38,-106.4;38,-103.9;38,-101.3;38,-98.8;38,-96.2;38,-93.7;38,-91.2;38,-88.6;38,-86.1;38,-83.6;38,-81;38,-78.5;38,-7.4;38,-4.9;38,-2.3;38,12.9;38,23;38,28.1;38,30.7;38,33.2;38,35.7;38,38.3;38,40.8;38,43.3;38,45.9;38,48.4;38,56;38,58.6;38,61.1;38,63.7;38,66.2;38,68.7;38,71.3;38,73.8;38,76.3;38,78.9;38,81.4;38,84;38,86.5;38,89;38,91.6;38,94.1;38,96.6;38,99.2;38,101.7;38,104.3;38,106.8;38,109.3;38,111.9;38,114.4;38,117;38,127.1;38,139.8;40,-122.6;40,-120;40,-117.3;40,-114.7;40,-112.1;40,-109.5;40,-106.9;40,-104.3;40,-101.7;40,-99.1;40,-96.5;40,-93.8;40,-91.2;40,-88.6;40,-86;40,-83.4;40,-80.8;40,-78.2;40,-75.6;40,-7.7;40,-5.1;40,-2.5;40,15.8;40,21;40,23.6;40,28.9;40,31.5;40,34.1;40,36.7;40,39.3;40,41.9;40,44.5;40,47.1;40,55;40,57.6;40,60.2;40,62.8;40,65.4;40,68;40,70.6;40,73.2;40,75.9;40,78.5;40,81.1;40,83.7;40,86.3;40,88.9;40,91.5;40,94.1;40,96.7;40,99.4;40,102;40,104.6;40,107.2;40,109.8;40,112.4;40,115;40,117.6;40,122.9;40,125.5;40,141.1;42,-123.5;42,-120.8;42,-118.1;42,-115.4;42,-112.7;42,-110;42,-107.3;42,-104.6;42,-102;42,-99.3;42,-96.6;42,-93.9;42,-91.2;42,-88.5;42,-85.8;42,-83.1;42,-80.4;42,-77.7;42,-75;42,-72.3;42,-7.8;42,-5.1;42,-2.4;42,0.3;42,3;42,13.8;42,19.2;42,21.8;42,24.5;42,27.2;42,43.4;42,46.1;42,54.1;42,56.8;42,59.5;42,62.2;42,64.9;42,67.6;42,70.3;42,73;42,75.7;42,78.4;42,81.1;42,83.7;42,86.4;42,89.1;42,91.8;42,94.5;42,97.2;42,99.9;42,102.6;42,105.3;42,108;42,110.7;42,113.3;42,116;42,118.7;42,121.4;42,124.1;42,126.8;42,129.5;42,140.3;44,-121.6;44,-118.8;44,-116.1;44,-113.3;44,-110.5;44,-107.7;44,-104.9;44,-102.2;44,-99.4;44,-96.6;44,-93.8;44,-91;44,-88.2;44,-85.5;44,-82.7;44,-79.9;44,-77.1;44,-74.3;44,-71.6;44,-66;44,0.7;44,3.5;44,6.3;44,11.8;44,17.4;44,20.2;44,23;44,25.7;44,28.5;44,39.6;44,42.4;44,45.2;44,53.5;44,56.3;44,59.1;44,61.9;44,64.7;44,67.4;44,70.2;44,73;44,75.8;44,78.6;44,81.4;44,84.1;44,86.9;44,89.7;44,92.5;44,95.3;44,98;44,100.8;44,103.6;44,106.4;44,109.2;44,111.9;44,114.7;44,117.5;44,120.3;44,123.1;44,125.8;44,128.6;44,131.4;44,134.2;44,142.5;44,145.3;46,-122.4;46,-119.5;46,-116.7;46,-113.8;46,-110.9;46,-108;46,-105.1;46,-102.3;46,-99.4;46,-96.5;46,-93.6;46,-90.7;46,-87.9;46,-85;46,-82.1;46,-79.2;46,-76.4;46,-73.5;46,-70.6;46,-67.7;46,-64.8;46,1.4;46,4.3;46,7.1;46,10;46,12.9;46,15.8;46,18.7;46,21.5;46,24.4;46,27.3;46,30.2;46,38.8;46,41.7;46,44.6;46,47.4;46,53.2;46,56.1;46,59;46,61.8;46,64.7;46,67.6;46,70.5;46,73.4;46,76.2;46,79.1;46,82;46,84.9;46,87.8;46,90.6;46,93.5;46,96.4;46,99.3;46,102.2;46,105;46,107.9;46,110.8;46,113.7;46,116.5;46,119.4;46,122.3;46,125.2;46,128.1;46,130.9;46,133.8;46,136.7;48,-123.2;48,-120.2;48,-117.2;48,-114.2;48,-111.3;48,-108.3;48,-105.3;48,-102.3;48,-99.3;48,-96.3;48,-93.3;48,-90.3;48,-87.3;48,-84.4;48,-81.4;48,-78.4;48,-75.4;48,-72.4;48,-66.4;48,-57.5;48,-54.5;48,-3.7;48,-0.7;48,2.3;48,5.3;48,8.3;48,11.3;48,14.3;48,17.3;48,20.3;48,23.2;48,26.2;48,29.2;48,32.2;48,35.2;48,38.2;48,41.2;48,44.2;48,47.2;48,50.1;48,53.1;48,56.1;48,59.1;48,62.1;48,65.1;48,68.1;48,71.1;48,74.1;48,77;48,80;48,83;48,86;48,89;48,92;48,95;48,98;48,101;48,104;48,106.9;48,109.9;48,112.9;48,115.9;48,118.9;48,121.9;48,124.9;48,127.9;48,130.9;48,133.8;48,136.8;50,-127.1;50,-124;50,-120.9;50,-117.8;50,-114.7;50,-111.5;50,-108.4;50,-105.3;50,-102.2;50,-99.1;50,-96;50,-92.9;50,-89.8;50,-86.7;50,-83.5;50,-80.4;50,-77.3;50,-74.2;50,-71.1;50,-68;50,3.6;50,6.7;50,9.8;50,12.9;50,16;50,19.1;50,22.2;50,25.4;50,28.5;50,31.6;50,34.7;50,37.8;50,40.9;50,44;50,47.1;50,50.2;50,53.4;50,56.5;50,59.6;50,62.7;50,65.8;50,68.9;50,72;50,75.1;50,78.3;50,81.4;50,84.5;50,87.6;50,90.7;50,93.8;50,96.9;50,100;50,103.1;50,106.3;50,109.4;50,112.5;50,115.6;50,118.7;50,121.8;50,124.9;50,128;50,131.1;50,134.3;50,137.4;50,140.5;50,143.6;52,-124.8;52,-121.5;52,-118.3;52,-115;52,-111.8;52,-108.5;52,-105.3;52,-102;52,-98.8;52,-95.5;52,-92.3;52,-89;52,-85.8;52,-82.5;52,-76;52,-72.8;52,-69.5;52,-66.3;52,-63.1;52,-59.8;52,-56.6;52,-7.8;52,-4.6;52,-1.3;52,5.2;52,8.4;52,11.7;52,14.9;52,18.2;52,21.4;52,24.7;52,27.9;52,31.2;52,34.4;52,37.7;52,40.9;52,44.1;52,47.4;52,50.6;52,53.9;52,57.1;52,60.4;52,63.6;52,66.9;52,70.1;52,73.4;52,76.6;52,79.9;52,83.1;52,86.4;52,89.6;52,92.9;52,96.1;52,99.4;52,102.6;52,105.9;52,109.1;52,112.4;52,115.6;52,118.9;52,122.1;52,125.4;52,128.6;52,131.9;52,135.1;52,138.4;52,141.6;52,157.8;54,-132.4;54,-129;54,-125.6;54,-122.2;54,-118.8;54,-115.4;54,-111.9;54,-108.5;54,-105.1;54,-101.7;54,-98.3;54,-94.9;54,-91.5;54,-88.1;54,-84.7;54,-77.9;54,-74.5;54,-71.1;54,-67.7;54,-64.3;54,-60.9;54,-57.5;54,-6.5;54,10.5;54,17.4;54,20.8;54,24.2;54,27.6;54,31;54,34.4;54,37.8;54,41.2;54,44.6;54,48;54,51.4;54,54.8;54,58.2;54,61.6;54,65;54,68.4;54,71.8;54,75.2;54,78.6;54,82;54,85.4;54,88.8;54,92.2;54,95.6;54,99;54,102.4;54,105.8;54,109.2;54,112.6;54,116;54,119.4;54,122.8;54,126.2;54,129.6;54,133;54,136.4;54,139.8;54,156.9;54,160.3;56,-158.5;56,-129.9;56,-126.4;56,-122.8;56,-119.2;56,-115.6;56,-112;56,-108.5;56,-104.9;56,-101.3;56,-97.7;56,-94.2;56,-90.6;56,-76.3;56,-72.7;56,-69.1;56,-65.5;56,-62;56,-4.7;56,9.6;56,13.1;56,23.9;56,27.4;56,31;56,34.6;56,38.2;56,41.7;56,45.3;56,48.9;56,52.5;56,56.1;56,59.6;56,63.2;56,66.8;56,70.4;56,73.9;56,77.5;56,81.1;56,84.7;56,88.2;56,91.8;56,95.4;56,99;56,102.6;56,106.1;56,109.7;56,113.3;56,116.9;56,120.4;56,124;56,127.6;56,131.2;56,134.7;56,156.2;56,159.8;58,-157.4;58,-130.9;58,-127.2;58,-123.4;58,-119.6;58,-115.8;58,-112.1;58,-108.3;58,-104.5;58,-100.7;58,-97;58,-93.2;58,-74.3;58,-70.5;58,-66.8;58,-63;58,12.5;58,16.3;58,27.6;58,31.4;58,35.1;58,38.9;58,42.7;58,46.4;58,50.2;58,54;58,57.8;58,61.5;58,65.3;58,69.1;58,72.9;58,76.6;58,80.4;58,84.2;58,88;58,91.7;58,95.5;58,99.3;58,103.1;58,106.8;58,110.6;58,114.4;58,118.2;58,121.9;58,125.7;58,129.5;58,133.3;58,137;58,159.7;60,-164;60,-160;60,-156;60,-140;60,-136;60,-132;60,-128;60,-124;60,-120;60,-116;60,-112;60,-108;60,-104;60,-100;60,-96;60,-76;60,-72;60,8;60,12;60,16;60,24;60,32;60,36;60,40;60,44;60,48;60,52;60,56;60,60;60,64;60,68;60,72;60,76;60,80;60,84;60,88;60,92;60,96;60,100;60,104;60,108;60,112;60,116;60,120;60,124;60,128;60,132;60,136;60,140;60,144;60,148;60,152;60,164;62,-163;62,-158.7;62,-154.4;62,-150.2;62,-145.9;62,-141.7;62,-137.4;62,-133.1;62,-128.9;62,-124.6;62,-120.4;62,-116.1;62,-111.8;62,-107.6;62,-103.3;62,-99.1;62,-94.8;62,-77.8;62,-73.5;62,-47.9;62,-43.7;62,7.4;62,11.7;62,16;62,24.5;62,28.7;62,33;62,37.3;62,41.5;62,45.8;62,50;62,54.3;62,58.6;62,62.8;62,67.1;62,71.3;62,75.6;62,79.9;62,84.1;62,88.4;62,92.6;62,96.9;62,101.2;62,105.4;62,109.7;62,113.9;62,118.2;62,122.5;62,126.7;62,131;62,135.2;62,139.5;62,143.8;62,148;62,152.3;62,156.5;62,160.8;62,165.1;62,169.3;62,173.6;64,-157.2;64,-152.6;64,-148.1;64,-143.5;64,-138.9;64,-134.4;64,-129.8;64,-125.3;64,-120.7;64,-116.1;64,-111.6;64,-107;64,-102.4;64,-97.9;64,-93.3;64,-84.2;64,-70.5;64,-65.9;64,-47.7;64,-43.1;64,-20.3;64,11.6;64,16.2;64,25.3;64,29.9;64,34.4;64,39;64,43.6;64,48.1;64,52.7;64,57.2;64,61.8;64,66.4;64,70.9;64,75.5;64,80.1;64,84.6;64,89.2;64,93.7;64,98.3;64,102.9;64,107.4;64,112;64,116.6;64,121.1;64,125.7;64,130.2;64,134.8;64,139.4;64,143.9;64,148.5;64,153.1;64,157.6;64,162.2;64,166.7;64,171.3;64,175.9;66,-180;66,-175.1;66,-170.2;66,-165.2;66,-160.3;66,-155.4;66,-150.5;66,-145.6;66,-140.7;66,-135.7;66,-130.8;66,-125.9;66,-121;66,-116.1;66,-111.2;66,-106.2;66,-101.3;66,-96.4;66,-91.5;66,-86.6;66,-71.8;66,-52.2;66,-47.2;66,-42.3;66,-37.4;66,-22.7;66,-17.7;66,16.7;66,21.6;66,26.5;66,31.4;66,41.3;66,46.2;66,51.1;66,56;66,60.9;66,65.9;66,70.8;66,75.7;66,80.6;66,85.5;66,90.4;66,95.4;66,100.3;66,105.2;66,110.1;66,115;66,119.9;66,124.9;66,129.8;66,134.7;66,139.6;66,144.5;66,149.5;66,154.4;66,159.3;66,164.2;66,169.1;66,174;66,179;68,-180;68,-164;68,-158.6;68,-153.3;68,-148;68,-142.6;68,-137.3;68,-131.9;68,-126.6;68,-121.3;68,-115.9;68,-105.3;68,-94.6;68,-89.2;68,-83.9;68,-73.2;68,-67.9;68,-51.9;68,-46.5;68,-41.2;68,-35.8;68,17.5;68,22.9;68,28.2;68,33.6;68,38.9;68,44.2;68,54.9;68,60.3;68,65.6;68,70.9;68,76.3;68,81.6;68,86.9;68,92.3;68,97.6;68,103;68,108.3;68,113.6;68,119;68,124.3;68,129.7;68,135;68,140.3;68,145.7;68,151;68,156.4;68,161.7;68,167;68,172.4;68,177.7;70,-157.1;70,-151.4;70,-145.7;70,-111.4;70,-105.7;70,-94.3;70,-82.9;70,-77.1;70,-71.4;70,-54.3;70,-48.6;70,-42.9;70,-37.1;70,-31.4;70,-25.7;70,25.7;70,71.4;70,77.1;70,82.9;70,88.6;70,94.3;70,100;70,105.7;70,111.4;70,117.1;70,122.9;70,128.6;70,134.3;70,140;70,145.7;70,151.4;70,157.1;72,-122.9;72,-117.1;72,-111.4;72,-105.7;72,-100;72,-88.6;72,-82.9;72,-77.1;72,-54.3;72,-48.6;72,-42.9;72,-37.1;72,-31.4;72,-25.7;72,54.3;72,71.4;72,77.1;72,82.9;72,88.6;72,94.3;72,100;72,105.7;72,111.4;72,117.1;72,122.9;72,140;72,145.7;74,-122.9;74,-117.1;74,-94.3;74,-54.3;74,-48.6;74,-42.9;74,-37.1;74,-31.4;74,-25.7;74,54.3;74,88.6;74,94.3;74,100;74,105.7;76,-100;76,-60;76,-54.3;76,-48.6;76,-42.9;76,-37.1;76,-31.4;76,-25.7;76,-20;76,60;76,65.7;76,94.3;76,100;76,105.7;76,111.4;76,140;78,-111.4;78,-100;78,-82.9;78,-71.4;78,-65.7;78,-60;78,-54.3;78,-48.6;78,-42.9;78,-37.1;78,-31.4;78,-25.7;78,-20;78,14.3;78,100;80,-94.3;80,-88.6;80,-82.9;80,-77.1;80,-71.4;80,-65.7;80,-60;80,-54.3;80,-48.6;80,-42.9;80,-37.1;80,-31.4;80,-25.7;80,-20;80,20;80,25.7;80,94.3";
const GLOBE_PROVIDER = { id: "sample-fixtures", live: false, pins: () => Promise.resolve([
  { id: "pmb", c: "Pietermaritzburg", la: -29.6, lo: 30.38, g: 1, t: 1 }, { id: "dur", c: "Durban", la: -29.86, lo: 31.02, g: 3, t: 2 }, { id: "jnb", c: "Johannesburg", la: -26.2, lo: 28.04, g: 4, t: 3 }, { id: "cpt", c: "Cape Town", la: -33.92, lo: 18.42, g: 2, t: 2 },
  { id: "mpm", c: "Maputo", la: -25.97, lo: 32.57, g: 1, t: 1 }, { id: "lon", c: "London", la: 51.5, lo: -0.12, g: 2, t: 1 }, { id: "tor", c: "Toronto", la: 43.65, lo: -79.38, g: 1, t: 1 },
  { id: "nyc", c: "New York", la: 40.71, lo: -74.0, g: 1, t: 2 }, { id: "atl", c: "Atlanta", la: 33.75, lo: -84.39, g: 1, t: 0 }, { id: "per", c: "Perth", la: -31.95, lo: 115.86, g: 1, t: 0 }, { id: "syd", c: "Sydney", la: -33.87, lo: 151.2, g: 1, t: 1 } ]),
  circle: () => Promise.resolve([{ n: "Thandi", img: "face_thandi.jpg", c: "dur" }, { n: "Ayanda", img: "face_sipho.jpg", c: "cpt" }, { n: "Bonga", img: "face_b24.jpg", c: "lon" }]) };

function mapShell(cls, title, kick) {
  const old = $("globe"); if (old) old.remove();
  const ov = document.createElement("div"); ov.id = "globe"; ov.className = "mp " + cls; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Zulu communities, tutors, events and food by city");
  ov.innerHTML = '<div class="mp-top"><div><span class="mp-kick">' + kick + ' \u00b7 SAMPLE</span><h2>' + title + '</h2></div><button class="mp-x" type="button" aria-label="Close">\u00d7</button></div><div class="mp-body" id="mp_body"></div>';
  document.body.appendChild(ov); ov.querySelector(".mp-x").addEventListener("click", () => ov.remove()); return ov;
}
function nextEv(c) { const e = DISC.items.filter((x) => x.c === c && x.k === "event").sort((a, b) => a.day - b.day)[0]; return e ? e.d + " \u00b7 " + e.t + " \u00b7 " + esc(e.ttl) : "No sample listing yet"; }
function openCityWall() {
  const ov = mapShell("mpA", "Zulu,<br>anywhere.", "CITIES");
  GLOBE_PROVIDER.pins().then((P) => {
    const order = { dur: 0, jnb: 1, cpt: 2, pmb: 3 }; P = P.slice().sort((a, b) => (order[a.id] ?? 9) - (order[b.id] ?? 9) || a.c.localeCompare(b.c));
    const hue = ["#D9502A", "#2F5BFF", "#B93D1C", "#0E1116", "#176249"];
    $("mp_body").innerHTML = '<div class="cw-note">City level only. Counts under 5 are hidden. No location is read.</div>' + P.map((p, i) => { const im = CITY_IMG[p.id], n = p.g + p.t; return '<button type="button" class="cw-card' + (i < 2 ? " big" : "") + '" data-c="' + p.c + '" style="--h:' + hue[i % 5] + '">' + (im ? '<img src="faces/' + im + '" alt="">' : '<b class="cw-ini">' + p.c.slice(0, 1) + '</b>') + '<span class="cw-badge">' + (im ? "STOCK PHOTO \u00b7 SAMPLE" : "SAMPLE") + '</span><div class="cw-t"><h3>' + p.c + '</h3><p>' + cnx(n) + ' \u00b7 ' + nextEv(p.c) + '</p></div></button>'; }).join("") + '<div class="cw-note">Photos are stock photos of places. No person pictured is a user.</div>';
    $("mp_body").addEventListener("click", (e) => { const b = e.target.closest(".cw-card"); if (b) { ov.remove(); openDiscover({ city: b.dataset.c }); } });
  });
}
function openPosterMap() {
  const ov = mapShell("mpB", "Zulu,<br>anywhere.", "MAP");
  Promise.all([GLOBE_PROVIDER.pins(), fetch("rive/countries.json").then((r) => r.json())]).then((r) => {
    const P = r[0], land = r[1], W = 1000, H = 520, X = (lo) => (lo + 180) / 360 * W, Y = (la) => (90 - la * 1.0 - 20) / 160 * H;
    let d = ""; for (const f of land.features) { const g = f.geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates; for (const poly of polys) for (const ring of poly) d += "M" + ring.map((c) => X(c[0]).toFixed(1) + " " + Y(c[1]).toFixed(1)).join("L") + "Z"; }
    const nodes = P.map((p) => { const big = !!CITY_IMG[p.id]; return '<g class="mn' + (big ? " big" : "") + '" data-id="' + p.id + '" transform="translate(' + X(p.lo).toFixed(1) + ' ' + Y(p.la).toFixed(1) + ')" tabindex="0" role="button" aria-label="' + p.c + '"><circle class="halo" r="' + (big ? 7 : 5) + '"/><circle class="core" r="' + (big ? 2.4 : 1.8) + '"/>' + (big ? '<text y="-9">' + p.c.toUpperCase() + '</text>' : "") + '</g>'; }).join("");
    $("mp_body").innerHTML = '<svg class="pm" id="pm" viewBox="430 40 278 333" preserveAspectRatio="xMidYMid slice" aria-hidden="false"><path class="land" d="' + d + '"/>' + nodes + '</svg><div class="pm-ctl"><button type="button" id="pm_sa">SOUTH AFRICA</button><button type="button" id="pm_w">WORLD</button></div><div class="pm-sheet" id="pm_sh"><div class="pm-fine">Tap a glowing city. City level only, counts under 5 hidden, no location read.</div></div>';
    const svg = $("pm"), vb = (x, y, w, h) => svg.setAttribute("viewBox", x + " " + y + " " + w + " " + h);
    $("pm_sa").addEventListener("click", () => vb(X(31) - 45, Y(-28) - 40, 90, 108)); $("pm_w").addEventListener("click", () => vb(0, 0, W, H)); $("pm_w").textContent = "WORLD"; 
    const pick = (id) => { const p = P.find((x) => x.id === id); if (!p) return; for (const g of svg.querySelectorAll(".mn")) g.classList.toggle("sel", g.dataset.id === id); const im = CITY_IMG[id], n = p.g + p.t;
      $("pm_sh").innerHTML = '<div class="pm-card">' + (im ? '<img src="faces/' + im + '" alt="">' : "") + '<div><b>' + p.c + '</b><span>' + cnx(n) + (im ? ' \u00b7 STOCK PHOTO \u00b7 SAMPLE' : ' \u00b7 SAMPLE') + '</span><small>' + nextEv(p.c) + '</small></div></div><button type="button" class="btn s" id="pm_go">OPEN IN DISCOVER</button>';
      $("pm_go").addEventListener("click", () => { ov.remove(); openDiscover({ city: p.c }); }); if (CITY_IMG[id] && /^(dur|jnb|cpt|pmb)$/.test(id)) vb(X(p.lo) - 30, Y(p.la) - 40, 60, 72); };
    svg.addEventListener("click", (e) => { const g = e.target.closest(".mn"); if (g) pick(g.dataset.id); });
    if (REVIEW && Q.get("pin")) pick(Q.get("pin"));
  });
}
function openGlobe() { const mp = Q.get("map") || "g"; if (mp === "a") return openCityWall(); if (mp === "b") return openPosterMap(); try { const c = document.createElement("canvas"); if (!(c.getContext("webgl2") || c.getContext("webgl"))) return openGlobe2d(); } catch (e) { return openGlobe2d(); } openGlobe3d(); }
function photoTag(f) { return String(f).indexOf("gen_") >= 0 ? "GENERATED \u00b7 SAMPLE" : "STOCK PHOTO \u00b7 SAMPLE"; }
const LANGS = [["isiZulu", "Zulu", 1], ["isiXhosa", "Xhosa", 0], ["siSwati", "Swati", 0], ["isiNdebele", "Southern Ndebele", 0], ["Sepedi", "Northern Sotho", 0], ["Sesotho", "Southern Sotho", 0], ["Setswana", "Tswana", 0], ["Xitsonga", "Tsonga", 0], ["Tshivenda", "Venda", 0], ["Afrikaans", "Afrikaans", 0], ["English", "English", 0], ["SA Sign Language", "SASL", 0]];
function openLanguages(journey) {
  const old = $("langs"); if (old) old.remove();
  const HUE = { isiZulu: "#2F5BFF", isiXhosa: "#C2410C", siSwati: "#0F766E", isiNdebele: "#B4237A", Sepedi: "#7C3AED", Sesotho: "#0369A1", Setswana: "#A16207", Xitsonga: "#BE123C", Tshivenda: "#15803D", Afrikaans: "#475569", English: "#1D4ED8", "SA Sign Language": "#374151" };
  const INTERESTS = ["Family", "Food", "Music", "Football", "Work", "Travel", "Faith", "Nature", "Fashion", "History", "Business", "Kids"];
  const LV = ["Brand new", "Know a few words", "Can get by"], PACE = ["5 min", "10 min", "20 min"];
  const ov = document.createElement("div"); ov.id = "langs"; ov.className = "v2"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Choose your language");
  const tile = (l, k) => '<button type="button" class="lx-t' + (l[2] ? " play on" : " plan") + (k === 0 ? " hero" : "") + '" style="--h:' + HUE[l[0]] + '" data-l="' + l[0] + '"' + (l[2] ? ' aria-pressed="true"' : ' aria-disabled="true"') + '><i class="lx-ring" aria-hidden="true"></i><span class="lx-n">' + l[0] + '</span><span class="lx-e">' + l[1] + '</span><span class="lx-c">' + (l[2] ? "Playable" : "Planned") + '</span>' + (l[2] ? '<span class="lx-ck" aria-hidden="true">\u2713</span>' : "") + '</button>';
  const chip = (t) => '<button type="button" class="lx-ch" aria-pressed="false">' + t + '</button>';
  const seg = (name, arr, on) => '<div class="lx-seg" role="group" aria-label="' + name + '">' + arr.map((t, i) => '<button type="button" class="lx-sg" aria-pressed="' + (i === on) + '">' + t + '</button>').join("") + '</div>';
  const row = (l) => '<li><button type="button" class="lx-t plan" data-l="' + l[0] + '" aria-disabled="true"><span class="lx-n">' + l[0] + '</span><span class="lx-e">' + l[1] + '</span><span class="lx-c">' + (l[0] === "SA Sign Language" ? "Planned, not playable" : "Planned") + '</span></button></li>';
  ov.innerHTML = '<div class="lx-top"><button class="lg-x lx-x" type="button" aria-label="Close languages">\u2039</button><b>Languages</b></div><div class="lx-pg"><div class="lx-s2"><h1>Choose a language</h1>' +
    '<div class="lx-one"><button type="button" class="lx-t play on hero" style="--h:#2F5BFF" data-l="isiZulu" aria-pressed="true"><span class="lx-n">isiZulu</span><span class="lx-e">Zulu</span><span class="lx-c">Playable</span></button><p class="lx-a">1 of 12 playable. The isiZulu rules are drafts, not checked by a speaker.</p></div>' +
    '<details class="lx-more"><summary>11 more languages</summary><ul class="lx-l">' + LANGS.slice(1).map(row).join("") + '</ul><p class="lx-a">Planned means not playable yet. Sign language is not playable yet.</p></details><div class="lx-live" id="lx_live" role="status" aria-live="polite"></div></div>' +
    '<div class="lx-s3" hidden><h2>Make it yours <em>Preview</em></h2><p class="lx-p">Pick what you like. This is a preview of how the app will fit you later. Nothing you pick here is saved or used yet. Adaptive review is on by default: words come back when you are about to forget them. It runs on this phone only. Switch it off in Me.</p><div class="lx-k">Where are you starting?</div>' + seg("Level", LV, 0) + '<div class="lx-k">How much time a day?</div>' + seg("Pace", PACE, 1) + '<div class="lx-k">What do you like? <small>Pick any</small></div><div class="lx-cs">' + INTERESTS.map(chip).join("") + '</div></div></div>' +
    '<div class="lx-bar"><div><b id="lx_sum">isiZulu</b><span>1 of 12 playable</span></div><button type="button" class="lx-go">Continue in isiZulu</button></div>';
  const appEl = $("app"), prev = document.activeElement; document.body.appendChild(ov); if (appEl) appEl.inert = true;
  const done = () => { document.removeEventListener("keydown", kd); if (appEl) appEl.inert = false; ov.remove(); try { if (prev && prev.focus) prev.focus(); } catch (e) {} };
  const kd = (e) => { if (e.key === "Escape") { done(); return; } if (e.key !== "Tab") return; const f = Array.from(ov.querySelectorAll("button, summary")).filter((b) => b.offsetParent !== null && !b.closest("details:not([open])") || b.tagName === "SUMMARY").sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top || x.getBoundingClientRect().left - y.getBoundingClientRect().left); if (!f.length) return; const a = document.activeElement, i = f.indexOf(a); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); };
  document.addEventListener("keydown", kd);
  const sum = () => { const n = ov.querySelectorAll(".lx-ch[aria-pressed=true]").length; $("lx_sum").textContent = "isiZulu" + (n ? " \u00b7 " + n + msg.interest(n) + " (preview)" : ""); };
  let stage = 2; const s2 = ov.querySelector(".lx-s2"), s3 = ov.querySelector(".lx-s3"); if (journey) { const tb = ov.querySelector(".lx-top b"); if (tb) tb.textContent = "Step 2 of 3"; }
  ov.addEventListener("click", (e) => { const t = e.target.closest("button"); if (!t) return;
    if (t.classList.contains("lx-x")) return done();
    if (t.classList.contains("lx-go")) { if (stage === 2) { stage = 3; s2.hidden = true; s3.hidden = false; const tb = ov.querySelector(".lx-top b"); if (tb) tb.textContent = journey ? "Step 3 of 3" : "Make it yours"; t.textContent = journey ? "Start isiZulu" : "Done"; ov.querySelector(".lx-pg").scrollTop = 0; return; } done(); if (journey) begin(1 + Math.floor(Math.random() * 2147483000), "daily"); return; }
    if (t.classList.contains("lx-ch")) { t.setAttribute("aria-pressed", t.getAttribute("aria-pressed") === "true" ? "false" : "true"); sum(); return; }
    if (t.classList.contains("lx-sg")) { t.parentNode.querySelectorAll(".lx-sg").forEach((b) => b.setAttribute("aria-pressed", String(b === t))); return; }
    if (t.classList.contains("plan")) { $("lx_live").textContent = t.dataset.l + " is planned, not built. Nothing is saved."; return; }
  });
  ov.setAttribute("tabindex", "-1"); setTimeout(() => ov.focus({ preventScroll: true }), 50);
  const CODE = { isiZulu: "zu", isiXhosa: "xh", siSwati: "ss", isiNdebele: "nr", Sepedi: "nso", Sesotho: "st", Setswana: "tn", Xitsonga: "ts", Tshivenda: "ve", Afrikaans: "af", English: "en", "SA Sign Language": "sasl" };
  const want = fetch("packs/index.json").then((r) => (r.ok ? r.json() : [])).catch(() => []).then((ix) => { const list = ix.filter((c) => c !== "zu"); if (REVIEW && Q.get("pack") === "test") list.push("_test"); return list; });
  want.then((list) => { list.forEach((code) => fetch("packs/" + code + ".json").then((r) => r.json()).then((d) => {
    let t = Object.keys(CODE).filter((k) => CODE[k] === code).map((k) => ov.querySelector('.lx-t[data-l="' + k + '"]'))[0];
    if (code === "_test") { const g = ov.querySelector(".lx-g"); g.insertAdjacentHTML("beforeend", '<button type="button" class="lx-t plan" style="--h:#334155" data-l="Test pack"><i class="lx-ring" aria-hidden="true"></i><span class="lx-n">Test pack</span><span class="lx-e">Review only, not a language</span><span class="lx-c">Sample</span></button>'); t = g.lastChild; }
    if (!t) return; if (!REVIEW) return; t.classList.remove("plan"); t.classList.add("pk"); t.removeAttribute("aria-disabled"); t.dataset.pack = code; const c = t.querySelector(".lx-c"); if (c && code !== "_test") c.textContent = "Planned";
    t.addEventListener("click", () => { done(); openPack(code, d); });
  }).catch(() => {})); });
}
function openJourney() {
  const old = $("wel"); if (old) old.remove();
  const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ov = document.createElement("div"); ov.id = "wel"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Welcome"); if (still) ov.className = "still";
  ov.innerHTML = '<div class="wl-bg" aria-hidden="true"></div><canvas class="wl-cv" width="900" height="900" aria-hidden="true"></canvas><div class="wl-top"><span>Step 1 of 3</span><button type="button" class="wl-skip">Skip for now</button></div><div class="wl-tx"><h1>Sawubona</h1><p class="wl-m">Hello, in isiZulu. Learn ten words a day, one at a time. The app is free.</p><button type="button" class="wl-go">Begin</button><svg xmlns="http://www.w3.org/2000/svg" class="r5-promenade" viewBox="0 0 640 304" width="640" height="304" aria-hidden="true" focusable="false"><rect width="640" height="304" fill="#FFFFFF"/><circle cx="490" cy="86" r="43" fill="#FFFFFF" stroke="#176249" stroke-width="4"/><path d="M0 150C108 124 185 134 272 151C390 174 510 163 640 121" fill="none" stroke="#176249" stroke-width="3"/><path d="M0 173C114 146 181 156 273 174C396 197 515 181 640 143" fill="none" stroke="#176249" stroke-width="2"/><path d="M0 195C108 171 185 182 270 197C400 220 527 200 640 165" fill="none" stroke="#176249" stroke-width="2"/><path d="M0 236C119 215 211 229 306 228C447 227 543 205 640 168V304H0Z" fill="#176249"/><g class="r5-meeting-routes" stroke-linecap="round" fill="none"><path d="M29 258C134 237 216 255 309 251C412 248 487 232 570 201" stroke="#FFFFFF" stroke-width="5"/><path d="M169 300C214 275 257 260 309 251" stroke="#FFFFFF" stroke-width="5" stroke-dasharray="2 12"/><circle cx="309" cy="251" r="10" fill="#FFFFFF" stroke="#176249" stroke-width="4"/></g></svg><small class="wl-n">You can leave at any point. Nothing is saved until you learn something.</small></div>';
  const appEl = $("app"), prev = document.activeElement; document.body.appendChild(ov); if (appEl) appEl.inert = true;
  const done = () => { document.removeEventListener("keydown", kd); if (appEl) appEl.inert = false; ov.remove(); try { if (prev && prev.focus) prev.focus(); } catch (e) {} };
  const kd = (e) => { if (e.key === "Escape") { done(); return; } if (e.key !== "Tab") return; const f = Array.from(ov.querySelectorAll("button")); const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); };
  document.addEventListener("keydown", kd);
  ov.querySelector(".wl-skip").addEventListener("click", done);
  ov.querySelector(".wl-go").addEventListener("click", () => { done(); openLanguages(true); });
  ov.setAttribute("tabindex", "-1"); ov.focus({ preventScroll: true });
  if (!still && Q.get("rive") !== "0") rvLoad().then((R) => { const cv = ov.querySelector(".wl-cv"); if (!R || !cv || !cv.isConnected) return; try { const rh = new R.Rive({ src: "rive/contour.riv", canvas: cv, autoplay: true, stateMachines: "Contour", autoBind: true, layout: new R.Layout({ fit: R.Fit.Cover }), onLoad: () => { rh.resizeDrawingSurfaceToCanvas(); const vm = rh.viewModelInstance; if (vm) { try { vm.color("accent").value = 0xff2F5BFF; } catch (e) {} const t0 = performance.now(); const stp = (tm) => { const k = Math.min(1, (tm - t0) / 3200); vm.number("level").value = 4 * (1 - Math.pow(1 - k, 3)); if (k < 1 && cv.isConnected) requestAnimationFrame(stp); }; requestAnimationFrame(stp); } ov.classList.add("rv"); }, onLoadError: () => cv.remove() }); } catch (e) { cv.remove(); } });
}
// Draft UI strings: loaded on demand, never trusted. practice.streakrow in some drafts has its fields shifted, so only .text is ever read.
function uiApply(o) {
  const L = [["home", "nav.home"], ["friends", "nav.friends"], ["practice", "nav.practice"], ["ranks", "nav.ranks"], ["me", "nav.me"]];
  document.querySelectorAll("#tabs .tab").forEach((b) => {
    const p = L.filter((x) => x[0] === b.dataset.t)[0];
    if (p && o[p[1]] && b.lastChild && b.lastChild.nodeType === 3) b.lastChild.textContent = o[p[1]].toUpperCase();
  });
}
function uiLoad(code) { return fetch("i18n/ui_" + code + ".json").then((r) => (r.ok ? r.json() : null)).then((d) => { if (!d) return null; const o = uiNorm(d); uiApply(o); return o; }).catch(() => null); }
function packSeen(code) { try { return JSON.parse(localStorage.getItem("pack:" + code) || "{}"); } catch (e) { return {}; } }
function openPack(code, d) {
  const old = $("pack"); if (old) old.remove();
  const ov = document.createElement("div"); ov.id = "pack"; ov.className = "pk"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", d.lang + " cards");
  const keep = code !== "_test", seen = keep ? packSeen(code) : {};
  const appEl = $("app"), prev = document.activeElement; document.body.appendChild(ov); if (appEl) appEl.inert = true;
  const close = () => { document.removeEventListener("keydown", kd); if (appEl) appEl.inert = false; ov.remove(); try { if (prev && prev.focus) prev.focus(); } catch (e) {} };
  const kd = (e) => { if (e.key === "Escape") { close(); return; } if (e.key !== "Tab") return; const f = Array.from(ov.querySelectorAll("button:not([disabled])")).filter((b) => b.offsetParent !== null); if (!f.length) return; const i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); };
  document.addEventListener("keydown", kd);
  const badge = d.status === "draft" ? "Draft, not reviewed" : "Checked by a speaker";
  const path = () => {
    const rows = d.levels.map((lv) => { const n = (seen[lv.n] || []).length, tot = lv.items.length; return '<li class="pk-l on"><div><b>Level ' + lv.n + ' \u00b7 ' + lv.name + '</b><small>' + n + ' of ' + tot + ' cards seen</small><i class="pk-b"><u style="width:' + Math.round(n / Math.max(1, tot) * 100) + '%"></u></i></div><button type="button" class="pk-go" data-lv="' + lv.n + '">' + (n ? "Continue" : "Start") + '</button></li>'; }).join("") + (d.levels_planned || []).map((n) => '<li class="pk-l lock"><div><b>Level ' + n + '</b><small>Planned, not built</small></div><span class="pk-c">Planned</span></li>').join("");
    ov.innerHTML = '<div class="lx-top"><button class="lx-x pk-x" type="button" aria-label="Back">\u2039</button><b>' + d.lang + '</b></div><div class="lx-pg"><h1>' + d.lang + '</h1><p class="lx-p"><span class="pk-bd">' + badge + '</span> ' + (code === "_test" ? "Review-only placeholder, not a language." : "Machine drafts. Nothing here has been checked by a speaker yet.") + '</p><ul class="pk-ls">' + rows + '</ul></div>';
    ov.querySelector(".pk-x").addEventListener("click", close); ov.querySelectorAll(".pk-go").forEach((b) => b.addEventListener("click", () => play(Number(b.dataset.lv)))); ov.setAttribute("tabindex", "-1"); ov.focus({ preventScroll: true });
  };
  const play = (n) => {
    const lv = d.levels.filter((l) => l.n === n)[0], q = lv.items.slice(); let i = 0, flip = false, got = 0;
    const draw = () => { if (i >= q.length) { ov.innerHTML = '<div class="lx-top"><button class="lx-x pk-x" type="button" aria-label="Back">\u2039</button><b>Level ' + n + '</b></div><div class="lx-pg"><h1>Round done</h1><p class="lx-p">You went through ' + lv.items.length + ' cards. ' + (keep ? "Progress is saved on this phone only." : "Placeholder: nothing saved.") + '</p><button type="button" class="lx-go pk-back">Back to levels</button></div>'; ov.querySelector(".pk-x").addEventListener("click", path); ov.querySelector(".pk-back").addEventListener("click", path); ov.querySelector(".pk-back").focus(); return; }
      const it = q[i];
      ov.innerHTML = '<div class="lx-top"><button class="lx-x pk-x" type="button" aria-label="Back to levels">\u2039</button><b>Level ' + n + ' \u00b7 ' + (i + 1) + ' of ' + q.length + '</b></div><div class="lx-pg pk-pl"><span class="pk-bd">' + badge + '</span><button type="button" class="pk-card" aria-label="Flip card"><small>' + (flip ? d.lang : "English") + '</small><b>' + esc(flip ? it.text : it.en) + '</b>' + (flip && it.note ? '<em>' + esc(it.note) + '</em>' : "") + '<span>' + (flip ? "" : "Tap to see it") + '</span></button>' + (flip ? '<div class="pk-ans"><button type="button" class="lx-sg pk-again">Again</button><button type="button" class="lx-go pk-got">Got it</button></div>' : "") + '</div>';
      ov.querySelector(".pk-x").addEventListener("click", path);
      ov.querySelector(".pk-card").addEventListener("click", () => { if (!flip) { flip = true; draw(); } });
      if (flip) { ov.querySelector(".pk-again").addEventListener("click", () => { q.push(q.splice(i, 1)[0]); flip = false; draw(); }); ov.querySelector(".pk-got").addEventListener("click", () => { if (keep) { const a = seen[n] || (seen[n] = []); if (a.indexOf(it.id) < 0) a.push(it.id); try { localStorage.setItem("pack:" + code, JSON.stringify(seen)); } catch (e) {} } got++; i++; flip = false; draw(); }); ov.querySelector(".pk-got").focus(); } else ov.querySelector(".pk-card").focus();
    };
    draw();
  };
  path();
}
function cnx(n) { return n < 5 ? "Fewer than 5" : "5 or more"; }
function dcItems(c) { return DISC.items.filter((x) => x.c === c && (x.k !== "biz" || x.st === 2)).map((x) => '<div class="gl-it"><i style="background:' + (x.k === "event" ? "#2F5BFF" : "#0E1116") + '"></i><div><b>' + esc(x.ttl) + '</b><small>' + (x.k === "event" ? x.d + " \u00b7 " + x.t + " \u00b7 " + (x.price ? "R" + x.price : "Free") : x.k === "tutor" ? "Tutor \u00b7 R" + x.price + " " + x.unit + " \u00b7 not verified yet" : "Food \u00b7 Approved, sample") + ' \u00b7 SAMPLE</small></div></div>').join(""); }
function openGlobe2d() {
  const old = $("globe"); if (old) old.remove();
  const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ov = document.createElement("div"); ov.id = "globe"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Zulu community and tutors around the world");
  ov.innerHTML = '<div class="gl-top"><div><span class="gl-kick">GLOBE \u00b7 SAMPLE</span><h2>Zulu,<br>anywhere.</h2></div><button class="gl-x" type="button" aria-label="Close globe">\u00d7</button></div>' +
    '<div class="gl-chipwrap"><div class="gl-chips" role="group" aria-label="Show"><button type="button" class="on" data-f="all">EVERYONE</button><button type="button" data-f="g">COMMUNITY</button><button type="button" data-f="t">TUTORS</button><button type="button" data-f="me">MY CIRCLE</button></div></div>' +
    '<div class="gl-stage"><canvas id="gl_cv" aria-label="Rotating globe with sample pins. Drag to turn it. Use the city list below on keyboard."></canvas><span class="gl-hint">DRAG TO TURN</span></div>' +
    '<div class="gl-sheet" id="gl_sheet"></div>';
  document.body.appendChild(ov);
  const cv = $("gl_cv"), ctx = cv.getContext("2d"), land = GLOBE_LAND.split(";").map((s) => s.split(",").map(Number)), rad = Math.PI / 180;
  const faces = {}; let pins = [], circ = [], filt = "all", sel = null, la0 = 12, lo0 = 22, drag = null, vel = 0, fly = null, W = 0, H = 0, R = 0, cx = 0, cy = 0, run = true, last = performance.now();
  const size = () => { const r = cv.parentElement.getBoundingClientRect(), dp = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dp; cv.height = H * dp; cv.style.width = W + "px"; cv.style.height = H + "px"; ctx.setTransform(dp, 0, 0, dp, 0, 0); R = Math.min(W * .47, H * .47); cx = W / 2; cy = H / 2; };
  const proj = (la, lo) => { const p = la * rad, dl = (lo - lo0) * rad, p0 = la0 * rad; const c = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(dl); return { x: cx + R * Math.cos(p) * Math.sin(dl), y: cy - R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(dl)), c: c }; };
  const shown = () => pins.filter((p) => filt === "all" || (filt === "g" && p.g) || (filt === "t" && p.t) || (filt === "me" && circ.some((m) => m.c === p.id)));
  const draw = (now) => {
    if (!ov.isConnected) return; requestAnimationFrame(draw); const dt = Math.min(50, now - last); last = now;
    if (fly) { const k = Math.min(1, (now - fly.t0) / 650), e = 1 - Math.pow(1 - k, 3); lo0 = fly.lo + (fly.tl - fly.lo) * e; la0 = fly.la + (fly.ta - fly.la) * e; if (k >= 1) fly = null; }
    else if (!drag) { if (Math.abs(vel) > .002) { lo0 -= vel * dt; vel *= .95; } else if (!still && !sel) lo0 += .006 * dt; }
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R); g.addColorStop(0, "#3a2a66"); g.addColorStop(1, "#120d1f");
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.stroke();
    for (const q of land) { const p = proj(q[0], q[1]); if (p.c <= .02) continue; ctx.fillStyle = "rgba(255,255,255," + (.18 + .5 * p.c).toFixed(2) + ")"; const s = 1 + 1.5 * p.c; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
    const t = now / 1000;
    for (const p of shown()) { const q = proj(p.la, p.lo); if (q.c <= .05) continue; p._x = q.x; p._y = q.y; const col = p.g && p.t ? "#2F5BFF" : p.g ? "#2F5BFF" : "#0E1116", on = sel === p.id, n = p.g + p.t;
      const pulse = still ? 0 : (((t * .8 + p.la / 7) % 1) + 1) % 1; ctx.beginPath(); ctx.arc(q.x, q.y, 10 + pulse * 16, 0, 7); ctx.strokeStyle = col; ctx.globalAlpha = (1 - pulse) * .6; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(q.x, q.y, on ? 15 : 11, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke(); ctx.fillStyle = "#fff"; ctx.font = "900 " + (on ? 14 : 12) + "px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(n < 5 ? "\u2022" : String(n), q.x, q.y + .5); }
    if (filt === "me" || filt === "all") for (const m of circ) { const p = pins.find((x) => x.id === m.c); if (!p) continue; const q = proj(p.la, p.lo); if (q.c <= .05) continue; const im = faces[m.img]; if (!im || !im.complete) continue; const ax = q.x + 26, ay = q.y - 28; ctx.beginPath(); ctx.moveTo(q.x + 8, q.y - 8); ctx.lineTo(ax - 9, ay + 9); ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke(); ctx.save(); ctx.beginPath(); ctx.arc(ax, ay, 14, 0, 7); ctx.clip(); ctx.drawImage(im, ax - 14, ay - 14, 28, 28); ctx.restore(); ctx.beginPath(); ctx.arc(ax, ay, 14, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke(); }
  };
  const sheet = () => { const s = $("gl_sheet"), P = shown();
    if (!sel) { s.innerHTML = '<div class="gl-sum"><b>' + P.length + ' cities</b><span>' + P.reduce((a, p) => a + p.g, 0) + ' circles \u00b7 ' + P.reduce((a, p) => a + p.t, 0) + ' tutors \u00b7 SAMPLE</span></div><div class="gl-list" role="list">' + P.map((p) => '<button type="button" role="listitem" class="gl-city" data-c="' + p.id + '"><b>' + p.c + '</b><span>' + cnx(p.g) + ' \u00b7 ' + cnx(p.t) + '</span></button>').join("") + '</div>' + (filt === "me" || filt === "all" ? '<div class="gl-me"><span>YOUR CIRCLE, BY CITY</span>' + circ.map((m) => { const p = pins.find((x) => x.id === m.c); return '<i><img src="faces/' + m.img + '" alt="stock photo of a model">' + m.n + ' \u00b7 ' + (p ? p.c : "") + '</i>'; }).join("") + '</div>' : "") + '<div class="gl-fine">Pins show a city, never a street. Photos are stock photos of models. No location is read in this build.</div>'; return; }
    const p = pins.find((x) => x.id === sel), gs = NEAR.groups.slice(0, Math.min(2, Math.max(1, p.g))), ts = NEAR.teachers.slice(0, Math.min(2, p.t));
    s.innerHTML = '<div class="gl-sel"><button type="button" class="gl-back" id="gl_back" aria-label="Back to all cities">\u2039</button><h3>' + p.c + '</h3><span class="nr-tag">SAMPLE</span></div><div class="gl-cnt"><b>' + cnx(p.g) + '</b> circles <b>' + cnx(p.t) + '</b> tutors</div>' + (p.g < 5 || p.t < 5 ? '<div class="gl-fine">Counts under 5 are hidden to protect small groups.</div>' : '') + dcItems(p.c) +
      (DISC.items.some((x) => x.c === p.c) ? '' : gs.map((x) => '<div class="gl-it"><i style="background:#2F5BFF"></i><div><b>' + esc(x.t) + '</b><small>' + esc(x.w) + ' \u00b7 illustrative, not a real listing in ' + p.c + '</small></div></div>').join("") + '') +
      (DISC.items.some((x) => x.c === p.c) ? '' : ts.map((x) => '<div class="gl-it"><i style="background:#0F1F66"></i><div><b>' + esc(x.r) + '</b><small>' + esc(x.c) + ' \u00b7 not verified yet</small></div></div>').join("")) +
      '<button type="button" class="btn s gl-near" id="gl_near">OPEN IN DISCOVER</button>';
    $("gl_back").addEventListener("click", () => { sel = null; sheet(); }); $("gl_near").addEventListener("click", () => { ov.remove(); openDiscover({ city: p.c }); }); };
  const pick = (id) => { const p = pins.find((x) => x.id === id); if (!p) return; sel = id; fly = { t0: performance.now(), lo: lo0, la: la0, tl: p.lo, ta: Math.max(-40, Math.min(50, p.la * .7)) }; sheet(); };
  
  const refresh = () => { sheet(); };
  Promise.all([GLOBE_PROVIDER.pins(), GLOBE_PROVIDER.circle()]).then((r) => { pins = r[0]; circ = r[1]; for (const m of circ) { const im = new Image(); im.src = "faces/" + m.img; faces[m.img] = im; } refresh(); size(); if (window.ResizeObserver) new ResizeObserver(size).observe(cv.parentElement); requestAnimationFrame(draw); });
  const hit = (x, y) => { let b = null, bd = 26; for (const p of shown()) { if (p._x == null) continue; const dd = Math.hypot(p._x - x, p._y - y); if (dd < bd) { bd = dd; b = p; } } return b; };
  let moved = 0, sx = 0, sy = 0;
  cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; moved = 0; sx = e.clientX; sy = e.clientY; vel = 0; fly = null; });
  cv.addEventListener("pointermove", (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved += Math.abs(dx) + Math.abs(dy); lo0 -= dx * .35; la0 = Math.max(-60, Math.min(60, la0 + dy * .3)); vel = -dx * .35 / 16; drag = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener("pointerup", (e) => { drag = null; if (moved < 8) { const r = cv.getBoundingClientRect(), p = hit(e.clientX - r.left, e.clientY - r.top); if (p) pick(p.id); } });
  { const ch0 = ov.querySelector(".gl-chips"); if (!still) setTimeout(() => { ch0.scrollTo({ left: 60, behavior: "smooth" }); setTimeout(() => ch0.scrollTo({ left: 0, behavior: "smooth" }), 700); }, 900); }
  ov.querySelector(".gl-chips").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; filt = b.dataset.f; sel = null; for (const x of ov.querySelectorAll(".gl-chips button")) x.classList.toggle("on", x === b); refresh(); });
  ov.querySelector(".gl-sheet").addEventListener("click", (e) => { const b = e.target.closest(".gl-city"); if (b) pick(b.dataset.c); });
  ov.querySelector(".gl-x").addEventListener("click", () => ov.remove());
  ov.addEventListener("keydown", (e) => { if (e.key === "Escape") ov.remove(); });
  window.addEventListener("resize", size);
  if (REVIEW && Q.get("pin")) setTimeout(() => pick(Q.get("pin")), 700);
}
/* Public build ships no person photos. Any image that fails to load is hidden and its frame becomes a flat tile, so no broken-image icon can show. */
document.addEventListener("load", (e) => { const im = e.target; if (im && im.tagName === "IMG" && im.naturalWidth === 1 && /blank\.png/.test(im.src)) { im.style.visibility = "hidden"; if (im.parentNode && im.parentNode.classList) im.parentNode.classList.add("noimg"); } }, true);
document.addEventListener("error", (e) => { const im = e.target; if (im && im.tagName === "IMG") { im.style.visibility = "hidden"; im.setAttribute("alt", ""); if (im.parentNode && im.parentNode.classList) im.parentNode.classList.add("noimg"); } }, true);
function bandFor(host, id, img, a, kick, title) {
  if (!REVIEW || !host || host.querySelector(".nr-band")) return;
  const b = document.createElement("div"); b.className = "nr-band"; b.style.setProperty("--a", a);
  b.innerHTML = '<img src="faces/' + img + '" alt="" data-band><span class="nr-bk">' + kick + '</span><b>' + title + '</b><span class="nr-bs">STOCK PHOTO \u00b7 SAMPLE</span>';
  const bi = b.querySelector("img"); if (bi) bi.addEventListener("error", () => { bi.remove(); b.classList.add("plain"); });
  host.insertBefore(b, host.firstChild);
}
function nearEntry(host) {
  if (!host || host.querySelector(".nr-wrap")) return;
  const w = document.createElement("div"); w.className = "nr-wrap";
  const b = document.createElement("button"); b.type = "button"; b.className = "nr-ent";
  b.innerHTML = '<img src="faces/scene_gather.jpg" alt=""><span class="nr-es"><i>DISCOVER' + (SAMPLE ? " \u00b7 SAMPLE" : "") + '</i><b>Events, tutors and food near you</b></span>';
  b.addEventListener("click", () => openDiscover());
  const g = document.createElement("button"); g.type = "button"; g.className = "gl-go"; g.innerHTML = GLOBE_SVG + "GLOBE"; g.addEventListener("click", () => openGlobe());
  w.appendChild(b); w.appendChild(g); host.insertBefore(w, host.children[1] || null);
}
let RV_P = null;
function rvLoad() { if (RV_P) return RV_P; RV_P = new Promise((res) => { if (window.rive) return res(window.rive); const sc = document.createElement("script"); sc.src = "rive/rive.js"; sc.onload = () => { try { window.rive.RuntimeLoader.setWasmUrl("rive/rive.wasm"); } catch (e) {} res(window.rive); }; sc.onerror = () => res(null); document.head.appendChild(sc); }); return RV_P; }
function openStory(d) {
  closeStory(); const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const IN = { xp: d.xp, streak: d.streak, correct: d.correct, total: d.total };
  const ten = []; for (let i = 0; i < IN.total; i++) ten.push(i < IN.correct ? 1 : 0);
  const tag = SAMPLE ? '<span class="sty-tag">SAMPLE</span>' : ""; const first7 = Object.keys(habit().xpd || {}).length >= 7 && (habit().xpd && Object.keys(habit().xpd).length <= 8); if (first7 && beats[0]) beats[0].h = beats[0].h.replace('<span class="sty-k">STREAK</span>', '<span class="sty-k">STREAK \u00b7 YOUR FIRST 7 DAYS</span>');
  const sqs = (n) => '<div class="sty-ten">' + ten.map((k, i) => '<i class="' + (k ? "k" : "x") + '" style="--i:' + i + '"></i>').join("") + "</div>";
  const wkm = "MTWTFSS".split("");
  const beats = [
    { a: "#8FA9FF", g: String(IN.streak), cw: .47, h: '<div class="sty-slab"><img class="sty-img" src="faces/scene_gather.jpg" alt=""><span class="sty-st">STOCK PHOTO \u00b7 SAMPLE</span><span class="sty-k">STREAK</span><b class="sty-n" data-to="' + IN.streak + '">0</b></div><div class="sty-pn"><div class="sty-l">days in a row</div><div class="sty-s">Back tomorrow keeps it.</div></div>' },
    { a: "#2F5BFF", g: String(IN.correct), cw: .95, h: '<div class="sty-slab"><img class="sty-img" src="faces/face_ma.jpg" alt=""><span class="sty-st">STOCK PHOTO \u00b7 SAMPLE</span><span class="sty-k">FIRST TRY</span><b class="sty-n"><span data-to="' + IN.correct + '">0</span><small>/' + IN.total + '</small></b></div><div class="sty-pn">' + sqs() + '<div class="sty-s">' + IN.correct + ' kept, ' + (IN.total - IN.correct) + ' back tomorrow.</div></div>' },
    { a: "#8FA9FF", g: "+" + (d.points + d.bonus), cw: 1.45, h: '<div class="sty-slab"><img class="sty-img" src="faces/scene_soccer.jpg" alt=""><span class="sty-st">STOCK PHOTO \u00b7 SAMPLE</span><span class="sty-k">TODAY\u2019S XP</span><b class="sty-n">+<span data-to="' + (d.points + d.bonus) + '">0</span></b></div><div class="sty-pn"><div class="sty-l">' + d.points + ' from the ten + ' + d.bonus + ' daily bonus</div><div class="sty-s">Fixed daily rule. No variable rewards.</div></div>' },
    { a: "#0F1F66", g: String(level(IN.xp)), cw: .47, h: '<div class="sty-slab"><img class="sty-img" src="faces/city_jhb.jpg" alt=""><span class="sty-st">STOCK PHOTO \u00b7 SAMPLE</span><span class="sty-k">LEVEL</span><b class="sty-n" data-to="' + level(IN.xp) + '">0</b></div><div class="sty-pn"><div class="sty-l"><span data-to="' + IN.xp + '">0</span> XP banked</div><div class="sty-bar"><i style="--p:' + ((IN.xp % 150) / 150 * 100).toFixed(0) + '%"></i></div><div class="sty-s">' + (150 - IN.xp % 150) + ' XP to level ' + (level(IN.xp) + 1) + '.</div></div>' },
    { a: "#19b36b", g: String(d.words.length), cw: .47, h: '<div class="sty-slab"><img class="sty-img" src="faces/scene_durban_stall.jpg" alt=""><span class="sty-st">STOCK PHOTO \u00b7 SAMPLE</span><span class="sty-k">BACK IN 3 DAYS</span><b class="sty-n" data-to="' + d.words.length + '">0</b></div><div class="sty-pn"><div class="sty-s" style="margin:0 0 10px">' + (SAMPLE ? IN.correct + ' first-try + ' + (d.words.length - IN.correct) + ' review kept. ' : "") + 'Words returning before you forget them.</div><div class="sty-words">' + d.words.map((w, i) => '<span style="--i:' + i + '">' + esc(w) + '</span>').join("") + '</div>' + (REVIEW ? '<span class="ztag">Draft, not speaker-checked</span>' : "") + '</div>' },
    { a: "#2F5BFF", g: String(d.week.reduce((a, b) => a + b, 0)), cw: .47, h: '<div class="sty-slab"><img class="sty-img" src="faces/scene_street.jpg" alt=""><span class="sty-st">STOCK PHOTO \u00b7 SAMPLE</span><span class="sty-k">YOUR WEEK</span><b class="sty-n" data-to="' + d.week.reduce((a, b) => a + b, 0) + '">0</b></div><div class="sty-pn"><div class="sty-l">days played</div><div class="sty-wk">' + d.week.map((k, i) => '<i class="' + (k ? "on" : "") + '" style="--i:' + i + '"><u>' + wkm[i] + '</u></i>').join("") + '</div></div>' },
    { a: "#17131c", share: 1, cw: .4, h: '<div class="sty-pn" style="padding-top:20px"><div class="sty-k">YOURS TO SEND</div><img class="sty-card" alt="share card preview, 9 by 16"><div class="sty-act"><button class="btn p" id="sty_share" type="button">SHARE CARD</button><button class="btn s" id="sty_save" type="button">SAVE 9:16</button><button class="btn s" id="sty_sq" type="button">SAVE SQUARE</button></div>' + ((SAMPLE || d.sample) ? '<div class="sty-s">Card carries the SAMPLE label. Fixture data, not a real user.</div>' : "") + '</div>' },
  ];
  { const RU = ["A day counts when you answer at least one item, by your phone\u2019s date. Missing a day never deletes anything.", "First try means right on the first attempt today. Retries are not counted here.", "Fixed rule: " + d.points + " points from the ten, plus a " + d.bonus + " daily bonus. No random rewards.", "A level is every 150 XP. XP only comes from answers you gave.", "Words you missed come back after 3 days. Words you got first try come back later.", "Days with at least one answer, Monday to Sunday."]; const LV = [d.streak / 7, d.correct / Math.max(1, d.total), d.points / 100, (d.xp % 150) / 150, d.words.length / 10, d.week.reduce((x, y) => x + y, 0) / 7]; beats.forEach((b, i) => { if (RU[i]) b.rule = RU[i]; if (LV[i] !== undefined) b.lv = Math.round(Math.min(1, LV[i]) * 100); }); }
  { const need = [d.streak >= 2, d.total >= 3, d.points > 0, d.xp > 0, d.words.length >= 1, d.week.reduce((x, y) => x + y, 0) >= 2, true]; const keep = beats.filter((b, i) => need[i] !== false); if (keep.length < beats.length) { beats.length = 0; keep.forEach((b) => beats.push(b)); } }
  if (d.music) {
    const M = d.music, sp = (n, txt) => '<a class="sty-sp" href="' + spotUrl(n) + '" target="_blank" rel="noopener noreferrer" aria-label="Open ' + esc(n) + ' on Spotify (opens in a new tab)">' + (txt || "SPOTIFY") + ' \u2197</a>';
    const sTag = '<span class="sty-st">STOCK PHOTO \u00b7 SAMPLE</span>';
    const note = '<div class="sty-s sty-note">EXAMPLE PLAYS, invented names and numbers. Streaming is not connected in this build.</div>';
    const songRows = M.songs.map((s, i) => '<div class="sty-row" style="--i:' + i + '"><span class="sty-ix">' + (i + 1) + '</span><div><b>' + esc(s.t) + '</b><small>' + esc(s.a) + ' \u00b7 ' + s.p + ' plays</small></div>' + sp(s.a.split(",")[0].trim()) + '</div>').join("");
    const artRows = M.artists.slice(0, 3).map((s, i) => '<div class="sty-row" style="--i:' + i + '"><span class="sty-mono">' + esc(s.n.split(" ").map((w) => w[0]).slice(0, 2).join("")) + '</span><div><b>' + esc(s.n) + '</b><small>' + s.p + ' streams this month</small></div>' + sp(s.n) + '</div>').join("");
    const missRows = M.missed.map((s, i) => '<div class="sty-row" style="--i:' + i + '"><span class="sty-ix">\u00d7</span><div><b>' + esc(s.t) + '</b><small>' + esc(s.w) + ' \u00b7 you said yes, did not go</small></div></div>').join("");
    beats.splice(5, 0,
      { a: "#2448D6", act: 1, g: String(M.streams), cw: 1.45, h: '<div class="sty-slab"><img class="sty-img" src="faces/scene_street.jpg" alt="">' + sTag + '<span class="sty-k">SONGS</span><b class="sty-n" data-to="' + M.streams + '">0</b></div><div class="sty-pn"><div class="sty-l">Zulu songs you streamed this year</div><div class="sty-rows">' + songRows + '</div>' + note + '</div>' },
      { a: "#4B73FF", act: 1, g: String(M.artists.length), cw: .47, h: '<div class="sty-slab"><img class="sty-img" src="faces/scene_soccer.jpg" alt="">' + sTag + '<span class="sty-k">ARTISTS</span><b class="sty-n" data-to="' + M.artists.length + '">0</b></div><div class="sty-pn"><div class="sty-l">Zulu artists you supported this month</div><div class="sty-rows">' + artRows + '</div>' + note + '</div>' },
      { a: "#0F1F66", act: 1, g: String(M.missed.length), cw: .47, h: '<div class="sty-slab"><img class="sty-img" src="faces/scene_gather.jpg" alt="">' + sTag + '<span class="sty-k">PLANS</span><b class="sty-n" data-to="' + M.missed.length + '">0</b></div><div class="sty-pn"><div class="sty-l">Plans that didn\u2019t pan out</div><div class="sty-s" style="margin:0 0 8px">Confirmed, not attended. No streak lost.</div><div class="sty-rows">' + missRows + '</div><button class="btn p sty-find" type="button" id="sty_find">FIND ANOTHER PLAN</button></div>' });
  }
  let snd = false, actx = null, rvCur = null, rvVm = null;
  const blip = (n) => { if (!snd) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o2 = actx.createOscillator(), g2 = actx.createGain(); o2.type = "triangle"; o2.frequency.value = 330 * Math.pow(1.122, n * 2); g2.gain.setValueAtTime(.0001, actx.currentTime); g2.gain.exponentialRampToValueAtTime(.12, actx.currentTime + .03); g2.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + .35); o2.connect(g2); g2.connect(actx.destination); o2.start(); o2.stop(actx.currentTime + .4); } catch (e) {} if (navigator.vibrate) navigator.vibrate(12); };
  const ov = document.createElement("div"); ov.id = "story"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Daily recap");
  ov.innerHTML = '<div class="sty-seg">' + beats.map(() => '<i><b></b></i>').join("") + '</div><button class="sty-x" type="button" aria-label="Close recap">\u00d7</button><button class="sty-snd" id="sty_snd" type="button" aria-pressed="false" aria-label="Sound and haptics off">SOUND OFF</button>' + tag + '<div class="sty-stage"></div><div class="sty-nav"><span id="sty_prev"></span><span id="sty_next"></span></div>';
  document.body.appendChild(ov);
  let cur = -1, timer = null, t0 = 0, left = 0, paused = false; const DUR = 3800, stage = ov.querySelector(".sty-stage"), segs = ov.querySelectorAll(".sty-seg i");
  const closeRcpt = () => { const r = ov.querySelector(".sty-rcpt"); if (r) { r.remove(); resume(); } };
  const openRcpt = () => { pause(); if (ov.querySelector(".sty-rcpt")) return; const mx = Math.max.apply(null, d.dayXp.concat([1])); const r = document.createElement("div"); r.className = "sty-rcpt";
    r.innerHTML = '<div class="rc-h"><b>Receipts</b>' + (SAMPLE ? '<span class="sty-tag" style="position:static">SAMPLE</span>' : "") + '<button type="button" class="rc-x" aria-label="Close receipts">\u00d7</button></div>' + (beats[cur] && beats[cur].rule ? '<div class="rc-rule"><u>HOW THIS WAS COUNTED</u><p>' + beats[cur].rule + '</p><small>Only your own answers on this device are used.</small></div>' : "") + '<div class="rc-k">XP per day, this week</div><div class="rc-days">' + d.dayXp.map((v, i) => '<div><i style="height:' + Math.round(v / mx * 100) + '%"></i><b>' + (v || "") + '</b><u>' + "MTWTFSS"[i] + '</u></div>').join("") + '</div><div class="rc-sum">Week total ' + d.dayXp.reduce((a, b) => a + b, 0) + ' XP \u00b7 banked ' + d.xp + ' XP</div><div class="rc-k">PER WORD</div><div class="rc-words">' + d.wordRows.map((x) => '<div><b>' + esc(x.w) + '</b><span>first seen ' + esc(x.f) + ' \u00b7 ' + (x.r ? 'kept ' + x.r + msg.time(x.r) : 'missed, restart the run') + '</span><em>next due ' + esc(x.n) + '</em></div>').join("") + '</div>' + (REVIEW ? '<span class="ztag">Draft, not speaker-checked</span>' : "");
    ov.appendChild(r); r.querySelector(".rc-x").addEventListener("click", closeRcpt); };
  const go = (n) => {
    ov.classList.remove("rv"); if (rvCur) { try { rvCur.cleanup(); } catch (e) {} rvCur = null; rvVm = null; }
    if (n < 0) n = 0; if (n >= beats.length) { closeStory(); return; }
    ov.classList.toggle("last", !!beats[n].share); ov.classList.toggle("act", !!beats[n].act); cur = n; clearTimeout(timer); closeRcpt(); blip(n); const b = beats[n]; ov.style.setProperty("--a", b.a);
    segs.forEach((s, i) => { s.className = i < n ? "sgs" : i === n ? "sgc" : ""; const bar = s.firstChild; bar.style.animation = "none"; void bar.offsetWidth; if (i === n && !b.share) bar.style.animation = still ? "none" : "stysegfill " + DUR + "ms linear forwards"; });
    stage.className = "sty-stage"; void stage.offsetWidth; stage.innerHTML = '<div class="sty-beat">' + b.h + (b.share || b.act ? "" : '<button class="sty-rc" type="button">RECEIPTS \u203A</button>') + '</div>'; stage.className = "sty-stage in";
    { const nn = stage.querySelector(".sty-n"), sl = stage.querySelector(".sty-slab"); if (nn) { nn.style.fontSize = Math.round(Math.min(innerWidth * .9 / (b.cw * 1.0 + .05), innerHeight * (b.act ? .24 : .5))) + "px"; sl.setAttribute("data-g", b.g); } }
    { const sl2 = stage.querySelector(".sty-slab"); if (sl2 && !still && Q.get("rive") !== "0") rvLoad().then((R) => { if (!R || cur !== n || !sl2.isConnected) return; const cv = document.createElement("canvas"); cv.className = "sty-rv"; sl2.insertBefore(cv, sl2.firstChild);
      try { const rv = new R.Rive({ src: "rive/beat.riv", canvas: cv, autoplay: true, stateMachines: "Beat", autoBind: true, layout: new R.Layout({ fit: R.Fit.Fill }), onLoad: () => { rv.resizeDrawingSurfaceToCanvas(); const vm = rv.viewModelInstance; if (vm) { vm.number("xp").value = IN.xp; vm.number("streak").value = IN.streak; vm.number("correct").value = IN.correct; vm.color("accent").value = (0xff000000 | parseInt(b.a.slice(1), 16)) >>> 0; } ov.classList.add("rv"); rvCur = rv; rvVm = vm; }, onLoadError: () => { cv.remove(); } }); } catch (e) { cv.remove(); } }); }
    { const sl3 = stage.querySelector(".sty-slab"); if (sl3 && b.lv !== undefined && !still && Q.get("rive") !== "0") rvLoad().then((R) => { if (!R || cur !== n || !sl3.isConnected) return; const cv2 = document.createElement("canvas"); cv2.width = 600; cv2.height = 600; cv2.className = "sty-halo"; sl3.appendChild(cv2); try { const rh = new R.Rive({ src: "rive/contour.riv", canvas: cv2, autoplay: true, stateMachines: "Contour", autoBind: true, layout: new R.Layout({ fit: R.Fit.Contain }), onLoad: () => { const vm = rh.viewModelInstance; if (vm) { vm.number("level").value = 0; let t0c = performance.now(); const stp = (tm) => { const k = Math.min(1, (tm - t0c) / 900); vm.number("level").value = b.lv * (1 - Math.pow(1 - k, 3)); if (k < 1 && cv2.isConnected) requestAnimationFrame(stp); }; requestAnimationFrame(stp); } sl3.classList.add("hasct"); }, onLoadError: () => cv2.remove() }); } catch (e) { cv2.remove(); } }); }
    const rcb = stage.querySelector(".sty-rc"); if (rcb) rcb.addEventListener("click", () => openRcpt());
    for (const el of stage.querySelectorAll("[data-to]")) storyCount(el, Number(el.dataset.to), 1100);
    if (b.share) { const c = drawCard(d); const im = stage.querySelector(".sty-card"); const draw = () => { im.src = drawCard(d).toDataURL("image/png"); }; if (document.fonts && document.fonts.load) document.fonts.load("100px Anton").then(draw, draw); else draw();
      const blobOf = () => new Promise((res) => drawCard(d).toBlob(res, "image/png"));
      $("sty_sq").addEventListener("click", () => drawCardSq(d).toBlob((bl) => { const a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = "iqhoshambazo-recap-square.png"; a.click(); }, "image/png"));
      $("sty_save").addEventListener("click", () => blobOf().then((bl) => { const a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = "iqhoshambazo-recap.png"; a.click(); }));
      $("sty_share").addEventListener("click", () => blobOf().then((bl) => { const f = new File([bl], "iqhoshambazo-recap.png", { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: "Daily isiZulu" }).catch(() => {}); else { const a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = "iqhoshambazo-recap.png"; a.click(); } }));
      return; }
    left = DUR; t0 = Date.now(); timer = setTimeout(() => go(cur + 1), DUR); const mine = cur; setTimeout(() => { if (cur === mine && !paused) { stage.classList.add("out"); try { if (rvVm) rvVm.boolean("leaving").value = true; } catch (e) {} } }, DUR - 380);
  };
  const pause = () => { if (paused || beats[cur].share) return; paused = true; clearTimeout(timer); left = Math.max(300, DUR - (Date.now() - t0)); ov.classList.add("hold"); segs[cur].firstChild.style.animationPlayState = "paused"; };
  const resume = () => { if (!paused) return; paused = false; ov.classList.remove("hold"); segs[cur].firstChild.style.animationPlayState = "running"; t0 = Date.now() - (DUR - left); timer = setTimeout(() => go(cur + 1), left); };
  let down = 0, held = false;
  ov.querySelector(".sty-nav").addEventListener("pointerdown", () => { down = Date.now(); held = false; setTimeout(() => { if (down) { held = true; pause(); } }, 220); });
  const up = (dir) => () => { const was = held; down = 0; if (was) { resume(); return; } if (paused) resume(); go(cur + dir); };
  $("sty_next").addEventListener("pointerup", up(1)); $("sty_prev").addEventListener("pointerup", up(-1));
  ov.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#sty_find")) { closeStory(); openNear("c"); } });
  ov.querySelector(".sty-x").addEventListener("click", closeStory);
  $("sty_snd").addEventListener("click", () => { snd = !snd; const b2 = $("sty_snd"); b2.setAttribute("aria-pressed", String(snd)); b2.textContent = snd ? "SOUND ON" : "SOUND OFF"; b2.setAttribute("aria-label", snd ? "Sound and haptics on" : "Sound and haptics off"); if (snd) blip(cur); });
  ov.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") go(cur + 1); else if (e.key === "ArrowLeft") go(cur - 1); else if (e.key === "Escape") closeStory(); });
  if (REVIEW && Q.get("rcpt")) setTimeout(() => openRcpt(), 900);
  if (REVIEW && Q.get("rc")) setTimeout(() => openRcpt(), 1500);
  go(REVIEW && Q.get("beat") ? Math.min(beats.length - 1, Number(Q.get("beat")) || 0) : 0);
}
function closeStory() { const o = $("story"); if (o) o.remove(); }
function rippleAt(el) { if (!REVIEW || !el) return; const r = el.getBoundingClientRect(); const d = document.createElement("div"); d.className = "tapripple"; d.style.left = (r.left + r.width / 2 - 7) + "px"; d.style.top = (r.top + r.height / 2 - 7) + "px"; document.body.appendChild(d); setTimeout(() => d.remove(), 700); }
document.addEventListener("click", (e) => { const d = e.target.closest && e.target.closest("#ai_del"); if (d) { const m = $("ai_delmsg"); if (d.dataset.armed !== "1") { d.dataset.armed = "1"; d.textContent = "Tap again to delete everything"; if (m) m.textContent = "This removes your words, streak, progress and settings from this phone. It cannot be undone."; setTimeout(() => { if (d.isConnected) { d.dataset.armed = "0"; d.textContent = "Delete all data on this phone"; if (m) m.textContent = ""; } }, 6000); return; } try { const ks = []; for (let i = 0; i < localStorage.length; i++) ks.push(localStorage.key(i)); ks.forEach((k) => { if (k === HK || k.indexOf("pack:") === 0) localStorage.removeItem(k); }); } catch (err) {} location.reload(); return; } const b = e.target.closest && e.target.closest(".aisw"); if (!b) return; const k = b.dataset.ai, v = b.getAttribute("aria-checked") !== "true"; aiSet(k, v); if (k === "sig" && !v) { const h = habit(); delete h.sig; save(h); } const open = !$("mt_you").hidden; renderMe(); if (open) { const t = document.querySelector('[data-m="mt_you"]'); if (t) t.click(); const nb = document.querySelector('.aisw[data-ai="' + k + '"]'); if (nb) nb.focus(); } });
function aiPanel() {
  const h = habit(), sc = aiOn("sched"), sg = aiOn("sig"), n = Object.keys(h.srs || {}).length, t = Date.now(), due = Object.keys(h.srs || {}).filter((k) => srsDue(h.srs[k], t)).length;
  const sw = aiSwitchHtml;
  let sig = "";
  if (sg) { const g = h.sig; if (g && g.tod.some((x) => x > 0)) { const names = ["morning", "afternoon", "evening", "night"], top = g.tod.indexOf(Math.max.apply(null, g.tod)); const worst = Object.keys(g.cls).filter((k) => g.cls[k][0] >= 3).sort((x, y) => g.cls[y][1] / g.cls[y][0] - g.cls[x][1] / g.cls[x][0])[0]; sig = '<p class="ai-s">On this phone: you answer most in the ' + names[top] + (worst && g.cls[worst][1] > 0 ? ". Most misses so far: class " + esc(String(worst)) + "." : ".") + '</p>'; } else sig = '<p class="ai-s">Nothing learned yet. Signals fill in as you answer.</p>'; }
  return '<section class="aip" aria-label="Smart review"><div class="mh">Smart review <span class="tag">ON THIS PHONE</span></div>' +
    sw("sched", sc, "Adaptive review", sc ? "Words come back when you are about to forget them, based on your answers. " + n + " tracked, " + due + " due." : "Off. Missed words come back on the fixed schedule.") +
    sw("sig", sg, "Personal signals", "Notes when you practise and what you miss, on this phone only. Off by default. Used for nothing yet except the line below.") + sig +
    '<p class="ai-n">This is a small scheduler that learns from your answers, not an AI assistant. Nothing leaves your phone. Starting values are hand-set, not trained.</p>' +
    '<button type="button" class="aidel" id="ai_del">Delete all data on this phone</button><p class="ai-n" id="ai_delmsg" aria-live="polite"></p>' +
    '<div class="aiex-slot" id="aiex_slot" hidden></div></section>';
}
function renderMe() {
  const h = (REVIEW && Q.get("empty") === "1") ? {} : habit(), xp = h.xp || 0, into = xp % 150;
  const words = h.words || [], nu2 = nextUnlock(xp);
  const C = 2 * Math.PI * 26, off = 0;
  const ring = '<svg class="lvlring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" class="lrbg"/><circle cx="32" cy="32" r="26" class="lrfg" style="stroke-dasharray:' + C.toFixed(1) + ';stroke-dashoffset:' + off.toFixed(1) + '"/></svg>';
  $("me").innerHTML = '<div class="mhead"><div class="mav">' + ring + '<div class="mavc">' + myFaceHtml() + "</div></div>" +
    '<div class="mid"><h1>You' + (SAMPLE ? ' <span class="tag">SAMPLE</span>' : "") + '</h1><div class="mlev">Level ' + level(xp) + " · " + xp + ' XP</div><div class="xp"><i style="width:' + (into / 150 * 100) + '%"></i></div><small>' + (150 - into) + " XP to level " + (level(xp) + 1) + "</small></div></div>" +
    '<div class="mtabs" role="tablist"><button type="button" class="on" data-m="mt_words">WORDS</button><button type="button" data-m="mt_prog">PROGRESS</button><button type="button" data-m="mt_you">YOU</button></div>' +
    '<div class="wpanel" id="mt_words">' +
      '<div class="mh">Your words · ' + words.length + "</div>" +
      (words.length ? '<div class="wgrid2">' + words.slice(-24).reverse().map((w) => { const hd2 = (h.hard || {})[w], kd = (h.wmeta || {})[w], dd = kd ? Math.max(0, Math.round((new Date(dkey(new Date())) - new Date(kd)) / 864e5)) : -1; const mt = hd2 ? "due again" : dd < 0 ? "kept" : dd === 0 ? "kept today" : "kept " + dd + "d ago"; return '<button type="button" class="wtile" data-w="' + esc(w) + '"><b>' + esc(w) + '</b><small' + (hd2 ? ' class="due"' : "") + '>' + mt + '</small></button>'; }).join("") + "</div>" : '<div class="mempty"><b>No words yet.</b><span>Every right answer drops its word here. Your first is one two-minute drill away.</span><button type="button" onclick="document.querySelector(\'[data-t=practice],#tab_practice\')&&document.querySelector(\'[data-t=practice],#tab_practice\').click()">START A DRILL</button></div>') +
      '<p style="color:var(--mut);font-size:12px;margin-top:10px">Tap a word for its sheet: meaning, family, when you last kept it.</p>' +
    "</div>" +
    '<div class="wpanel" id="mt_prog" hidden>' +
      '<div class="srail">' +
        '<div class="schip"><b>' + streakNow() + "</b><span>day streak</span></div>" +
        '<div class="schip"><b>' + (h.best || 0) + "</b><span>longest</span></div>" +
        '<div class="schip"><b>' + (h.games || 0) + "</b><span>rounds</span></div>" +
        '<div class="schip"><b>' + (h.correct || 0) + "</b><span>right</span></div>" +
        ((h.hints || 0) > 0 ? '<div class="schip"><b>' + h.hints + "</b><span>hints</span></div>" : "") +
      "</div>" +
      '<div class="seg" role="tablist"><button type="button" class="on" data-p="pwk">WEEK</button><button type="button" data-p="pmo">STREAK CALENDAR</button></div>' +
      '<div id="pwk">' + weekChart() + "</div>" +
      '<div id="pmo" hidden><div class="rcard" style="margin-top:0;box-shadow:none"><div class="t1">STREAK CALENDAR</div>' + monthGrid() + '<div class="calleg"><span><i class="on"></i>played</span><span><i class="td"></i>today</span><span><i></i>not yet</span></div></div></div>' +
    '<p style="color:var(--mut);font-size:12.5px;margin-top:12px;line-height:1.5">Daily goal 120 XP. Any completed ten keeps your streak: the goal is a target, not a minimum. The +20 XP daily bonus is a fixed rule: it lands on your first completed ten of the day.</p>' +
    "</div>" +
    '<div class="wpanel" id="mt_you" hidden>' + aiPanel() +
      (nu2 ? '<div class="feed"><b>Next unlock at level ' + nu2.l + ": " + nu2.t + "</b><br>" + nu2.d + "</div>" : "") +
      (habit().secLater ? '<div class="feed"><b>Security: finish setting up</b><br>You chose set up later for two-step sign-in and your passkey. It takes a minute.<button class="btn p" id="secgo2" type="button" style="margin-top:10px">FINISH SECURITY SETUP</button></div>' : "") +
      '<div class="mh">Streak savers</div><div class="li"><span class="n">' + flame("#2F5BFF", 20) + '</span><div class="t">Streak freeze × ' + (h.freeze || 0) + "<small>Earned every 7 days of streak. Auto-saves one missed day.</small></div></div>" +
      trailHtml(xp) +
      '<div class="mh">Badges</div><div class="badges">' + BADGES.map((b) => '<div class="bdg' + (b.has(h) ? " got" : "") + '"><i>' + badgeSvg(b.has(h)) + "</i>" + b.n + "</div>").join("") + "</div>" +
      '<button class="btn" id="ameth" type="button">ACCOUNTS AND SIGN-IN</button><button class="btn" id="chav" type="button">CHANGE AVATAR</button>' +
      '<p style="color:var(--mut);font-size:12px;margin-top:10px">One look: a bright paper shell, tuned for day reading.</p><p style="color:#888;font-size:12px;margin-top:18px">On this device until you sign in. All isiZulu text and audio, and the draft rules from cited grammars, are pending approval by a first-language isiZulu speaker before release.</p>' +
    "</div>";
  const sr2 = $("me").querySelector(".srail"); if (sr2) sr2.classList.toggle("more", sr2.scrollWidth > sr2.clientWidth + 4);
  const sc0 = document.querySelector(".scue"); if (sc0) sc0.remove();
  const sc = document.createElement("div"); sc.className = "scue"; sc.innerHTML = '<span>&#8595;</span>';
  const scUp = () => { const more = document.documentElement.scrollHeight - (window.scrollY || 0) - window.innerHeight, you = document.getElementById("mt_you"); sc.classList.toggle("on", more > 260 && !!you && !you.hidden); };
  document.body.appendChild(sc); scUp(); setTimeout(scUp, 300); window.addEventListener("scroll", scUp, { passive: true }); window.addEventListener("resize", () => setTimeout(trailWires, 0));
  const mts = $("me").querySelectorAll(".mtabs button");
  for (const mb of mts) mb.addEventListener("click", () => { for (const x of mts) x.classList.remove("on"); mb.classList.add("on"); for (const pn of $("me").querySelectorAll(".wpanel")) pn.hidden = pn.id !== mb.dataset.m; buzz(8); setTimeout(trailWires, 0); });
  const trailWires = () => { const you2 = $("mt_you"); if (!you2 || you2.hidden) return; const tr = you2.querySelector(".trail"); if (!tr) return; tr.querySelectorAll(".tw").forEach((w) => w.remove()); const nodes = Array.from(tr.querySelectorAll(".tnode .tn")); if (nodes.length < 2) return; const trc = tr.getBoundingClientRect(); for (let i = 0; i + 1 < nodes.length; i++) { const a = nodes[i].getBoundingClientRect(), b = nodes[i + 1].getBoundingClientRect(); const x1 = a.left - trc.left + a.width / 2, y1 = a.top - trc.top + a.height / 2, x2 = b.left - trc.left + b.width / 2, y2 = b.top - trc.top + b.height / 2; const w = document.createElement("div"); w.className = "tw"; w.style.left = x1 + "px"; w.style.top = (y1 - 1.5) + "px"; w.style.width = Math.hypot(x2 - x1, y2 - y1) + "px"; w.style.transform = "rotate(" + Math.atan2(y2 - y1, x2 - x1) + "rad)"; tr.appendChild(w); } };
  const openTab = (id) => { for (const x of mts) x.classList.toggle("on", x.dataset.m === id); for (const pn of $("me").querySelectorAll(".wpanel")) pn.hidden = pn.id !== id; scUp(); setTimeout(trailWires, 0); };
  if (DEMO === "wordsheet") openTab("mt_words");
  if (DEMO === "meprog") openTab("mt_prog");
  if (DEMO === "meyou") openTab("mt_you");
  if (REVIEW && Q.get("scrolly")) setTimeout(() => { window.scrollTo(0, Number(Q.get("scrolly")) || 0); scUp(); }, 400);
  $("chav").addEventListener("click", () => { patch({ av: (myAv() + 1) % 4 }); renderMe(); });
  if ($("secgo2")) $("secgo2").addEventListener("click", () => { buzz(8); renderAuth("2fa"); });
  if ($("ameth")) $("ameth").addEventListener("click", () => { buzz(8); renderAuth("methods"); });
  for (const sb2 of $("me").querySelectorAll(".seg button")) sb2.addEventListener("click", () => { for (const x of $("me").querySelectorAll(".seg button")) x.classList.remove("on"); sb2.classList.add("on"); $("pwk").hidden = sb2.dataset.p !== "pwk"; $("pmo").hidden = sb2.dataset.p !== "pmo"; buzz(8); });
  for (const ws of $("me").querySelectorAll(".wtile[data-w]")) ws.addEventListener("click", () => wordSheet(ws.dataset.w));
  if (DEMO === "wordsheet" && words.length) wordSheet(words[words.length - 1]);
}

/* ---- tonight's situation: one errand, rehearsed (Astra round) ---- */
const SITU = {
  title: "Ask a friend what time the music starts",
  place: "Gig night \u00b7 Durban",
  speakers: [{ n: "Zanele", role: "asks", img: "face_b33.jpg" }, { n: "Lunga", role: "answers", img: "face_b24.jpg" }],
  lines: [
    { sp: 0, zu: "Sawubona, Lunga!", en: "Hello, Lunga!" },
    { sp: 1, zu: "Yebo, Zanele!", en: "Hey, Zanele!" },
    { sp: 0, zu: "Iqembu lidlala nini?", en: "When does the band start?", target: true },
    { sp: 1, zu: "Ngo-7 ebusuku.", en: "At 7 in the evening." },
  ],
  check: { q: "What time does the music start?", opts: ["7 in the evening", "9 in the morning", "5 in the afternoon"], a: 0 },
};
function sayZu(text, btn) { try { const u = new SpeechSynthesisUtterance(text); u.lang = "zu-ZA"; u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); playWave(btn, text.length * 95 + 500); } catch (e) {} }
function sceneIntro() {
  header(); $("banner").className = "banner"; $("banner").innerHTML = "";
  $("hero").innerHTML = '<div class="scpair">' + SITU.speakers.map((s) => '<div class="scp">' + faceImg(s.img, s.n) + "<b>" + s.n + "</b><small>" + s.role + "</small></div>").join("") + "</div>" + '<div class="scplace">' + esc(SITU.place) + "</div>";
  $("q").innerHTML = '<span class="rtype">TONIGHT\u2019S ERRAND</span><br>' + esc(SITU.title) + '.' + '<div class="picnote" style="text-align:left;margin-top:10px">Illustrative photos - Zanele and Lunga are fictional practice partners.</div>' + (REVIEW ? '<span class="fixchip">fixture: isiZulu lines pending native-speaker review</span>' : "");
  const o = $("opts"); o.className = ""; o.innerHTML = '<div class="scn" id="scn"></div><div class="scheck" id="scheck"></div><button class="start" id="gorehearse" type="button">REHEARSE IT</button>';
  const scn = $("scn");
  SITU.lines.forEach((L) => {
    const row = document.createElement("button"); row.type = "button"; row.className = "sline" + (L.target ? " target" : "");
    row.innerHTML = '<span class="sa">' + faceImg(SITU.speakers[L.sp].img, SITU.speakers[L.sp].n) + '</span><span class="sb"><b>' + esc(L.zu) + "</b><small>" + esc(L.en) + '</small></span><span class="splay">LISTEN</span>';
    row.addEventListener("click", () => sayZu(L.zu));
    scn.appendChild(row);
  });
  const ck = $("scheck");
  ck.innerHTML = '<div class="scq">Listening check: no XP<br><b>' + esc(SITU.check.q) + "</b></div>" + SITU.check.opts.map((t, i) => '<button class="scopt" type="button" data-i="' + i + '">' + esc(t) + "</button>").join("");
  let ckDone = false;
  for (const b of ck.querySelectorAll(".scopt")) b.addEventListener("click", () => {
    if (ckDone) return; ckDone = true; const okc = Number(b.dataset.i) === SITU.check.a;
    b.classList.add(okc ? "right" : "wrong"); if (!okc) { const rb = ck.querySelector('[data-i="' + SITU.check.a + '"]'); if (rb) rb.classList.add("right"); }
    ck.insertAdjacentHTML("beforeend", '<div class="scfb">' + (okc ? "You heard it: " : "Not quite: it\u2019s ") + esc(SITU.check.opts[SITU.check.a]) + ". Replay any line above.</div>");
    buzz(okc ? 18 : [30, 40, 30]);
  });
  if (REVIEW && Q.get("wave") === "1") { const tl = scn.querySelector(".sline.target .wave"); if (tl) tl.classList.add("play"); }
  $("gorehearse").addEventListener("click", () => show(0));
}

/* ---- lesson run ---- */
let seed = 0, rounds = [], types = [], n = 0, points = 0, right = 0, combo = 0, bestCombo = 0, locked = false, log = [], mode = "daily", built = [], rightWords = [], warm = 0;
let drill = false, firstTryRight = 0;
let sceneNext = false;
function attemptKey(r, i) { return [mode, seed, i, r.class, r.expected].join(":"); }
function skipEntry(r, i) { const e = (habit().attempts || {})[attemptKey(r, i)]; return !!(e && e.misses >= 3); }
const TYPES = ["pick", "pick", "build", "pick", "pick", "build", "pick", "pick", "build", "pick"];
function plainRule(r) { return "For " + esc(r.noun) + ", this draft class " + esc(String(r.class)) + " rule expects " + esc(r.expected) + "-."; }
function header() { $("streak").innerHTML = "<div>" + (n + 1) + "<small>of " + TOTAL + "</small></div>" + ((!REVIEW && streakNow() > 0) ? flame("var(--mag)") + "<div>" + streakNow() + "<small>day streak</small></div>" : ""); $("fill").style.width = (n / TOTAL * 100) + "%"; }
function begin(sd, m) {
  seed = sd; mode = m; drill = (m === "daily" && sd !== dailySeed()); firstTryRight = 0; rounds = seededRounds(seed, TOTAL);
  if (m !== "daily") { const hl = hardList(); if (hl.length) { const all = allRounds(); const hard = hl.map((w) => all.find((x) => x.noun === w)).filter(Boolean); rounds = hard.concat(rounds.filter((r) => hl.indexOf(r.noun) < 0)).slice(0, TOTAL); } } types = rounds.map((_, i) => m === "pick" ? "pick" : m === "build" ? "build" : TYPES[i]);
  if (m === "daily" && hardList().length > 0) { const hw = allRounds().find((x) => x.noun === hardList()[0]); if (hw) rounds = [hw].concat(rounds.filter((r) => r.noun !== hw.noun)).slice(0, TOTAL); }
  n = 0; points = 0; right = 0; combo = 0; bestCombo = 0; log = []; rightWords = []; warm = (m === "daily" && hardList().length > 0) ? 1 : 0;
  if (warm) types[0] = "build";
  types = drillTypes(rounds, types);
  view("play");
  if (m === "daily" && (DEMO === "sceneintro" || DEMO === "scenecheck" || sceneNext || (REVIEW && Q.get("scene") === "1"))) { sceneNext = false; sceneIntro(); } else show(0);
}
function show(i) {
  if (skipEntry(rounds[i], i)) { if (i + 1 < TOTAL) { show(i + 1); return; } finish(right, TOTAL); return; }
  n = i; locked = false; built = []; const r = rounds[i], p = PAL[i % 3], pl = $("play");
  for (const k of ["hb", "ht", "bb", "bt"]) pl.style.setProperty("--" + k, p[k]);
  pl.classList.remove("locked");
  const hd = $("hand"); if (hd) { hd.innerHTML = ""; hd.hidden = true; } const oh = document.querySelector("#sheet > .hintbtn"); if (oh) oh.remove();
  $("hero").innerHTML = '<div class="lcard"><div class="lart" aria-hidden="true"><span>' + esc(String(r.noun).slice(0, 1).toUpperCase()) + '</span></div><div class="lb"><span class="lchip">' + (warm && i === 0 ? "REVIEW · NO POINTS" : (i + 1) + " OF " + TOTAL) + '</span>' + (SAMPLE ? ' <span class="tag">SAMPLE</span>' : "") + '<div class="lw">' + esc(r.noun) + '</div><div class="lgl">' + esc(r.gloss) + '</div><button class="listen" id="listen" type="button">LISTEN' + waveHtml() + '</button>' + (REVIEW ? '<span class="ztag">isiZulu · Draft, not speaker-checked</span>' : "") + '</div></div>';
  const sayIt = () => { try { const u = new SpeechSynthesisUtterance(r.noun); u.lang = "zu-ZA"; u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} };
  if (window.speechSynthesis) $("listen").addEventListener("click", () => { sayIt(); playWave($("listen"), r.noun.length * 95 + 500); }); else $("listen").hidden = true;
  if (REVIEW && Q.get("wave") === "1") { const w0 = $("listen").querySelector(".wave"); if (w0) w0.classList.add("play"); }
  $("banner").className = "banner"; $("banner").innerHTML = ""; header();
  if (types[i] === "pick") {
    $("q").innerHTML = (warm && i === 0 ? "From before: which start goes with " + esc(r.noun) + "?" : "Which start goes with " + esc(r.noun) + "?");
    $("opts").className = "opts"; $("opts").innerHTML = "";
    for (const c of seededChips(r, seed, i + 1)) { const b = document.createElement("button"); b.type = "button"; b.className = "opt"; b.textContent = c.form.replace(/-/g, "") + "-"; b.dataset.form = c.form; b.addEventListener("click", () => { buzz(8); answer(c.form, b); }); $("opts").appendChild(b); }
  } else {
    $("q").innerHTML = (warm && i === 0 ? "From before: build the start that goes with " + esc(r.noun) + " again." : "Build the start that goes with " + esc(r.noun) + ".");
    const exp = String(r.expected).replace(/-/g, ""), rnd = mulberry32((seed ^ Math.imul(i + 7, 0x9e3779b1)) >>> 0);
    const parts = buildParts(exp), pool = ["u", "mu", "a", "ba", "i", "si", "zi", "lu", "li", "bu", "ku", "ma"].filter((c) => parts.indexOf(c) < 0);
    const tiles = parts.slice();
    while (tiles.length < parts.length + 2 && pool.length) tiles.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    for (let a = tiles.length - 1; a > 0; a--) { const b = Math.floor(rnd() * (a + 1)); const t = tiles[a]; tiles[a] = tiles[b]; tiles[b] = t; }
    $("opts").className = ""; $("opts").innerHTML = '<div class="rk-t">The bench \u00b7 parts land here</div><div class="slots" id="slots">' + parts.map(() => '<div class="slot"></div>').join("") + '</div><div class="rk-t">The rack \u00b7 decoys included</div><div class="rack"><div class="tiles" id="tiles"></div></div>';
    tiles.forEach((c, ti) => { const b = document.createElement("button"); b.type = "button"; b.className = "tile"; b.textContent = c; b.dataset.i = ti; b.addEventListener("click", () => tapTile(b, c, parts)); $("tiles").appendChild(b); });
  }
  const pf = document.createElement("div"); pf.className = "playfoot";
  pf.innerHTML = types[i] === "pick" ? "Tap one start. It answers straight away." : "Tap the two parts in order. The rest are decoys.";
  const hb = document.createElement("button"); hb.type = "button"; hb.className = "hintbtn"; hb.textContent = "Hint";
  hb.addEventListener("click", () => { if (hb.classList.contains("on")) return; hb.classList.add("on"); const h = habit(); h.hints = (h.hints || 0) + 1; save(h); hb.textContent = "Say it slowly, then pick the start that fits."; buzz(8); });
  $("q").insertAdjacentElement("afterend", hb);
  $("opts").appendChild(pf);
}
function buildParts(exp) { exp = String(exp).replace(/-/g, ""); return exp.length > 1 ? [exp.slice(0, 1), exp.slice(1)] : [exp]; }
function tapTile(b, c, parts) {
  if (locked || b.classList.contains("used")) return; buzz(8);
  const slots = $("slots").children, si = built.length;
  built.push(Object.assign({}, { c: c })); b.classList.add("used");
  const fillSlots = () => { for (let i = 0; i < slots.length; i++) { slots[i].textContent = built[i] ? built[i].c : ""; slots[i].classList.toggle("filled", !!built[i]); } };
  const finish = () => { fillSlots(); if (built.length === parts.length) { const word = built.map((x) => x.c).join(""); answer(word, null, word === parts.join("")); } };
  const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, target = slots[si];
  if (still || !target) { finish(); return; }
  const r1 = b.getBoundingClientRect(), r2 = target.getBoundingClientRect();
  const g = b.cloneNode(true); g.classList.remove("used"); g.classList.add("ghost");
  g.style.left = r1.left + "px"; g.style.top = r1.top + "px"; g.style.width = r1.width + "px";
  document.body.appendChild(g);
  requestAnimationFrame(() => requestAnimationFrame(() => { g.style.transform = "translate(" + (r2.left + r2.width / 2 - (r1.left + r1.width / 2)) + "px," + (r2.top + r2.height / 2 - (r1.top + r1.height / 2)) + "px) rotate(0deg) scale(.78)"; }));
  setTimeout(() => { g.remove(); finish(); }, 310);
}
function markHard(noun, wrong) { const h = habit(); const m = h.hard || {}; if (wrong) m[noun] = (m[noun] || 0) + 1; else if (m[noun]) { m[noun] -= 1; if (m[noun] <= 0) delete m[noun]; } h.hard = m; save(h); }
/* Smart review (on this phone only). Two switches in Me. sched: default on. sig: default off, opt-in. */
function aiOn(k) { return aiFlag(habit(), k); }
function aiSet(k, v) { const h = habit(); h.ai = h.ai || {}; h.ai[k] = v; save(h); }
function srsRecord(noun, right) { if (!aiOn("sched")) return null; const h = habit(), t = Date.now(); h.srs = h.srs || {}; const c = srsReview(h.srs[noun], right, t); h.srs[noun] = c; save(h); return c; }
function sigRecord(r, right) {
  if (!aiOn("sig")) return;
  const h = habit(), hr = new Date().getHours();
  const g = h.sig || { tod: [0, 0, 0, 0], cls: {} };
  g.tod[hr < 6 ? 3 : hr < 12 ? 0 : hr < 18 ? 1 : 2] += 1;
  const c = g.cls[r.class] || [0, 0];
  c[0] += 1;
  if (!right) c[1] += 1;
  g.cls[r.class] = c; h.sig = g; save(h);
}
function hardList() { const h = habit(), m = h.hard || {}, t = Date.now(); const ks = Object.keys(m); return aiOn("sched") ? ks.filter((k) => srsDue((h.srs || {})[k], t)) : ks; }
function answer(form, btn) {
  if (locked) return; locked = true; $("play").classList.add("locked");
  const pfx = document.querySelector(".playfoot"); if (pfx) pfx.style.display = "none";
  const r = rounds[n], res = checkAnswer(r, form); markHard(r.noun, !res.right); const srsC = srsRecord(r.noun, res.right); sigRecord(r, res.right);
  const hA = habit(), att = hA.attempts || {}, qid = attemptKey(r, n), ent = att[qid] || { tries: 0, misses: 0 };
  ent.tries += 1; if (!res.right) ent.misses += 1; att[qid] = ent;
  const akeys = Object.keys(att); if (akeys.length > 200) { for (const k2 of akeys.slice(0, akeys.length - 200)) delete att[k2]; }
  hA.attempts = att; save(hA);
  const credited = res.right && ent.tries === 1 && ent.misses < 3;
  if (btn) { btn.classList.add(res.right ? "right" : "wrong"); if (res.right) btn.insertAdjacentHTML("beforeend", '<span class="stamp">' + ((warm && n === 0 && mode === "daily") ? "KEPT" : "OWNED") + '</span>'); else { const ok = $("opts").querySelector('[data-form="' + r.expected + '"]'); if (ok) ok.classList.add("right"); } }
  else { const sl = $("slots").children; for (let i = 0; i < sl.length; i++) sl[i].style.color = res.right ? "#2F5BFF" : "#8f0f3f"; if (res.right) $("slots").insertAdjacentHTML("beforeend", '<span class="stamp">' + ((warm && n === 0 && mode === "daily") ? "KEPT" : "OWNED") + '</span>'); }
  if (!btn) { const sx = $("slots"); if (sx) sx.insertAdjacentHTML("afterend", '<div class="verdict ' + (res.right ? "ok" : "no") + '" role="status">' + (res.right ? "Right. " + esc(r.expected) + "- goes with " + esc(r.noun) + "." : "Not quite. You built " + esc(built.map((x) => x.c).join("")) + "-. The start is " + esc(r.expected) + "-.") + "</div>"); }
  buzz(res.right ? 18 : [30, 40, 30]);
  const hb2 = document.querySelector(".hintbtn"); if (hb2) { if (hb2.classList.contains("on")) { hb2.textContent = "Hint used · recorded"; hb2.disabled = true; } else hb2.style.display = "none"; }
  const warmRd = warm && n === 0 && mode === "daily";
  log.push(res.right); if (res.right) { rightWords.push(r.noun); if (!warmRd && credited) { points += 10; right += 1; firstTryRight += 1; } combo += 1; bestCombo = Math.max(bestCombo, combo); } else combo = 0;
  window.__sayNoun = r.noun;
  const lc2 = $("hero").querySelector(".limg");
  if (lc2 && res.right) { const wrap2 = document.createElement("div"); wrap2.innerHTML = myFaceHtml(); const ni2 = wrap2.firstChild; ni2.setAttribute("class", "limg ld"); lc2.replaceWith(ni2); }
  const last = n === TOTAL - 1, b = $("banner");
  b.className = "banner show " + (res.right ? "ok" : "no");
  { const zt0 = $("hero").querySelector(".ztag"); if (zt0) zt0.remove(); }
    b.innerHTML = (warmRd ? '<div class="wtag">Spaced review: no XP</div>' : "") +
    "<h2>" + (warmRd && res.right ? "Kept." : res.right ? "Owned." : (ent.misses >= 3 ? "Moving on." : "Not quite")) + "<span>" + (warmRd ? (srsC ? srsNext(srsC, Date.now()) : (res.right ? "back in 3 days" : "back tomorrow")) : res.right ? (credited ? "+10" + (combo >= 2 ? " · " + combo + " in a row" : "") : "+0 \u00b7 correction only") : "+0") + "</span></h2><p>" + plainRule(r) + (res.right ? (warmRd ? " Kept, no points. It comes back in 3 days, before you forget it." : (credited ? " " + esc(r.noun) + " is in your words now." : " Kept as a correction: first-try scores only, no points on retries.")) : (ent.misses >= 3 ? " Moved on without credit: this one leaves your ten." : "")) + "</p>" +
    (res.right ? "" : '<div class="hints"><div class="hint"><b>1 · SAY IT</b><span>' + esc(r.noun) + ", slowly.</span></div>" +
    '<div class="hint"><b>2 · EXPECTED</b><span>' + esc(r.expected) + "-</span></div>" +
    '<div class="hint"><b>3 · THE RULE</b><span>From the class ' + esc(String(r.class)) + " rule table.</span></div></div>") +
    '<div class="selfrep"><span>Did you know it, or guess? Self-reported, no points.</span><button type="button" data-sr="1">KNEW IT</button><button type="button" data-sr="1">GUESSED</button></div>' +
    (res.right ? "" : '<button class="btn s" type="button" id="retry" style="margin-bottom:8px">TRY AGAIN \u00b7 NO POINTS</button>') +
    '<button class="go" type="button" id="go">' + (last ? "SEE MY SCORE" : (!res.right && ent.misses >= 3 ? "MOVE ON, NO CREDIT" : "CONTINUE")) + "</button>";
  $("opts").insertAdjacentHTML("beforeend", '<div class="sayline"><span>Say it out loud once: <b>' + esc(r.noun) + '</b></span><button class="listen" id="sayagain" type="button">LISTEN' + waveHtml() + '</button></div>');
  const sa = $("sayagain"); if (sa) { if (window.speechSynthesis) sa.addEventListener("click", () => { try { const u = new SpeechSynthesisUtterance(window.__sayNoun || ""); u.lang = "zu-ZA"; u.rate = 0.85; speechSynthesis.cancel(); speechSynthesis.speak(u); playWave(sa, (window.__sayNoun || "").length * 95 + 500); } catch (e) {} }); else sa.hidden = true; }
  for (const sb of b.querySelectorAll("[data-sr]")) sb.addEventListener("click", () => { for (const x of b.querySelectorAll("[data-sr]")) x.classList.remove("sel"); sb.classList.add("sel"); buzz(8); });
  $("fill").style.width = ((n + 1) / TOTAL * 100) + "%";
  $("sheet").scrollIntoView({ block: "start" });
  if ($("retry")) $("retry").addEventListener("click", () => show(n));
  $("go").addEventListener("click", () => (last ? finish(right, TOTAL) : show(n + 1)));
}

/* ---- matching drill ---- */
function beginMatch() {
  const all = allRounds().filter((r, i, a) => a.findIndex((x) => x.expected === r.expected) === i); const rnd = mulberry32(1 + Math.floor(Math.random() * 2147483000));
  const pick = []; while (pick.length < 4 && all.length) pick.push(all.splice(Math.floor(rnd() * all.length), 1)[0]);
  const right2 = pick.slice().sort(() => rnd() - 0.5); let selN = null, done = 0, wrong = 0; log = []; rightWords = [];
  view("play"); const pl = $("play"), p = PAL[2]; for (const k of ["hb", "ht", "bb", "bt"]) pl.style.setProperty("--" + k, p[k]);
  $("hero").innerHTML = '<div class="lcard"><img class="limg" src="faces/face_ma.jpg" alt="Ma asks"><div class="lg"></div><div class="lb"><span class="lchip">MATCH MARATHON</span><div class="lw" style="font-size:40px">Match them</div><div class="lgl">Tap a word, then its start</div></div></div>';
  $("banner").className = "banner"; $("streak").innerHTML = flame("var(--mag)") + "<div>" + (streakNow() > 0 ? streakNow() + "<small>day streak</small>" : "New<small>run today</small>") + "</div>"; $("fill").style.width = "0%";
  $("q").textContent = "Pair each word with the start it takes."; $("opts").className = "pairs"; $("opts").innerHTML = "";
  const L = pick.map((r) => '<button class="tile" data-n="' + esc(r.noun) + '" type="button">' + esc(r.noun) + "</button>"), R = right2.map((r) => '<button class="tile" data-f="' + esc(r.expected) + '" type="button">' + esc(String(r.expected).replace(/-/g, "")) + "-</button>");
  for (let i = 0; i < 4; i++) $("opts").insertAdjacentHTML("beforeend", L[i] + R[i]);
  for (const t of $("opts").querySelectorAll("[data-n]")) t.addEventListener("click", () => { if (t.classList.contains("ok")) return; for (const o of $("opts").querySelectorAll("[data-n]")) o.classList.remove("sel"); t.classList.add("sel"); selN = t; buzz(8); });
  for (const t of $("opts").querySelectorAll("[data-f]")) t.addEventListener("click", () => {
    if (!selN || t.classList.contains("ok")) return; const r = pick.find((x) => x.noun === selN.dataset.n), res = checkAnswer(r, t.dataset.f);
    if (res.right) { selN.classList.remove("sel"); selN.classList.add("ok"); t.classList.add("ok"); done += 1; log.push(true); rightWords.push(r.noun); buzz(18); selN = null; $("fill").style.width = (done / 4 * 100) + "%"; if (done === 4) setTimeout(() => { points = (4 - Math.min(wrong, 4)) * 10; right = Math.max(4 - wrong, 0); finish(right, 4); }, 450); }
    else { wrong += 1; log.push(false); buzz([30, 40, 30]); t.classList.add("bad"); setTimeout(() => t.classList.remove("bad"), 400); }
  });
  if (DEMO === "match") { const ns = $("opts").querySelectorAll("[data-n]"); for (let i = 0; i < 2; i++) { ns[i].click(); const r = pick.find((x) => x.noun === ns[i].dataset.n); $("opts").querySelector('[data-f="' + r.expected + '"]').click(); } ns[2].click(); const r2 = pick.find((x) => x.noun === ns[2].dataset.n); const wf = pick.find((x) => x.expected !== r2.expected).expected; $("opts").querySelector('[data-f="' + wf + '"]').click(); }
}

/* ---- result, confetti, share card ---- */
const ICO_PERSON = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="8" r="3.5"/><path d="M4 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M19 5v6M16 8h6"/></svg>';
const ICO_CHAT = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z"/></svg>';
const ICO_CIRCLES = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="8" cy="9" r="5"/><circle cx="16" cy="15" r="5"/></svg>';
// Coffee meetup exchange. The real pack (isiZulu lines) is not written or reviewed yet, so the public build shows Planned only.
// Review build with ?demo=coffee runs the same code on a PLACEHOLDER pack that contains no isiZulu.
const COFFEE_REAL = { sceneId: "coffee-meetup", revision: 0, status: "planned", hints: [], turns: [] };
const COFFEE_DEMO = { sceneId: "coffee-demo", revision: 1, status: "draft", hints: [{ id: "d1", needs: "demo-miss", text: "[Draft cue text, placeholder]" }], turns: [
  { id: "t1", prompt: "[Draft prompt 1, placeholder, not isiZulu]", accepted: ["[line a]"], knownMisses: [{ text: "[line x]", tag: "demo-miss" }] },
  { id: "t2", prompt: "[Draft prompt 2, placeholder, not isiZulu]", accepted: ["[line b]"], knownMisses: [] }] };
const CKEY = "hl_coffee_save";
function renderCoffee(host) {
  const pack = REVIEW && Q.get("demo") === "coffee" ? COFFEE_DEMO : COFFEE_REAL, hash = packHash(pack);
  let save = null; try { save = JSON.parse(localStorage.getItem(CKEY + pack.sceneId)); } catch (e) { save = null; }
  const sec = document.createElement("section"); sec.className = "bt coffee"; sec.setAttribute("aria-label", "Coffee meetup");
  host.appendChild(sec);
  const label = pack.status === "planned" ? "Planned" : "Draft, not speaker-checked";
  const head = '<span class="bt-kick">Coffee meetup \u00b7 ' + label + "</span>";
  if (!pack.turns.length) { sec.innerHTML = head + "<p>A Saturday coffee exchange with a friend is planned. The isiZulu lines are not written or reviewed yet, so there is nothing to play.</p>"; return; }
  const gate = makeAttemptGate(); let turn = resumeOffer(save, pack, pack.turns.length).turn, draft = null, n = 0, last = null;
  const offer = resumeOffer(save, pack, pack.turns.length).show;
  const paint = () => {
    if (turn >= pack.turns.length) { sec.innerHTML = head + "<p>Meetup finished (placeholder demo). Revision " + pack.revision + " \u00b7 " + hash + "</p>"; return; }
    const t = pack.turns[turn];
    sec.innerHTML = head + (offer && turn === (save && save.turn) ? "<p>Continue coffee meetup, turn " + (turn + 1) + "</p>" : "") + "<p><b>" + esc(t.prompt) + '</b></p><input id="cfin" aria-label="Your reply" autocomplete="off"><div><button class="start" id="cfok" type="button">Confirm</button> <button class="start" id="cfck" type="button" ' + (canCheck(draft) ? "" : "disabled") + ">Check</button></div>" +
      '<p id="cfres" aria-live="polite">' + (last || "") + "</p><small>Revision " + pack.revision + " \u00b7 " + hash + " \u00b7 hints come from the lesson pack; no model writes isiZulu or marks answers.</small>";
    $("cfin").addEventListener("input", () => { draft = null; $("cfck").disabled = true; });
    $("cfok").addEventListener("click", () => { draft = { attemptId: "a" + (++n), text: $("cfin").value, confirmed: true }; $("cfck").disabled = !canCheck(draft); });
    $("cfck").addEventListener("click", () => { if (!canCheck(draft)) return; const d = draft, st = stepCoffee(pack, { sceneId: pack.sceneId, revision: pack.revision, turn, done: false }, d.text, d.attemptId, gate);
      if (st.next) { /* coffee has no XP or due date: the saved record is the turn itself, written in one setItem, or not at all */
        const prev = { sceneId: pack.sceneId, revision: pack.revision, turn, done: false };
        const got = commitAttempt(prev, st.next, (c) => localStorage.setItem(CKEY + pack.sceneId, JSON.stringify(c))); turn = got.turn; draft = null; last = ""; }
      else last = esc(st.label || NO_HINT);
      paint(); });
  };
  paint();
}

function emptyState(icon, head, sub, cta) { return '<div class="empty"><div class="eic">' + icon + "</div><b>" + head + "</b><p>" + sub + "</p>" + (cta || "") + "</div>"; }
function confetti() {
  const c = $("conf"); c.hidden = false; const dpr = 2; c.width = innerWidth * dpr; c.height = innerHeight * dpr; const x = c.getContext("2d");
  const cols = ["#101010", "#ffffff", "#2F5BFF", "#ffb3cd", "#c01368"], ps = [], W = c.width, H = c.height;
  for (let i = 0; i < 110; i++) {
    const left = i % 2 === 0, ang = (55 + Math.random() * 25) * Math.PI / 180, sp = (13 + Math.random() * 15) * dpr;
    ps.push({ x: left ? -12 : W + 12, y: H * (0.6 + Math.random() * 0.3), vx: (left ? 1 : -1) * Math.cos(ang) * sp, vy: -Math.sin(ang) * sp, s: (7 + Math.random() * 9) * dpr / 2, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: cols[i % 5], sh: i % 3, o: 1 });
  }
  const g = 0.5 * dpr, drag = 0.988; let t0 = null;
  const f = (tm) => {
    if (t0 === null) t0 = tm; const el = tm - t0; x.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.vy += g; p.vx *= drag; p.vy *= drag; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      if (el > 2100) p.o = Math.max(0, 1 - (el - 2100) / 700);
      x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = p.o; x.fillStyle = p.c;
      if (p.sh === 0) x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66);
      else if (p.sh === 1) { x.beginPath(); x.arc(0, 0, p.s * .4, 0, 7); x.fill(); }
      else { x.beginPath(); x.moveTo(0, -p.s / 2); x.lineTo(p.s / 2, p.s / 2); x.lineTo(-p.s / 2, p.s / 2); x.closePath(); x.fill(); }
      x.restore();
    }
    if (el < 3000) requestAnimationFrame(f); else c.hidden = true;
  };
  requestAnimationFrame(f);
}
function finish(score, total) {
  const dly = mode === "daily", rec = record(score, points, dly, rightWords, total - warm), e = $("end"); view("end");
  const fh2 = habit(), offer = fh2.forfeitOffer === "1";
  if (!DEMO && !offer) confetti(); else if (DEMO === "done" && Q.get("fx") && !offer) setTimeout(() => confetti(), 6500); buzz([20, 30, 20, 30, 60]);
  const warmAdj = (warm && mode === "daily" && log.length) ? 1 : 0, slog = warmAdj ? log.slice(1) : log, tot = total - warmAdj;
  const wordsX = (DEMO === "done" && SAMPLE) ? ["isicebi", "umuntu", "amaqanda", "iqanda", "abantu", "ukukhanya", "izinja", "izicebi"] : rightWords;
  const sq = (warmAdj ? '<i class="w" title="spaced review, no points"></i>' : "") + slog.map((x) => "<i" + (x ? "" : ' class="x"') + "></i>").join(""), txt = slog.map((x) => (x ? "\uD83D\uDFE9" : "\uD83D\uDFE5")).join(""), missed = slog.filter((x) => !x).length;
  const earned = points + (rec.bonus && !offer ? rec.bonus : 0), dueNow = hardList().length;
  e.innerHTML = '<div class="rs-wrap"><h1 class="rs-score" aria-label="first-try ' + score + ' of ' + tot + '">' + score + "<small> of " + tot + '</small></h1><p class="rs-h">' + (score >= tot * .8 ? "Sharp. Back tomorrow." : score >= tot * .5 ? "Good run. Again tomorrow." : "Every day counts.") + (SAMPLE ? ' <span class="tag">SAMPLE</span>' : "") + '</p>' +
    '<dl class="ledger">' +
    '<div><dt>Streak</dt><dd>' + rec.streak + (rec.streak === 1 ? " day" : " days") + '</dd></div>' +
    '<div><dt>XP earned this round</dt><dd>+' + earned + "" + (warmAdj ? "<small>The spaced-review word is kept but earns no XP.</small>" : "") + '</dd></div>' +
    '<div><dt>Current level</dt><dd>' + level(habit().xp) + " \u00b7 " + habit().xp + ' XP</dd></div>' +
    (dueNow ? '<div><dt>Words due</dt><dd>' + dueNow + '</dd></div>' : "") +
    (wordsX.length ? '<div><dt>Words kept</dt><dd>' + wordsX.map((w) => esc(w)).join(", ") + '<small>Missed ones come back tomorrow. These return in 3 days.</small></dd></div>' : '<div><dt>Words kept</dt><dd>None this round<small>Missed ones come back tomorrow, one at a time.</small></dd></div>') + '</dl>' +
    (offer ? '<div class="rcard" id="forfoffer"><div class="t1">Welcome back</div><div style="font-weight:800;font-size:16px;margin:4px 0 10px">Back after two quiet days. Your call on today\u2019s confetti.</div><button class="btn s" id="forf_yes" type="button">Forfeit celebration</button><button class="btn p" id="forf_no" type="button" style="margin-top:8px">Keep celebration</button></div>' : "") +
    (drill ? '<div class="rcard"><div class="t1">Drill #' + seed + '</div><div style="font-weight:800;font-size:16px;margin-top:4px">First-try score: ' + firstTryRight + " of " + tot + '</div><p style="color:var(--mut);font-weight:600;margin:6px 0 0">Retries are corrections, not points.</p><a class="btn s" id="replay" href="#c=' + seed + '" style="display:block;text-align:center;margin-top:10px;text-decoration:none">Replay drill #' + seed + "</a></div>" : "") +
    '<div class="tmor">Tomorrow: new ten, same time. Missed words come with you.</div>' +
    '<button class="btn p" id="back" type="button">Back to today</button><button class="btn s" id="recap" type="button">Play your recap</button><button class="btn s" id="share" type="button">Share result</button></div>';
  animateRings(e);
  if ($("errlisten")) { $("errlisten").insertAdjacentHTML("beforeend", waveHtml()); $("errlisten").addEventListener("click", () => sayZu(SITU.lines[2].zu, $("errlisten"))); }
  if ($("mission2")) $("mission2").addEventListener("click", () => { patch({ mission: dkey(new Date()) }); record(0, 10, false, []); buzz(18); $("mission2").outerHTML = '<div style="margin-top:10px;font-weight:900">SAID IT \u00b7 +10 XP \u00b7 self-reported</div>'; });
  $("recap").addEventListener("click", () => openStory(DEMO === "done" && SAMPLE ? RECAP_SAMPLE : recapData(rec, score, tot, points, wordsX)));
  $("share").addEventListener("click", () => { const t = "Daily isiZulu " + score + "/" + total + "\n" + txt + "\nBeat me:"; shareText(t, link()); $("share").textContent = "SHARED"; });
  if ($("replay")) $("replay").addEventListener("click", () => { setTimeout(() => location.reload(), 60); });
  if ($("forf_yes")) $("forf_yes").addEventListener("click", () => { const h3 = habit(); delete h3.forfeitOffer; save(h3); $("forfoffer").outerHTML = '<div class="nudge" role="status" style="margin-top:12px">One confetti skipped. Optional, and back next run. Everything you earned stays.</div>'; });
  if ($("forf_no")) $("forf_no").addEventListener("click", () => { const h3 = habit(); delete h3.forfeitOffer; save(h3); $("forfoffer").outerHTML = '<div class="nudge" role="status" style="margin-top:12px">Celebration kept.</div>'; if (!DEMO) confetti(); buzz([20, 30, 20, 30, 60]); });
  $("back").addEventListener("click", () => goTab("home"));
}


/* ---- Scenes: a daily chat you keep alive with the right forms ---- */
const SCENE_CHARS = [
  { n: "Ma", role: "at home", k: 1, img: "face_ma.jpg" },
  { n: "Sipho", role: "at the market", k: 0, img: "face_sipho.jpg" },
  { n: "Ayanda", role: "in the kitchen", k: 3, img: "face_gogo.jpg" },
];
const SCENE_ASKS = [
  (r) => "Have you seen the " + r.gloss + "? (" + r.noun + ")",
  (r) => "Is the " + r.gloss + " here? (" + r.noun + ")",
  (r) => "Quick, find the " + r.gloss + "! (" + r.noun + ")",
];
function sceneReply(r, form) { const cap = r.noun.charAt(0).toUpperCase() + r.noun.slice(1); return cap + " " + form + "khona."; }
let scBeats = [], scI = 0, scRight = 0, scChar = null, scLock = false, scLog = [];
function beginScene(force) {
  if (!force && !unlocked("Scenes")) { goTab("home"); return; }
  const rnd = mulberry32(dailySeed());
  scChar = SCENE_CHARS[dailySeed() % SCENE_CHARS.length];
  const all = allRounds(); scBeats = []; const used = [];
  for (let i = 0; i < 5; i++) { let r = all[Math.floor(rnd() * all.length)]; while (used.indexOf(r.noun) >= 0) r = all[Math.floor(rnd() * all.length)]; used.push(r.noun); scBeats.push(Object.assign({ ask: SCENE_ASKS[i % 3](r) }, r)); }
  scI = 0; scRight = 0; scLock = false; scLog = []; view("scene");
  $("scene").innerHTML = '<div class="cchar"><div class="ca">' + faceOf(scChar) + "</div><div><b>" + scChar.n + '</b><small>' + scChar.role + " · today's scene</small></div>" + (SAMPLE ? ' <span class="tag" style="margin-left:auto">SAMPLE</span>' : '') + "</div>" + '<div class="cslate">TABLE READ \u00b7 SCENE 1 \u00b7 ' + esc(scChar.role).toUpperCase() + ' \u00b7 FIVE REPLIES, FOUR OPTIONS EACH' + '</div>' + (REVIEW ? '<div class="ztag" style="margin:8px 14px 0">Draft, not speaker-checked</div>' : "") + '<div class="chat" id="chat"></div>';
  scStep(0);
}
function scMsg(cls, who, zu, en) { $("chat").insertAdjacentHTML("beforeend", '<div class="cmsg ' + cls + '">' + (who ? '<span class="who">' + who + "</span>" : "") + '<span class="zu">' + zu + "</span>" + (en ? '<span class="en">' + en + "</span>" : "") + "</div>"); $("chat").scrollTop = 1e6; }
function scStep(i) {
  if (i >= scBeats.length) return scEnd();
  scLock = false;
  const r = scBeats[i], old = $("chat").querySelector(".cfoot"); if (old) old.remove();
  scMsg("in", scChar.n, esc(r.ask), "");
  buzz(8);
  const chips = seededChips(r, dailySeed(), i + 3);
  $("chat").insertAdjacentHTML("beforeend", '<div class="cfoot"><div class="copts">' + chips.map((c) => '<button class="copt" data-f="' + esc(c.form) + '" type="button">' + esc(sceneReply(r, c.form)) + "</button>").join("") + "</div></div>");
  for (const b of $("chat").querySelectorAll(".copt")) b.addEventListener("click", () => {
    if (scLock) return; scLock = true;
    const res = checkAnswer(r, b.dataset.f); buzz(res.right ? 18 : [30, 40, 30]);
    scMsg("out " + (res.right ? "grade-good" : "grade-bad"), "You", esc(sceneReply(r, b.dataset.f)), res.right ? "right form: " + r.noun + " takes " + r.expected + "-" : "not quite: " + r.noun + " takes " + r.expected + "- (draft rule)");
    scLog.push(res.right); if (res.right) { scRight += 1; rightWords.push(r.noun); }
    scMsg("in", scChar.n, res.right ? (i === scBeats.length - 1 ? "Ngiyabonga! You found everything." : "Sharp! One more:") : "Almost. " + esc(r.noun) + " goes with " + esc(r.expected) + "-. Next one:", "");
    for (const o of $("chat").querySelectorAll(".copt")) o.style.pointerEvents = "none";
    setTimeout(() => scStep(i + 1), 500);
  });
}
function scEnd() {
  const pts = scRight * 10 + 15; const h = habit(); h.scenes = (h.scenes || 0) + 1; save(h);
  record(0, pts, false, []);
  const clip = "SCENE with " + scChar.n.toUpperCase() + ": " + scRight + "/5 right replies\n" + scBeats.map((r, i) => (i < scRight ? "\u2705 " : "\u274c ") + sceneReply(r, r.expected)).join("\n");
  const reused = scBeats.filter((r, i) => scLog[i]).map((r) => r.noun);
  if (reused.length) $("chat").insertAdjacentHTML("beforeend", '<div class="cmsg sys" style="background:#101010;color:#2F5BFF">YOU REUSED: ' + reused.map(esc).join(" · ") + " (now in your word collection)</div>");
  $("chat").insertAdjacentHTML("beforeend", '<div class="cmsg sys">SCENE COMPLETE · ' + scRight + '/5 · +' + pts + ' XP</div>' +
    '<div class="rcard" style="margin-top:10px"><div class="t1">TODAY\u2019S SCENE · ' + scChar.n.toUpperCase() + '</div><div class="sc2">' + scRight + '/5</div><div class="sq">' + scBeats.map((r, i) => "<i" + (i < scRight ? "" : ' class="x"') + "></i>").join("") + "</div></div>" +
    '<div class="cfoot"><div class="copts"><button class="copt" id="scshare" type="button">SHARE THIS CHAT</button><button class="copt" id="scback" type="button">BACK TO TODAY</button></div></div>');
  $("chat").scrollTop = 1e6; buzz([20, 30, 20, 30, 60]);
  $("scshare").addEventListener("click", () => { shareText(clip + "\nPlay today\u2019s scene:", link()); $("scshare").textContent = "SHARED"; });
  $("scback").addEventListener("click", () => goTab("home"));
}


/* ---- sign-in & security screens: DESIGN MOCK, no backend, no credentials ---- */
const G_LOGO = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.1h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.2-2.1 3.7-5.1 3.7-8.6z"/><path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.1-6.8-5.1L1.3 17.2C3.3 21.2 7.3 24 12 24z"/><path fill="#FBBC05" d="M5.2 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3L1.3 6.8C.5 8.4 0 10.1 0 12s.5 3.6 1.3 5.2l3.9-2.9z"/><path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.3 2.8 1.3 6.8l3.9 2.9c.9-2.9 3.6-5 6.8-5z"/></svg>';
const FPRINT = '<svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="var(--mag)" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 11c1.7 0 3 1.5 3 3.5 0 2-.3 4-.8 5.5M8.5 12.5c.5-1 1.9-1.8 3.5-1.8M12 8c-2.2 0-4 1.3-4.7 3.1M15.8 9.2C14.9 8.4 13.6 8 12.4 8M7 6.2C8.4 5 10 4.2 12 4.2c1.5 0 2.9.4 4 1.2M5.8 8.9C5.3 10 5 11.2 5 12.5c0 2.5.4 5 1.2 7M18.2 10c.5 1.2.8 2.6.8 4 0 1.8-.2 3.6-.7 5.2M9.4 15.9c.1 2-.1 4-.6 5.8"/></svg>';
const SHIELD = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l8 3.5v5.7c0 4.8-3.4 8.3-8 10.3-4.6-2-8-5.5-8-10.3V5.5z"/><path d="M8.5 12l2.4 2.4L15.5 9.5" stroke="var(--mag)"/></svg>';
function aBtn(icon, label, sub, id2, secondary) {
  return '<button class="abtn' + (secondary ? " s" : "") + '" id="' + id2 + '" type="button">' + (icon ? '<span class="ai">' + icon + "</span>" : "") + '<span class="at">' + label + (sub ? "<small>" + sub + "</small>" : "") + "</span></button>";
}
function otpRow(filled, err) {
  const cells = []; for (let i = 0; i < 6; i++) cells.push('<div class="otc' + (i < filled ? " on" : "") + (err ? " err" : "") + '">' + (i < filled ? (err ? ["7", "3", "0", "5", "8", "2"] : ["4", "1", "9", "0", "2", "7"])[i] : "") + "</div>");
  return '<div class="otp' + (err ? " shake" : "") + '">' + cells.join("") + "</div>" + (REVIEW ? '<div class="omock">MOCK CODES \u00b7 419027 works \u00b7 100000 = expired \u00b7 any other = wrong</div>' : "");
}
function authShell(inner, step) {
  const e = $("onb"); view("onb"); e.className = "done onb auth";
  e.innerHTML = '<div class="abg"><img src="faces/scene_street.jpg" alt="" aria-hidden="true"></div><div class="aun">' + LOCKUP + '</div>' +
    (step ? '<div class="dots" style="margin:10px 0 2px">' + [1, 2, 3, 4].map((i) => '<i class="' + (i <= step ? "on" : "") + '"></i>').join("") + "</div>" : "") +
    inner +
    (REVIEW ? '<div class="astamp" style="position:absolute;top:64px;right:16px;left:auto;width:auto;transform:rotate(8deg);border:2.5px solid rgba(255,255,255,.9);color:rgba(255,255,255,.9);font-family:var(--fd);font-size:15px;letter-spacing:.12em;padding:4px 12px;border-radius:8px;z-index:3;pointer-events:none">MOCK</div>' : "") +
    '<div style="flex:1"></div>' +
    (REVIEW ? '<div class="ztag" style="margin-top:14px">design mock \u00b7 no real account is created</div>' : "");
}
/* account resolution model (design-mock logic, real rules):
   one account per verified email or phone; a new sign-in method whose
   verified identifier matches an existing account LINKS to it, never
   spawns a duplicate; unverified identifiers never auto-link. */
function resolveSignIn(accounts, method, idf, verified) {
  const hit = accounts.find((a) => (idf.email && a.email === idf.email) || (idf.phone && a.phone === idf.phone));
  if (!hit) return { kind: "new" };
  if (hit.methods.indexOf(method) >= 0) return { kind: "same", account: hit.id };
  if (!verified) return { kind: "blocked", account: hit.id, needs: "otp" };
  return { kind: "link", account: hit.id, add: method };
}
function mergeAccounts(kept, dup) {
  return { kept: kept.id, removed: dup.id, moves: ["streak", "xp", "words", "circle"], streak: Math.max(kept.streak, dup.streak), xp: kept.xp + dup.xp, undoDays: 7 };
}
/* local stub auth service: accounts live in the habit record, no network,
   no real credentials. Powers the working front-end flows (design mock). */
const MOCK_CODE = "419027", MOCK_EXPIRED = "100000";
function checkCode(c) { if (c === MOCK_CODE) return "ok"; if (c === MOCK_EXPIRED) return "expired"; return "wrong"; }
function maskEmail(em) { const at = em.indexOf("@"); return em.slice(0, 2) + "\u2022\u2022\u2022" + em.slice(at); }
function maskPhone(ph) { return ph.slice(0, 3) + " \u00b7\u00b7 \u00b7\u00b7\u00b7 \u00b7\u00b7" + ph.slice(-2); }
const M_EM = () => maskEmail(stubAcc().email), M_PH = () => maskPhone(stubAcc().phone);
function stubAcc() {
  const d = habit().stubacc;
  if (d) return d;
  const a = { id: "acc-1", name: "Nandi Khumalo", email: "nandi@example.com", phone: "+27700000000", methods: ["email"], streak: 5, xp: 300, words: 18, circle: 3, joined: "12 Nov", passkey: false, tf: false };
  patch({ stubacc: a }); return a;
}
let otpVal = "", aTries = 3, pendingAdd = "", pendingRm = "", entryIdf = {}, loginFlow = false, curAuth = "", authHist = [];
function bindOtp(prefill, btnId) {
  otpVal = MOCK_CODE.slice(0, prefill || 0);
  const wrap = document.querySelector(".otp"); if (!wrap) return;
  const vbtn = btnId ? $(btnId) : null;
  wrap.style.position = "relative";
  const inp = document.createElement("input");
  inp.id = "oinp"; inp.type = "tel"; inp.setAttribute("inputmode", "numeric"); inp.setAttribute("autocomplete", "one-time-code"); inp.setAttribute("aria-label", "6-digit code");
  inp.style.cssText = "position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:text";
  inp.value = otpVal;
  wrap.appendChild(inp);
  const paint = () => { const cells = wrap.querySelectorAll(".otc"); cells.forEach((c, i) => { c.textContent = otpVal[i] || ""; c.classList.toggle("on", i < otpVal.length); c.classList.remove("err"); }); if (vbtn) vbtn.toggleAttribute("disabled", otpVal.length !== 6); };
  if (vbtn) vbtn.toggleAttribute("disabled", otpVal.length !== 6);
  inp.addEventListener("input", () => { otpVal = inp.value.replace(/\D/g, "").slice(0, 6); inp.value = otpVal; paint(); });
  wrap.addEventListener("click", () => inp.focus());
  setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 60);
}
function otpFail(kind) {
  buzz(30);
  const wrap = document.querySelector(".otp");
  if (wrap) { wrap.classList.remove("shake"); void wrap.offsetWidth; wrap.classList.add("shake"); wrap.querySelectorAll(".otc").forEach((c) => c.classList.add("err")); }
  let oe = document.querySelector(".oerr");
  if (!oe && wrap) { oe = document.createElement("div"); oe.className = "oerr"; wrap.after(oe); }
  if (kind === "expired") { if (oe) oe.textContent = "That code expired. Codes live 10 minutes \u00b7 a new one is on its way."; return; }
  aTries -= 1;
  if (oe) oe.textContent = "That code doesn\u2019t match. Check it and try again \u00b7 " + aTries + " " + msg.tries(aTries) + " left.";
  if (aTries <= 0) { aTries = 3; renderAuth("lockout"); }
}
function otpVerify(next) {
  return () => { if (otpVal.length !== 6) return; const r = checkCode(otpVal); if (r === "ok") { buzz(14); aTries = 3; next(); } else otpFail(r); };
}
function renderAuth(state, noPush) {
  if (!noPush && curAuth && curAuth !== state && authHist[authHist.length - 1] !== curAuth) authHist.push(curAuth);
  curAuth = state;
  if (state === "signup") authShell('<div class="ahrow"><div class="ahb"><span class="ahf">' + faceImg("face_thandi.jpg", "sample person") + '</span><span class="ahf">' + faceImg("face_sipho.jpg", "sample person") + '</span><span class="ahf">' + faceImg("face_gogo.jpg", "sample person") + '</span><span class="aht">Your people, learning with you ' + (REVIEW ? '<span class="tag">SAMPLE</span>' : "") + '</span></div></div>' +
    '<h1>Keep your words,<br>on every phone.</h1><p class="asub">One account keeps your streak, words and circle in sync.</p>' +
    aBtn(G_LOGO, "Continue with Google", "", "ag") +
    aBtn(null, "Continue with email", "a link or a code, no password", "ae") +
    aBtn(null, "Continue with phone number", "a code by SMS", "ap") +
    '<div class="afine">By continuing you accept the house rules: kind corrections, no scraping, your progress stays yours.</div>', 1);
  else if (state === "emailin") authShell('<div class="aback" id="abk">\u2039 back</div><h1 style="font-size:30px">Your email address</h1><p class="asub">We send a 6-digit code \u00b7 no password, ever.</p>' +
    '<input class="ainput" id="aem_in" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" aria-label="email address">' +
    '<button class="start" id="asend" type="button" disabled>SEND CODE</button>' +
    '<div class="afine">One account per email. If this address already has an Hlanga account, the code signs you straight into it \u00b7 no second account is made.</div><div class="awhy"><b>Why a code?</b><br>No password to forget or leak. Each code works once and expires in 10 minutes.</div>' + '<div class="atrust">' + ['Free to play · no card','Progress stays yours','Sign out any time'].map((t) => '<div class="ati">' + t + '</div>').join("") + '</div>', 2);
  else if (state === "phonein") authShell('<div class="aback" id="abk">\u2039 back</div><h1 style="font-size:30px">Your phone number</h1><p class="asub">We text a 6-digit code \u00b7 no password, ever.</p>' +
    '<input class="ainput" id="aph_in" type="tel" inputmode="tel" autocomplete="tel" placeholder="+27 82 000 0000" aria-label="phone number">' +
    '<button class="start" id="asend" type="button" disabled>SEND CODE</button>' +
    '<div class="afine">Your number is never shown to your circle \u00b7 it only signs you in.</div><div class="awhy"><b>Why a code?</b><br>No password to forget or leak. Each code works once and expires in 10 minutes.</div>' + '<div class="atrust">' + ['Free to play · no card','Progress stays yours','Sign out any time'].map((t) => '<div class="ati">' + t + '</div>').join("") + '</div>', 2);
  else if (state === "2fachallenge") authShell('<div class="aicon">' + SHIELD + '</div><h1 style="font-size:30px">Two-step check</h1><p class="asub">Enter the 6-digit code from your authenticator app.' + (REVIEW ? ' <span class="tag">MOCK</span>' : "") + '</p>' +
    otpRow(0, false) + '<button class="start" id="av2" type="button" disabled>VERIFY</button>' +
    '<div class="afine">No app on hand? <b class="orsend" id="alost">Lost phone or backup code</b></div>', 0);
  else if (state === "rmconfirm") { const nm = pendingRm === "2fa" ? "two-step verification" : pendingRm === "passkey" ? "this passkey" : pendingRm + " sign-in";
    authShell('<div class="aicon">' + SHIELD + '</div><h1 style="font-size:30px">Remove ' + nm + '?</h1><p class="asub">You can add it back any time. Your streak, words and circle are untouched.</p>' +
    '<button class="start adel" id="armgo" type="button">YES, REMOVE IT</button>' + aBtn(null, "Keep it", "", "armkeep", true), 0); }
  else if (state === "otp" || state === "otperr" || state === "otpemail") {
    const byEmail = state === "otpemail";
    authShell('<div class="aback" id="abk">\u2039 back</div><h1 style="font-size:30px">Enter the 6-digit code</h1><p class="asub">' +
      (byEmail ? "Sent to <b>" + (entryIdf.email ? maskEmail(entryIdf.email) : M_EM()) + "</b>. Check spam too; it expires in 10 minutes." : "Sent by SMS to <b>" + (entryIdf.phone ? maskPhone(entryIdf.phone) : M_PH()) + "</b>. It expires in 10 minutes.") + (REVIEW ? ' <span class="tag">MOCK</span>' : "") + (loginFlow ? '<div class="omock">signing in with a code instead of your passkey</div>' : "") + '</p>' +
      otpRow(state === "otperr" ? 6 : 4, state === "otperr") +
      (state === "otperr" ? '<div class="oerr">That code doesn\u2019t match. Check the ' + (byEmail ? "email" : "SMS") + ' and try again \u00b7 2 tries left.</div>' : "") +
      '<button class="start" id="av" type="button" disabled>VERIFY</button>' +
      '<div class="afine">No code? <b class="orsend" id="ore">Resend in <span id="ocount">24</span>s</b> \u00b7 ' + (byEmail ? 'wrong address? <b>Change it</b>' : 'wrong number? <b>Change it</b>') + ' \u00b7 <b id="ono">Code not arriving?</b></div>', 2);
    if ($("ono")) $("ono").addEventListener("click", () => renderAuth("nocode"));
  }
  else if (state === "nocode") authShell('<div class="aback" id="abk">\u2039 back</div><h1 style="font-size:30px">Code not arriving?</h1><p class="asub">Three things that usually fix it.</p>' +
    '<div class="achoice"><b>1 \u00b7 Wait for the timer, then resend</b><small>Codes are limited to one a minute, so repeats don\u2019t spam you.</small></div>' +
    '<div class="achoice"><b>2 \u00b7 Get it by voice call instead</b><small>We read the code out on a call to the same number.</small>' + aBtn(null, "Call me with the code", "", "acall") + '</div>' +
    '<div class="achoice"><b>3 \u00b7 Use email instead</b><small>Switch the sign-in to your email address.</small>' + aBtn(null, "Switch to email", "", "aem2", true) + '</div>', 2);
  else if (state === "lockout") authShell('<div class="aicon">' + SHIELD + '</div><h1 style="font-size:30px">Too many tries</h1><p class="asub">Sign-in is paused for <b>15 minutes</b> on this device. Your streak and words are safe \u00b7 nothing is lost.</p>' +
    '<div class="reward" style="margin-top:6px"><div>Try again in<br><b>14:32</b></div><div style="margin-left:auto;text-align:right">or<br><b>use email</b></div></div>' +
    aBtn(null, "Use email instead", "a code to " + M_EM() + "", "aem3") +
    '<div class="afine">This pause stops someone guessing your code. It never blocks your own email route.</div>', 0);
  else if (state === "recovery") authShell('<div class="aback" id="abk">\u2039 back</div><h1 style="font-size:30px">Lost your phone?</h1><p class="asub">Your account is reachable two ways. Both prove it\u2019s you before anything changes.</p>' +
    aBtn(G_LOGO, "Sign in with Google", "the account you signed up with", "arec1") +
    aBtn(null, "Email a recovery link", "to " + M_EM() + "", "arec2") +
    aBtn(null, "Use a backup code", "from when you set up 2FA", "arec3", true) +
    '<div class="afine">A new phone gets your streak and words back. The old phone is signed out automatically.</div>', 0);
  else if (state === "2fadone") authShell('<div class="aicon">' + SHIELD + '</div><h1 style="font-size:30px">Two-step checks are on</h1><p class="asub">Next sign-in asks for your authenticator code. Save these backup codes somewhere safe \u00b7 each works once.</p>' +
    '<div class="achoice"><b>Backup codes</b><small>8 one-time codes \u00b7 ' + (REVIEW ? "MOCK" : "shown once") + '</small><div class="akey" style="line-height:2">4821 9033 \u00b7 1177 6540<br>9034 2218 \u00b7 6650 3812<br>+ 4 more \u00b7 copy all</div>' + aBtn(null, "Copy backup codes", "", "acopy") + '</div>' +
    '<button class="start" id="av" type="button">DONE</button>', 3);
  else if (state === "2fa") authShell('<div class="aback" id="abk">\u2039 back</div><h1 style="font-size:30px">Two-step checks</h1><p class="asub">After the code, a second proof it\u2019s you. Stops anyone else taking your streak.</p>' +
    '<div class="achoice"><b>Authenticator app</b><small>recommended \u00b7 works offline</small><div class="aqr" aria-label="sample QR placeholder">' + '<i></i>'.repeat(25) + '</div><div class="akey">Manual key: <b>ZCK2-4H8K-Q2M9</b> \u00b7 tap to copy</div>' + otpRow(3, false) + '</div>' +
    '<div class="aor">or</div>' + aBtn(null, "Use SMS instead", "a code each sign-in", "asms", true) +
    '<button class="start" id="av" type="button" disabled>TURN ON 2FA</button><button class="alater" id="alater" type="button">Set up later</button>', 3);
  else if (state === "passkey") authShell('<div class="aback" id="abk">\u2039 back</div><div class="aicon">' + FPRINT + '</div><h1 style="font-size:30px">Sign in with a glance</h1><p class="asub">A passkey lives on this phone. No codes, no passwords \u00b7 your face or fingerprint opens it.</p>' +
    '<button class="start" id="av" type="button">CREATE PASSKEY</button><button class="alater" id="alater" type="button">Set up later</button>' +
    '<div class="afine">Passkeys stay on your device and your password manager. We never see your face or fingerprint.</div>', 4);
  else if (state === "link") authShell('<div class="aback" id="abk">\u2039 back</div><div class="aicon">' + SHIELD + '</div><h1 style="font-size:30px">We found your account</h1><p class="asub"><b>' + M_EM() + '</b> already has an Hlanga account. Link this Google sign-in to it \u00b7 no second account is made.</p>' +
    '<div class="achoice" style="display:flex;align-items:center;gap:12px"><span class="ca" style="width:52px;height:52px;flex:none">' + myFaceHtml() + '</span><span><b>' + stubAcc().name + '</b><small>5-day streak \u00b7 300 XP \u00b7 joined 12 Nov ' + (REVIEW ? "\u00b7 MOCK" : "") + '</small></span></div>' +
    '<button class="start" id="alg" type="button" style="margin-top:14px">LINK GOOGLE SIGN-IN</button>' +
    aBtn(null, "Not you? Use a different email", "", "anot", true) +
    '<div class="achoice" style="margin-top:16px"><b>What linking does</b><small style="margin-bottom:8px">Three things, nothing else</small>' +
    '<div class="ali"><b>Both ways in</b><span>Google or email open the same account</span></div>' +
    '<div class="ali"><b>Nothing resets</b><span>Streak, words and circle stay exactly as they are</span></div>' +
    '<div class="ali"><b>You can unlink</b><span>Any time in Settings \u00b7 Accounts</span></div></div>' +
    '<div class="afine">We never link accounts without proof. A 6-digit code goes to ' + M_EM() + ' first \u00b7 nothing changes until you enter it.</div>', 2);
  else if (state === "linkotp") {
    authShell('<div class="aback" id="abk">\u2039 back</div><h1 style="font-size:30px">Prove it\u2019s your inbox</h1><p class="asub">Code sent to <b>' + M_EM() + '</b>. Entering it links Google sign-in to your existing account.' + (REVIEW ? ' <span class="tag">MOCK</span>' : "") + '</p>' +
      otpRow(4, false) +
      '<button class="start" id="alk" type="button" disabled>VERIFY AND LINK</button>' +
      '<div class="afine">No code? <b class="orsend" id="ore">Resend in <span id="ocount">24</span>s</b> \u00b7 linking waits \u00b7 nothing links without this step.</div>', 2);
    if ($("alk")) $("alk").addEventListener("click", () => { buzz(14); renderAuth("linkdone"); });
  }
  else if (state === "linkdone") authShell('<div class="aicon">' + SHIELD + '</div><h1 style="font-size:30px">One account, every way in</h1><p class="asub">Google sign-in is linked to your original account \u00b7 no second account was made.</p>' +
    '<div class="achoice"><b>Nothing was reset</b><small>Streak: 5 days \u00b7 XP: 300<br>Words: 18 collected \u00b7 Circle: your 3 friends<br>Level, badges and streak freezes carried over</small></div>' +
    '<div class="achoice"><b>Kept</b><small>the account made 12 Nov \u00b7 now opens with Google + email + phone</small></div>' +
    '<div class="achoice"><b>Linked</b><small>Google sign-in added \u00b7 unlink any time in Settings \u00b7 Accounts</small></div>' +
    '<button class="start" id="av" type="button">DONE</button>', 2);
  else if (state === "methods") {
    const ac = stubAcc(), rows = [];
    const label = { google: ["Google", "linked \u00b7 " + maskEmail(ac.email)], email: ["Email", "verified \u00b7 " + maskEmail(ac.email)], phone: ["Phone", "linked \u00b7 " + M_PH() + ""] };
    for (const m of ["google", "email", "phone"]) {
      if (ac.methods.indexOf(m) >= 0) {
        const last = ac.methods.length <= 1 && !ac.passkey;
        rows.push('<div class="achoice" style="display:flex;align-items:center;gap:12px">' + (m === "google" ? '<span class="ai">' + G_LOGO + "</span>" : "") + '<span style="flex:1"><b>' + label[m][0] + "</b><small>" + label[m][1] + "</small></span>" + (last ? '<span class="tag">CAN\u2019T REMOVE</span>' : '<b class="orsend" data-rm="' + m + '">REMOVE</b>') + "</div>");
      } else {
        rows.push('<div class="achoice" style="display:flex;align-items:center;gap:12px"><span style="flex:1"><b>' + label[m][0] + '</b><small>not linked \u00b7 add for another way in</small></span><b class="orsend" data-add="' + m + '">ADD</b></div>');
      }
    }
    rows.push('<div class="achoice" style="display:flex;align-items:center;gap:12px"><span style="flex:1"><b>Passkey</b><small>' + (ac.passkey ? "on this phone" : "not set up on this phone") + "</small></span>" + (ac.passkey ? '<b class="orsend" data-rm="passkey">REMOVE</b>' : '<b class="orsend" data-add="passkey">ADD</b>') + "</div>");
    rows.push('<div class="achoice" style="display:flex;align-items:center;gap:12px"><span style="flex:1"><b>Two-step verification</b><small>' + (ac.tf ? "on \u00b7 authenticator app asks after your code" : "off \u00b7 a second proof after your code") + "</small></span>" + (ac.tf ? '<b class="orsend" data-rm="2fa">TURN OFF</b>' : '<b class="orsend" data-add="2fa">ADD</b>') + "</div>");
    authShell('<div class="aback" id="abkm">\u2039 back</div><h1 style="font-size:30px">Accounts and sign-in</h1><p class="asub">One account \u00b7 these ways all open it. Add or remove any time.' + (REVIEW ? ' <span class="tag">MOCK</span>' : "") + '</p>' + rows.join("") +
      '<div class="afine">You always keep at least one way in \u00b7 the last remaining method can\u2019t be removed. Add another way in here whenever you like.</div>', 0);
    for (const b of document.querySelectorAll("[data-rm]")) b.addEventListener("click", () => { pendingRm = b.getAttribute("data-rm"); buzz(8); renderAuth("rmconfirm"); });
    for (const b2 of document.querySelectorAll("[data-add]")) b2.addEventListener("click", () => { const m3 = b2.getAttribute("data-add"); buzz(8); if (m3 === "passkey") renderAuth("passkey"); else if (m3 === "2fa") renderAuth("2fa"); else { pendingAdd = m3; renderAuth(m3 === "email" ? "otpemail" : "otp"); } });
  }
  else if (state === "passin") authShell('<div class="aicon">' + FPRINT + '</div><h1 style="font-size:30px">Welcome back</h1><p class="asub">' + M_EM() + '</p>' +
    '<button class="start" id="av" type="button">UNLOCK WITH PASSKEY</button><button class="alaterx" id="acode" type="button">Use a code instead</button>', 0);
  else if (state === "profile") authShell('<div class="aback" id="abk">\u2039 back</div><h1 style="font-size:30px">Your name and face</h1><p class="asub">Shown to your circle only. Change any time.</p>' +
    '<div class="cphoto big" style="margin:6px 0 12px">' + myFaceHtml() + '</div><input class="ainput" id="aname" value="' + stubAcc().name + '" aria-label="your name">' +
    '<button class="start" id="av" type="button">SAVE</button><button class="alater" id="alater" type="button">Set up later</button>', 3);
  /* working front-end wiring against the local stub (design mock, no backend) */
  if ($("ag")) $("ag").addEventListener("click", () => { buzz(14); const r = resolveSignIn([stubAcc()], "google", { email: stubAcc().email }, true); if (r.kind === "link") renderAuth("link"); else if (r.kind === "same") goTab("home"); else renderAuth("2fa"); });
  if ($("ae")) $("ae").addEventListener("click", () => { buzz(14); renderAuth("emailin"); });
  if ($("ap")) $("ap").addEventListener("click", () => { buzz(14); renderAuth("phonein"); });
  if ((state === "emailin" || state === "phonein") && $("asend")) {
    const inp = state === "emailin" ? $("aem_in") : $("aph_in");
    inp.addEventListener("input", () => { const v = inp.value.trim(); $("asend").toggleAttribute("disabled", state === "emailin" ? !/.+@.+\..+/.test(v) : v.replace(/\D/g, "").length < 9); });
    setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) {} }, 60);
    $("asend").addEventListener("click", () => { const v = inp.value.trim(); entryIdf = state === "emailin" ? { email: v } : { phone: "+27" + v.replace(/\D/g, "").slice(-9) }; buzz(14); renderAuth(state === "emailin" ? "otpemail" : "otp"); });
  }
  if (state === "2fachallenge") { aTries = 3; bindOtp(0, "av2"); if ($("av2")) $("av2").addEventListener("click", otpVerify(() => { patch({ onb: 1 }); goTab("home"); })); if ($("alost")) $("alost").addEventListener("click", () => renderAuth("recovery")); }
  if (state === "rmconfirm") {
    if ($("armgo")) $("armgo").addEventListener("click", () => { const a2 = stubAcc(); if (pendingRm === "2fa") a2.tf = false; else if (pendingRm === "passkey") a2.passkey = false; else a2.methods = a2.methods.filter((x) => x !== pendingRm); patch({ stubacc: a2 }); buzz(10); pendingRm = ""; renderAuth("methods"); });
    if ($("armkeep")) $("armkeep").addEventListener("click", () => { buzz(8); pendingRm = ""; renderAuth("methods", true); });
  }
  if ($("asms")) $("asms").addEventListener("click", () => { buzz(8); renderAuth("otp"); });
  if (state === "otp" || state === "otperr" || state === "otpemail") {
    aTries = 3; bindOtp(state === "otperr" ? 6 : 4, "av");
    if ($("av")) $("av").addEventListener("click", otpVerify(() => {
      if (pendingAdd) { const a = stubAcc(); if (a.methods.indexOf(pendingAdd) < 0) a.methods.push(pendingAdd); patch({ stubacc: a }); pendingAdd = ""; renderAuth("methods"); }
      else if (loginFlow) { loginFlow = false; renderAuth("2fachallenge"); }
      else renderAuth("2fa");
    }));
  }
  if (state === "linkotp") { aTries = 3; bindOtp(4, "alk"); }
  if ($("alk")) $("alk").addEventListener("click", otpVerify(() => { const a = stubAcc(); if (a.methods.indexOf("google") < 0) a.methods.push("google"); patch({ stubacc: a }); renderAuth("linkdone"); }));
  if ($("alg")) $("alg").addEventListener("click", () => { buzz(14); renderAuth("linkotp"); });
  if ($("anot")) $("anot").addEventListener("click", () => { buzz(8); renderAuth("signup"); });
  if (state === "2fa") { aTries = 3; bindOtp(3, "av"); if ($("av")) $("av").addEventListener("click", otpVerify(() => { const a = stubAcc(); a.tf = true; patch({ stubacc: a }); buzz(14); renderAuth("2fadone"); })); }
  if (state === "2fadone" && $("av")) $("av").addEventListener("click", () => { buzz(8); renderAuth("passkey"); });
  if (state === "passkey" && $("av")) $("av").addEventListener("click", () => { const a = stubAcc(); a.passkey = true; patch({ stubacc: a }); buzz(14); renderAuth("profile"); });
  if (state === "profile" && $("av")) $("av").addEventListener("click", () => { buzz(8); patch({ onb: 1 }); goTab("home"); });
  if (state === "passin") { if ($("av")) $("av").addEventListener("click", () => { buzz(14); patch({ onb: 1 }); goTab("home"); }); if ($("acode")) $("acode").addEventListener("click", () => { buzz(8); loginFlow = true; renderAuth("otp"); }); }
  if (state === "linkdone" && $("av")) $("av").addEventListener("click", () => { buzz(8); patch({ onb: 1 }); goTab("home"); });
  if ($("aem2")) $("aem2").addEventListener("click", () => { buzz(8); renderAuth("otpemail"); });
  if ($("aem3")) $("aem3").addEventListener("click", () => { buzz(8); renderAuth("otpemail"); });
  if ($("acall")) $("acall").addEventListener("click", () => buzz(14));
  for (const l of document.querySelectorAll(".alater")) l.addEventListener("click", () => { patch({ secLater: 1 }); buzz(8); goTab("home"); });
  if ($("abk")) $("abk").addEventListener("click", () => { buzz(8); renderAuth(authHist.pop() || "signup", true); });
  if ($("ocount")) { let c = DEMO ? 4 : 24; const tm = setInterval(() => { c -= 1; const oc = $("ocount"); if (!oc || c <= 0) { if (oc) { oc.parentElement.innerHTML = '<b class="orsend" id="ore2">Resend code</b>'; const r2 = $("ore2"); if (r2) r2.addEventListener("click", () => { buzz(10); r2.parentElement.textContent = "New code sent \u00b7 valid 10 minutes"; }); } clearInterval(tm); return; } oc.textContent = String(c); }, 1000); }
}

/* ---- first run ---- */
function onboard(step) {
  const e = $("onb"); view("onb"); e.className = "done onb"; const N = 5;
  const dots = '<div class="dots">' + Array.from({ length: N }, (_, i) => '<i class="' + (i <= step ? "on" : "") + '"></i>').join("") + "</div>";
  if (step === 0) e.innerHTML = '<div class="cov"><img class="cb" src="faces/hero_ma.jpg" alt="A learner on Durban beach (sample photo)"><div class="covg"></div>' +
    '<div class="covbubs"><div class="cb2">' + faceImg("face_gogo.jpg") + '</div><div class="cb2">' + faceImg("face_thandi.jpg") + '</div><div class="cb2">' + faceImg("face_sipho.jpg") + "</div></div>" +
    '<div class="covc">' + dots + "<h1>Words are how we find each other.</h1><p>Learn isiZulu a little every day, with the people around you.</p>" + '<button class="btn p" id="nx" type="button" style="margin-top:10px">GET STARTED</button>' + (REVIEW ? '<div class="picnote" style="color:rgba(255,255,255,.78);text-align:left;margin-top:10px">Stock photos of models, not Hlanga users. <span class="tag">SAMPLE</span></div>' : "") + '</div></div>';
  if (step === 1) e.innerHTML = dots + "<h1 style='font-size:34px'>One idea unlocks everything.</h1>" +
    '<div class="gloss"><div class="gt">Noun classes</div><p>Every isiZulu noun belongs to a class, and the class chooses the word its sentence hangs on. Learn the pattern and whole sentences fall into place.</p><div class="ex"><span><b>umuntu</b> person &rarr; u-</span><span><b>abantu</b> people &rarr; ba-</span><span><b>inja</b> dog &rarr; i-</span></div></div>' +
    '<p style="margin-top:12px;font-weight:600">That is the whole game: hear the noun, know its start.</p><div style="flex:1"></div><button class="btn p" id="nx" type="button">NEXT</button>';
  if (step === 2) e.innerHTML = dots + "<h1>Pick your face.</h1><p>This is you on the board and in scenes.</p>" + '<div class="avs">' + FACES.map((f, k) => '<div data-k="' + k + '" class="' + (habit().face === f ? "on" : "") + '">' + faceImg(f) + "</div>").join("") + '<div data-up="1" style="display:flex;align-items:center;justify-content:center;font-weight:900;font-size:30px;color:var(--k)">+</div></div><input type="file" id="ownpic" accept="image/*" hidden><p style="margin-top:8px;font-weight:600">Tap + to use your own photo. It stays on this device.</p>' + (SAMPLE ? '<p class="picnote" style="text-align:left">Stock photos of models, not Hlanga users.</p>' : "") + '' + '<div style="flex:1"></div><button class="btn p" id="nx" type="button">NEXT</button>';
  if (step === 3) e.innerHTML = dots + "<h1>Why are you learning?</h1><p>Your reason shapes your phrases. Pick any.</p>" + '<div class="intents">' + ["Family", "Friends", "Heritage", "Work", "Travel", "Love"].map((g, i) => '<div class="ichip' + ((habit().intents || []).indexOf(g) >= 0 ? " on" : "") + '" data-g="' + g + '">' + g + "</div>").join("") + '</div><div style="flex:1"></div><button class="btn p" id="nx" type="button">NEXT</button>';
  if (step === 4) e.innerHTML = dots + '<h1 style="font-size:30px">A streak is a promise to future you.</h1><p>We can remind you once a day, at the time you choose later.</p>' + '<div class="cphoto big">' + myFaceHtml() + "</div>" + '<button class="btn p" id="nx" type="button">TURN ON REMINDERS</button><button class="btn s" id="skip" type="button">NOT NOW</button>';
  for (const d of e.querySelectorAll("[data-k]")) d.addEventListener("click", () => { patch({ av: Number(d.dataset.k), face: FACES[Number(d.dataset.k)] }); onboard(2); });
  const up = e.querySelector("[data-up]"); if (up) up.addEventListener("click", () => $("ownpic").click());
  if ($("ownpic")) $("ownpic").addEventListener("change", (ev) => { const fl = ev.target.files && ev.target.files[0]; if (!fl) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const cv = document.createElement("canvas"); const sz = 256, m = Math.min(im.width, im.height); cv.width = sz; cv.height = sz; cv.getContext("2d").drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, sz, sz); patch({ face: cv.toDataURL("image/jpeg", 0.82) }); onboard(2); }; im.src = rd.result; }; rd.readAsDataURL(fl); });
  for (const c of e.querySelectorAll(".ichip")) c.addEventListener("click", () => { const g = c.dataset.g, cur = habit().intents || []; patch({ intents: cur.indexOf(g) >= 0 ? cur.filter((x) => x !== g) : cur.concat([g]) }); c.classList.toggle("on"); });
  $("nx").addEventListener("click", () => { if (step < N - 1) onboard(step + 1); else { try { if (window.Notification) Notification.requestPermission(); } catch (er) {} patch({ onb: 1 }); goTab("home"); } });
  if ($("skip")) $("skip").addEventListener("click", () => { patch({ onb: 1 }); goTab("home"); });
}

(function start() {
  const DAY = REVIEW ? Number(Q.get("day") || 0) : 0;
  if (DAY >= 2 && DAY <= 7) { const t = new Date(), ds = [], xpd = {}; for (let back = DAY - 1; back >= 0; back--) { const d = new Date(t); d.setDate(t.getDate() - back); ds.push(dkey(d)); xpd[dkey(d)] = back === 0 ? 0 : 100; } const xp = (DAY - 1) * 100; const yd = new Date(t); yd.setDate(t.getDate() - 1); save({ streak: DAY - 1, best: DAY - 1, last: dkey(yd), days: ds.slice(0, -1), xpd, games: DAY - 1, correct: (DAY - 1) * 8, top: 9, xp, av: 0, face: "", onb: 1, freeze: DAY >= 7 ? 1 : 0, hard: DAY >= 4 ? { iqanda: 1, isicebi: 2 } : {}, words: ["umuntu", "inja", "iqanda", "ubaba", "umlenze"].slice(0, DAY), scenes: DAY >= 4 ? 1 : 0 }); }
  if (SAMPLE) { const t = new Date(), ds = []; for (const back of [4, 3, 2, 1, 0]) { const d = new Date(t); d.setDate(t.getDate() - back); ds.push(dkey(d)); } save({ streak: 5, best: 5, last: dkey(t), todayScore: 7, todayN: 9, days: ds, games: 5, correct: 35, top: 9, xp: 340, av: 0, face: "", onb: 1, freeze: 0, scenes: 1, hard: { uphaphe: 1 }, wmeta: (function(){ const o = {}, ws = ["isicebi", "umuntu", "amaqanda", "iqanda", "abantu", "ukukhanya", "izinja", "izicebi", "uphaphe"]; for (let i = 0; i < ws.length; i++) { const d = new Date(t); d.setDate(t.getDate() - (ws[i] === "uphaphe" ? 4 : 0)); o[ws[i]] = dkey(d); } return o; })(), words: ["isicebi", "umuntu", "amaqanda", "iqanda", "abantu", "ukukhanya", "izinja", "izicebi"], xpd: (function(){ const o = {}; const bs = [50, 60, 60, 80, 90]; for (let i = 0; i < 5; i++) { const d = new Date(t); d.setDate(t.getDate() - (4 - i)); o[dkey(d)] = bs[i]; } return o; })() }); }
  applyTheme();
  $("close").addEventListener("click", () => goTab("home"));
  for (const t of document.querySelectorAll(".tab")) t.addEventListener("click", () => goTab(t.dataset.t));
  if (REVIEW && Q.get("wb") === "1") { const t = new Date(), ds = []; for (const back of [5, 4, 3]) { const d = new Date(t); d.setDate(t.getDate() - back); ds.push(dkey(d)); } save({ streak: 0, best: 5, days: ds, last: ds[ds.length - 1], xp: 300, av: 0, face: "", onb: 1 }); }
  if (REVIEW && DEMO && !Q.get("day") && !habit().onb) { const t = new Date(), ds = [], xpd = {}; for (let back = 5; back >= 0; back--) { const d = new Date(t); d.setDate(t.getDate() - back); ds.push(dkey(d)); if (back > 0) xpd[dkey(d)] = [0, 70, 80, 60, 70, 60][back]; } const yd = new Date(t); yd.setDate(t.getDate() - 1); save({ streak: 5, best: 5, last: dkey(yd), days: ds.slice(0, -1), xpd, games: 5, correct: 40, top: 9, xp: 340, av: 0, face: "", onb: 1, freeze: 0, ranks: 1, hard: { isicebi: 2 }, wmeta: (function(){ const o = {}, ws = ["umuntu", "iqanda", "isicebi", "izinja", "ukukhanya", "amaqanda", "abantu", "izicebi"]; for (let i = 0; i < ws.length; i++) { const d = new Date(t); d.setDate(t.getDate() - Math.floor(i / 2)); o[ws[i]] = dkey(d); } return o; })(), words: ["umuntu", "iqanda", "isicebi", "izinja", "ukukhanya", "amaqanda", "abantu", "izicebi"] }); }
  if (REVIEW && Q.get("fresh") === "1") { const h2 = habit(); h2.last = yday(); h2.streak = Math.max((h2.streak || 1) - 1, 1); delete h2.todayScore; h2.days = (h2.days || []).filter((x) => x !== dkey(new Date())); if (h2.xpd) delete h2.xpd[dkey(new Date())]; save(h2); }
  if (REVIEW && Q.get("warm") === "1") { const h = habit(); h.hard = { iqanda: 2 }; save(h); }
if (REVIEW && Q.get("vr") === "1") { const h5 = habit(); h5.ranks = 1; save(h5); }
if (REVIEW && Q.get("forfeit") === "1") { const t = new Date(), ds = []; for (const back of [7, 6, 5, 4, 3]) { const d = new Date(t); d.setDate(t.getDate() - back); ds.push(dkey(d)); } const h = habit(); h.forfeitOffer = "1"; h.streak = 4; h.best = Math.max(h.best || 0, 5); h.last = ds[ds.length - 1]; h.days = ds; save(h); }

  const fromHash = parseChallengeHash(location.hash);
  if (!habit().onb && DEMO !== "home" && !DEMO) { patch({ onb: 1 }); goTab("home"); openJourney(); return; }
  goTab("home"); if (fromHash !== null) begin(fromHash, "daily");
  if (DEMO === "onb") onboard(Number(Q.get("step") || 0));
  if (REVIEW && Q.get("stub3") === "1") { const a9 = stubAcc(); a9.methods = ["google", "email", "phone"]; patch({ stubacc: a9 }); }
  const AM = { auth: "signup", autotp: "otp", autotp2: "otperr", autotp3: "otpemail", aunocode: "nocode", aulock: "lockout", aurecov: "recovery", au2fa: "2fa", au2fadone: "2fadone", aupass: "passkey", aupassin: "passin", auprof: "profile", aulink: "link", aulinkotp: "linkotp", aulinkdone: "linkdone", aumethods: "methods", auemailin: "emailin", auphonein: "phonein", au2fach: "2fachallenge", aurmc: "rmconfirm" };
  if (AM[DEMO]) { patch({ onb: 1 }); renderAuth(AM[DEMO]); }
  if (DEMO === "auemailin" || DEMO === "auphonein") { const i2 = $(DEMO === "auemailin" ? "aem_in" : "aph_in"); if (i2) { i2.value = DEMO === "auemailin" ? "nandi@example.com" : "+27 82 555 0134"; i2.dispatchEvent(new Event("input")); } }
  if (DEMO === "authflow") { patch({ onb: 1 }); renderAuth("signup");
    const at = (ms, fn) => setTimeout(fn, ms);
    const clk = (id) => { const e = $(id); if (e) e.click(); };
    const typ = (sel, text, cps, done) => { const i2 = document.querySelector(sel); if (!i2) return; i2.focus(); let k = 0; const t2 = setInterval(() => { k++; i2.value = text.slice(0, k); i2.dispatchEvent(new Event("input")); if (k >= text.length) { clearInterval(t2); if (done) done(); } }, 1000 / cps); };
    const otpSet = (text, done) => { const i2 = $("oinp"); if (!i2) return; i2.value = ""; i2.dispatchEvent(new Event("input")); typ("#oinp", text, 9, done); };
    at(2600, () => clk("ae"));
    at(3100, () => typ("#aem_in", "nandi@example.com", 14, () => at(700, () => clk("asend"))));
    at(6600, () => otpSet("000000", () => at(700, () => clk("av"))));
    at(9600, () => clk("ono"));
    at(11100, () => clk("abk"));
    at(12600, () => { const w = setInterval(() => { const r = $("ore2"); if (r) { clearInterval(w); r.click(); } }, 250); setTimeout(() => clearInterval(w), 6000); });
    at(18000, () => otpSet("100000", () => at(700, () => clk("av"))));
    at(20300, () => otpSet("222222", () => at(700, () => clk("av"))));
    at(22800, () => otpSet("333333", () => at(700, () => clk("av"))));
    at(25300, () => otpSet("444444", () => at(700, () => clk("av"))));
    at(28100, () => clk("aem3"));
    at(30100, () => otpSet("419027", () => at(700, () => clk("av"))));
    at(33100, () => { const i3 = $("oinp"); if (i3) { i3.value = ""; i3.dispatchEvent(new Event("input")); typ("#oinp", "419027", 9, () => at(600, () => clk("av"))); } });
    at(36200, () => clk("av"));
    at(37700, () => clk("av"));
    at(39300, () => clk("av"));
    at(41100, () => { patch({ secLater: 1 }); renderAuth("passin"); });
    at(43100, () => clk("acode"));
    at(44600, () => otpSet("419027", () => at(700, () => clk("av"))));
    at(47600, () => otpSet("419027", () => at(700, () => clk("av2"))));
    at(50600, () => { patch({ onb: 0, stubacc: { name: "Nandi Khumalo", email: "nandi@example.com", phone: "", passkey: false, tf: false, methods: ["email"] } }); renderAuth("signup"); });
    at(52800, () => clk("ag"));
    at(54300, () => clk("alg"));
    at(56100, () => otpSet("419027", () => at(700, () => clk("alk"))));
    at(58900, () => { patch({ secLater: 1 }); renderAuth("methods"); });
    at(60300, () => { const m = document.querySelector("[data-rm=\"phone\"]"); if (m) m.click(); });
    at(61900, () => clk("armgo"));
  }
  if (DEMO === "v3flow") { patch({ onb: 1 }); goTab("home");
    const at2 = (ms, fn) => setTimeout(fn, ms);
    at2(3500, () => { const b = $("startd"); if (b) { rippleAt(b); b.click(); } });
    let vi = 0;
    const vanswer = () => { const r = rounds[vi]; if (!r) return;
      if (types[vi] === "pick") { const el = $("opts").querySelector('[data-form="' + r.expected + '"]'); if (el) { rippleAt(el); el.click(); } }
      else { const ts = Array.from($("tiles").children); for (const ch of buildParts(r.expected)) { const t = ts.find((x) => x.textContent === ch && !x.classList.contains("used")); if (t) { rippleAt(t); t.click(); } } }
      const g = $("go"); if (g) { rippleAt(g); g.click(); }
      vi++; if (vi < TOTAL) at2(2100, vanswer); };
    at2(5800, vanswer);
    at2(26800, () => goTab("home"));
  }
  if (REVIEW && Q.get("sec") === "1") { const h6 = habit(); h6.secLater = 1; save(h6); }
  if (DEMO === "wordsheet") goTab("me");
  if (DEMO === "card") { document.body.innerHTML = ""; document.body.style.cssText = "margin:0;background:#fff"; const im = new Image(); const dr = () => { im.src = drawCard(RECAP_SAMPLE).toDataURL("image/png"); }; im.style.cssText = "display:block;width:1080px;height:1920px"; document.body.appendChild(im); if (document.fonts && document.fonts.load) document.fonts.load("100px Anton").then(dr, dr); else dr(); }
  if (DEMO === "near") { goTab("home"); openNear(Q.get("n") || "c"); }
  if (REVIEW && Q.get("ui")) uiLoad(Q.get("ui"));
  if (DEMO === "drill") { goTab("home"); const nn = Q.get("noun") || "uphaphe", fr = allRounds().filter((x) => x.noun === nn)[0]; if (fr) { begin(dailySeed(), "pick"); rounds[0] = fr; types[0] = drillTypes([fr], [Q.get("type") === "build" ? "build" : "pick"])[0]; warm = 0; show(0); } }
  if (DEMO === "languages") { goTab("home"); openLanguages(); }
  if (DEMO === "languages2") { goTab("home"); openLanguages(true); setTimeout(() => { const g = document.querySelector("#langs .lx-go"); if (g) g.click(); }, 150); }
  if (DEMO === "packcard") { goTab("home"); fetch("packs/" + (Q.get("pack") || "xh") + ".json").then((r) => r.json()).then((d) => { openPack(Q.get("pack") || "xh", d); if (Q.get("lv") !== "0") { const g = document.querySelector("#pack .pk-go"); if (g) g.click(); } }); }
  if (DEMO === "onboarding") { goTab("home"); openJourney(); }
  if (DEMO === "discover" || DEMO === "event" || DEMO === "checkout" || DEMO === "ticket" || DEMO === "host" || DEMO === "apply") { goTab("home"); openDiscover(DEMO); }
  if (DEMO === "globe") { goTab("home"); openGlobe(); }
  if (DEMO === "story") { goTab("home"); openStory(RECAP_SAMPLE); }
  if (DEMO === "friends") goTab("friends");
  if (DEMO === "practice") goTab("practice");
  if (DEMO === "pracflow") { goTab("practice"); setTimeout(() => { const b = document.querySelector("#practice .mode.locked"); if (b) { rippleAt(b); b.click(); } }, 5500); setTimeout(() => { const g = $("recogo"); if (g) { rippleAt(g); g.click(); } }, 7400); setTimeout(() => { const x = $("close"); if (x) { rippleAt(x); x.click(); } }, 10200); setTimeout(() => goTab("me"), 11800); setTimeout(() => { const p = document.querySelector('[data-m="mt_prog"]'); if (p) { rippleAt(p); p.click(); } }, 12400); }
  if (DEMO === "ranks") { patch({ ranks: 1 }); goTab("ranks"); }
  if (DEMO === "me" || DEMO === "meprog" || DEMO === "meyou") goTab("me");
  else if (["friends", "practice", "ranks", "me"].indexOf(DEMO) >= 0) goTab(DEMO);
  const demoBegin = (m) => { begin(dailySeed(), m); };
  if (DEMO === "question") demoBegin("daily");
  if (DEMO === "build") { begin(dailySeed(), "build"); const bi = types.indexOf("build"); if (bi > 0) show(bi); }
  if (DEMO === "correct" || DEMO === "wrong") { demoBegin("daily"); const r = rounds[0], f = DEMO === "correct" ? r.expected : seededChips(r, seed, 1).find((c) => c.form !== r.expected).form; $("opts").querySelector('[data-form="' + f + '"]').click(); }
  if (DEMO === "sceneintro") demoBegin("daily");
  if (DEMO === "moveon") { demoBegin("daily"); for (let k = 0; k < 3; k++) { const r = rounds[0], f = seededChips(r, seed, 1).find((c) => c.form !== r.expected).form; $("opts").querySelector('[data-form="' + f + '"]').click(); if (k < 2) $("retry").click(); } }
  if (DEMO === "scenecheck") { demoBegin("daily"); const c0 = document.querySelector('.scopt[data-i="0"]'); if (c0) c0.click(); }
  if (DEMO === "warmdone") { demoBegin("daily"); for (const ch of buildParts(rounds[0].expected)) { const t = Array.from($("tiles").children).find((b) => b.textContent === ch && !b.classList.contains("used")); if (t) t.click(); } }
  if (DEMO === "buildwrong" || DEMO === "buildright") { begin(dailySeed(), "build"); const bi3 = types.indexOf("build"); if (bi3 > 0) show(bi3); const r = rounds[bi3 < 0 ? 0 : bi3], parts3 = buildParts(r.expected); const ts = Array.from($("tiles").children); const want = DEMO === "buildright" ? parts3 : ts.map((t) => t.textContent).filter((c) => parts3.indexOf(c) < 0).slice(0, parts3.length); for (const ch of want) { const t = ts.find((x) => x.textContent === ch && !x.classList.contains("used")); if (t) t.click(); } }
  if (DEMO === "match") beginMatch();
  if (DEMO === "scene") beginScene(true);
  if (DEMO === "scenedone") { beginScene(true); let g = 0; const tm = setInterval(() => { const f = document.querySelector(".cfoot"), r = scBeats[g]; if (f && r) { const b = f.querySelector('.copt[data-f="' + r.expected + '"]'); if (b) { b.click(); g++; } } if (g >= 5 || !document.querySelector(".chat")) clearInterval(tm); }, 650); }
  if (DEMO === "done" || DEMO === "drilldone") { if (DEMO === "done") { const t0 = new Date(), yd0 = new Date(t0); yd0.setDate(t0.getDate() - 1); const past = {}, ds4 = []; [50, 60, 60, 80].forEach((v, i) => { const d = new Date(t0); d.setDate(t0.getDate() - (4 - i)); past[dkey(d)] = v; }); for (let b = 4; b >= 1; b--) { const d = new Date(t0); d.setDate(t0.getDate() - b); ds4.push(dkey(d)); } save(Object.assign(habit(), { streak: 4, best: 5, last: dkey(yd0), todayScore: undefined, days: ds4, xpd: past, xp: 250 })); } begin(DEMO === "drilldone" ? dailySeed() - 31 : dailySeed(), "daily"); for (let i = 0; i < TOTAL; i++) { const r = rounds[i]; if (types[i] === "pick") { const f = i % 4 === 3 ? seededChips(r, seed, i + 1).find((c) => c.form !== r.expected).form : r.expected; $("opts").querySelector('[data-form="' + f + '"]').click(); } else { const ts = Array.from($("tiles").children); for (const ch of buildParts(r.expected)) { const t = ts.find((x) => x.textContent === ch && !x.classList.contains("used")); if (t) t.click(); } } $("go").click(); } }
  if (REVIEW) { const t = $("tabs"); if (t) { t.style.display = "none"; void t.offsetHeight; t.style.display = ""; } }
})();

/* ===== v9 Discover: one search, photo-led listings, one booking flow, guest and host (SAMPLE fixtures only) ===== */
function openDiscover(start) {
  if (document.getElementById("disc")) return;
  const S = { city: (start && start.city && DISC.cities.indexOf(start.city) >= 0) ? DISC.cities.indexOf(start.city) : 0, f: (REVIEW && Q.get("f")) || "all", q: "", host: false, view: "list", sel: null, qty: 1 };
  const ov = document.createElement("div"); ov.id = "disc"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Discover"); document.body.appendChild(ov);
  const money = (n) => n ? "R" + n : "Free";
  const ph = (i) => '<img src="faces/' + i + '" alt="">';
  const stack = (n) => '<span class="dc-st">' + DISC.people.slice(0, 3).map((p) => '<i>' + ph(p.i) + '</i>').join("") + '<em>' + n + ' going</em></span>';
  const tagS = '<span class="dc-ph">STOCK PHOTO \u00b7 SAMPLE</span>';
  const close = () => { ov.remove(); };
  const byId = (id) => DISC.items.find((x) => x.id === id);
  const evRow = (e) => '<button class="dc-ev" data-o="' + e.id + '" type="button"><div class="dc-evt"><b class="dc-tm">' + e.t + '</b><span class="dc-ett">' + esc(e.ttl) + '</span><span class="dc-eh">Hosted by ' + esc(e.host) + '</span>' + stack(e.going) + '</div><div class="dc-cv">' + ph(e.img) + '<span class="dc-pr">' + money(e.price) + '</span></div></button>';
  const tuCard = (e) => '<button class="dc-card" data-o="' + e.id + '" type="button"><div class="dc-cp">' + ph(e.img) + tagS + '</div><div class="dc-cb"><b>' + esc(e.ttl) + '</b><span>' + esc(e.host) + ' \u00b7 ' + esc(e.c) + '</span><span class="dc-tr">' + esc(e.ver) + '</span><span class="dc-pl"><b>' + money(e.price) + '</b> ' + e.unit + ', set by the tutor</span></div></button>';
  const bzCard = (e) => '<button class="dc-card" data-o="' + e.id + '" type="button"><div class="dc-cp">' + ph(e.img) + tagS + '</div><div class="dc-cb"><b>' + esc(e.ttl) + '</b><span>' + e.cat + ' \u00b7 ' + esc(e.c) + '</span><span class="dc-bd s' + e.st + '">' + DISC.stLabel[e.st] + (e.st === 2 && e.vd ? " " + e.vd + " \u00b7 SAMPLE" : "") + '</span><span class="dc-own">Owner: ' + esc(e.own || "not shown") + ' \u00b7 SAMPLE</span><span class="dc-own">' + (e.vd ? "Last checked " + e.vd + " (sample, review process planned)" : "Not checked yet") + '</span><span class="dc-own">No B-BBEE level shown (no certificate on file).</span></div></button><details class="dc-rep"><summary>Report this listing</summary><p>Reports go to a person, not a bot. The report form is planned, not built in this build. Removal of a listing on the owner\u2019s request is also planned.</p></details>';
  const list = () => {
    const q = S.q.trim().toLowerCase(), city = DISC.cities[S.city];
    let it = DISC.items.filter((x) => x.c === city && (S.f === "all" || x.k === S.f) && (!q || (x.ttl + " " + x.host).toLowerCase().includes(q)));
    if (S.f === "biz" || S.f === "all") it = it.filter((x) => x.k !== "biz" || x.st === 2 || S.host);
    const ev = it.filter((x) => x.k === "event"), tu = it.filter((x) => x.k === "tutor"), bz = it.filter((x) => x.k === "biz");
    let h = "";
    if (ev.length) { const days = {}; ev.forEach((e) => (days[e.d] = days[e.d] || []).push(e)); h += '<div class="dc-sec">Events</div>' + Object.keys(days).map((d) => '<div class="dc-day"><div class="dc-dl"><b>' + d.split(" ")[1] + '</b><span>' + d.split(" ")[0] + ' \u00b7 ' + d.split(" ")[2] + '</span></div><div class="dc-dr">' + days[d].map(evRow).join("") + '</div></div>').join(""); }
    if (tu.length) h += '<div class="dc-sec">Tutors</div><div class="dc-grid">' + tu.map(tuCard).join("") + '</div>';
    if (bz.length) h += '<div class="dc-sec">A taste of Zulu near you</div><div class="dc-note">Owners list themselves and say who they are. Checking papers is planned, not built. The app does not say who is Zulu-owned, the owner does.</div><div class="dc-grid">' + bz.map(bzCard).join("") + '</div>';
    if (!h) h = '<div class="dc-empty"><b>Nothing here yet in ' + city + '</b><span>Try another city or clear the search.</span></div>';
    return h;
  };
  const hostView = () => '<div class="dc-sec">Your listings</div><div class="dc-hl"><div><b>Sunday isiZulu coffee circle</b><span>9 going \u00b7 R60 each \u00b7 SAMPLE</span></div><i>Live</i></div><div class="dc-hl"><div><b>Words and football</b><span>22 going \u00b7 R40 each \u00b7 SAMPLE</span></div><i>Live</i></div>' +
    '<div class="dc-sec">What hosts pay</div><div class="dc-tbl"><div><span>Ticket price you set</span><b>R60</b></div><div><span>Service fee, taken from the sale (SAMPLE rate 10%)</span><b>\u2212R6</b></div><div class="dc-tot"><span>You receive</span><b>R54</b></div></div><div class="dc-note">Payments are a placeholder. No provider is connected.</div>' +
    '<div class="dc-sec">Before an event goes live</div><div class="dc-note">The organiser is verified first (planned). Until then listings stay in draft.</div><div class="dc-sec">Businesses</div><button class="dc-pri" data-a="apply" type="button">List your business \u00b7 Form preview</button><div class="dc-note">Learners never pay the app. Revenue comes from host fees and approved listings.</div>';
  const detail = (e) => '<div class="dc-hero">' + ph(e.img) + tagS + '<button class="dc-bk" data-a="back" type="button" aria-label="Back">\u2039</button></div><div class="dc-pg"><div class="dc-kick">' + e.d + ' \u00b7 ' + e.t + ' \u00b7 ' + esc(e.loc) + '</div><h2>' + esc(e.ttl) + '</h2><div class="dc-host"><i class="mono">' + esc(e.host[0]) + '</i><span>Hosted by <b>' + esc(e.host) + '</b></span></div><div class="dc-trust">Host description is theirs. The app only lists it.</div><p>' + esc(e.about) + '</p><div class="dc-sec" style="margin-top:14px">Going</div>' + stack(e.going) + '<div class="dc-note">Only people who chose to show up here are shown.</div><div class="dc-sec">Where</div><div class="dc-map"><i></i><span>Exact place is shared after you book. City level only until then.</span></div></div><div class="dc-bar"><div><b>' + money(e.price) + '</b><span>' + (e.price ? "per ticket, set by host" : "RSVP, no payment") + '</span></div><button class="dc-pri" data-a="buy" type="button">' + (e.price ? "Get ticket" : "RSVP") + '</button></div>';
  const checkout = (e) => { const sub = e.price * S.qty, fee = Math.round(sub * .1), tot = sub + fee; return '<div class="dc-top"><button class="dc-bk2" data-a="back" type="button" aria-label="Back">\u2039</button><b>Confirm and pay</b></div><div class="dc-pg"><div class="dc-sum"><div class="dc-sp">' + ph(e.img) + '</div><div><b>' + esc(e.ttl) + '</b><span>' + e.d + ' \u00b7 ' + e.t + '</span></div></div><div class="dc-qty"><span>Tickets</span><div><button data-a="m" type="button" aria-label="Fewer">\u2212</button><b>' + S.qty + '</b><button data-a="p" type="button" aria-label="More">+</button></div></div><div class="dc-sec">Price details</div><div class="dc-tbl"><div><span>R' + e.price + ' x ' + S.qty + '</span><b>R' + sub + '</b></div><div><span>Service fee (SAMPLE)</span><b>R' + fee + '</b></div><div class="dc-tot"><span>Total</span><b>R' + tot + '</b></div></div><div class="dc-sec">Seller</div><div class="dc-tbl dc-sl"><div><span>Company</span><b>SAMPLE Events (Pty) Ltd</b></div><div><span>Registration no.</span><b>2026/000000/07 (sample)</b></div><div><span>Address</span><b>1 Sample Road, Durban (sample)</b></div><div><span>Full price incl. fees</span><b>R' + tot + '</b></div></div><div class="dc-note">Refund policy, privacy policy and security policy: shown in full here before you pay (sample links, not live). Fixed-date event tickets have no cooling-off period. You can review, change the quantity or cancel this order before paying.</div><div class="dc-sec">Pay</div><div class="dc-pay">Payment provider not connected. This is a design placeholder: no card is taken and no key is stored.</div><div class="dc-note">Refunds: the host sets the policy and it is shown here before you pay.</div></div><div class="dc-bar"><div><b>R' + tot + '</b><span>total</span></div><button class="dc-pri" data-a="done" type="button">Reserve (sample)</button></div>'; };
  const ticket = (e) => '<div class="dc-top"><button class="dc-bk2" data-a="home" type="button" aria-label="Close">\u00d7</button><b>Your ticket</b></div><div class="dc-pg"><div class="dc-tk"><div class="dc-tkh">' + ph(e.img) + tagS + '</div><div class="dc-tkb"><b>' + esc(e.ttl) + '</b><span>' + e.d + ' \u00b7 ' + e.t + '</span><span>Hosted by ' + esc(e.host) + '</span><div class="dc-qr" aria-label="Ticket code placeholder">' + Array.from({ length: 81 }, (_, i) => '<i' + ((i * 7 + (i >> 3) * 5) % 3 === 0 || i % 10 === 0 ? ' class="o"' : "") + '></i>').join("") + '</div><div class="dc-note" style="text-align:center">SAMPLE ticket. Not valid for entry.</div><div class="dc-tr2"><b>Planned, not built:</b> a one-time code signed by the server, transfer inside the app only, the organiser verified before the event goes live, and a Report a problem and refund request button.</div></div></div></div>';
  const apply = () => '<div class="dc-top"><button class="dc-bk2" data-a="back" type="button" aria-label="Back">\u2039</button><b>List your business</b></div><div class="dc-pg"><span class="ap-pv">Form preview</span><h1 class="ap-h">Ask to be listed near a lesson</h1><p class="ap-p">Nothing you type here is sent or saved. Listing is not open yet.</p><div class="ap-f" role="group" aria-label="Business details, preview only"><label class="dc-f" for="ap_n">Business name<input id="ap_n" type="text" disabled aria-disabled="true" placeholder="Preview only"></label><label class="dc-f" for="ap_a">Area<input id="ap_a" type="text" disabled aria-disabled="true" placeholder="Broad area, for example Durban"></label><label class="dc-f" for="ap_c">Category<input id="ap_c" type="text" disabled aria-disabled="true" placeholder="For example food or crafts"></label><label class="dc-f" for="ap_l">Languages your staff say they can serve<input id="ap_l" type="text" disabled aria-disabled="true" placeholder="Self-reported, not checked"></label></div><div class="ap-n">We will not ask for a personal phone number or home address.</div><div class="dc-sec" style="font-size:16px">How it will work <em class="plantag">PLANNED</em></div><ol class="ap-s"><li>You send the details above.</li><li>A person reads them.</li><li>If approved, the business is shown beside a related lesson.</li></ol><p class="ap-p">No payment, booking, ratings or messages.</p><button class="dc-pri" data-a="back" type="button">Back</button></div>';
  const render = () => {
    const e = S.sel && byId(S.sel);
    ov.classList.toggle("dcd", S.view === "apply");
    if (S.view === "detail") ov.innerHTML = detail(e);
    else if (S.view === "checkout") ov.innerHTML = checkout(e);
    else if (S.view === "ticket") ov.innerHTML = ticket(e);
    else if (S.view === "apply") ov.innerHTML = apply();
    else ov.innerHTML = '<div class="dc-head"><div class="dc-hr"><b>Discover</b><span class="dc-sample">SAMPLE</span><button class="dc-x" data-a="close" type="button" aria-label="Close">\u00d7</button></div><div class="dc-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="dc_q" type="search" placeholder="Where, and what?" value="' + esc(S.q) + '" aria-label="Search"><button class="dc-city" data-a="city" type="button">' + DISC.cities[S.city] + ' \u25be</button></div><div class="dc-chips" role="group" aria-label="Filter">' + [["all", "All"], ["event", "Events"], ["tutor", "Tutors"], ["biz", "Food and business"]].map((c) => '<button type="button" data-f="' + c[0] + '" class="' + (S.f === c[0] ? "on" : "") + '">' + c[1] + '</button>').join("") + '</div><div class="dc-seg"><button type="button" data-a="guest" class="' + (S.host ? "" : "on") + '">Guest</button><button type="button" data-a="host" class="' + (S.host ? "on" : "") + '">Host</button><button class="dc-gl" data-a="globe" type="button">Globe</button><button class="dc-gl" data-a="langs" type="button">Languages</button></div></div><div class="dc-body">' + (S.host ? hostView() : list()) + '<div class="dc-foot">Zulu is spoken, shared and made by you and your communities. Hosts and owners describe themselves.</div></div>';
    ov.scrollTop = 0;
    const q = ov.querySelector("#dc_q"); if (q) q.addEventListener("input", () => { S.q = q.value; const b = ov.querySelector(".dc-body"); if (b) { const keep = q.selectionStart; b.innerHTML = (S.host ? hostView() : list()) + '<div class="dc-foot">Zulu is spoken, shared and made by you and your communities. Hosts and owners describe themselves.</div>'; } });
  };
  ov.addEventListener("click", (ev) => {
    const t = ev.target.closest("button"); if (!t) return;
    if (t.dataset.f) { S.f = t.dataset.f; S.host = false; render(); return; }
    if (t.dataset.o) { S.sel = t.dataset.o; const it = byId(S.sel); S.view = it.k === "event" ? "detail" : "list"; if (it.k === "event") render(); return; }
    const a = t.dataset.a; if (!a) return;
    if (a === "close") close(); else if (a === "city") { S.city = (S.city + 1) % DISC.cities.length; render(); }
    else if (a === "guest") { S.host = false; render(); } else if (a === "host") { S.host = true; render(); }
    else if (a === "globe") { close(); openGlobe(); }
    else if (a === "langs") { openLanguages(); }
    else if (a === "back") { S.view = S.view === "checkout" ? "detail" : "list"; render(); }
    else if (a === "buy") { S.qty = 1; S.view = byId(S.sel).price ? "checkout" : "ticket"; render(); }
    else if (a === "m") { S.qty = Math.max(1, S.qty - 1); render(); } else if (a === "p") { S.qty = Math.min(6, S.qty + 1); render(); }
    else if (a === "done") { S.view = "ticket"; render(); } else if (a === "home") { S.view = "list"; render(); }
    else if (a === "apply") { S.view = "apply"; render(); }
  });
  if (start === "event" || start === "checkout" || start === "ticket") { S.sel = "e2"; S.view = start === "event" ? "detail" : start; }
  if (start === "host") S.host = true; if (start === "apply") S.view = "apply";
  try { render(); } catch (err) { ov.textContent = "ERR " + err.message + " " + (err.stack || "").slice(0, 300); }
}

/* ===== v9 3D globe: globe.gl (MIT, three.js MIT) + Natural Earth countries via world-atlas (ISC). No tiles, no keys, no network after load. ===== */
function loadGlobeLib() {
  if (window.Globe) return Promise.resolve(window.Globe);
  return new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "rive/globe.gl.min.js"; sc.onload = () => (window.Globe ? res(window.Globe) : rej(new Error("no Globe"))); sc.onerror = () => rej(new Error("load")); document.head.appendChild(sc); });
}

var PINEL = {};
const CITY_IMG = { jnb: "city_jhb.jpg", dur: "city_durban.jpg", cpt: "city_capetown.jpg", pmb: "city_pmb.jpg" };
function openGlobe3d() {
  const old = $("globe"); if (old) old.remove();
  const ov = document.createElement("div"); ov.id = "globe"; ov.className = "g3"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Zulu communities, tutors, events and food around the world");
  ov.innerHTML = '<div class="gl-top"><div><span class="gl-kick">GLOBE \u00b7 SAMPLE</span><h2>Zulu,<br>anywhere.</h2></div><button class="gl-x" type="button" aria-label="Close globe">\u00d7</button></div>' +
    '<div class="g3-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="g3_q" type="search" placeholder="Search a city" aria-label="Search a city" autocomplete="off"><div class="g3-sug" id="g3_sug" hidden></div></div>' +
    '<div class="gl-chipwrap"><div class="gl-chips" role="group" aria-label="Show"><button type="button" class="on" data-f="all">EVERYONE</button><button type="button" data-f="g">COMMUNITY</button><button type="button" data-f="t">TUTORS</button><button type="button" data-f="e">EVENTS</button><button type="button" data-f="b">FOOD</button><button type="button" data-f="me">MY CIRCLE</button></div></div>' +
    '<div class="gl-stage" id="g3_st"><span class="gl-hint">DRAG TO TURN \u00b7 PINCH TO ZOOM</span><span class="g3-leg">SAMPLE \u00b7 ILLUSTRATED AVATARS, NOT REAL USERS</span></div><div class="gl-sheet" id="gl_sheet"></div>' + '<div class="g3-zoom"><button type="button" id="g3_zi" aria-label="Zoom in">+</button><button type="button" id="g3_zo" aria-label="Zoom out">\u2212</button><button type="button" id="g3_zr" aria-label="Reset view">\u21ba</button></div>';
  document.body.appendChild(ov);
  let sel = null, filt = "all", pins = [], circ = [], G = null;
  const still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const close = () => { try { if (G) G._destructor && G._destructor(); } catch (e) {} ov.remove(); };
  ov.querySelector(".gl-x").addEventListener("click", close);
  const shown = () => pins.filter((p) => filt === "all" || (filt === "g" && p.g) || (filt === "t" && p.t) || (filt === "e" && DISC.items.some((x) => x.c === p.c && x.k === "event")) || (filt === "b" && DISC.items.some((x) => x.c === p.c && x.k === "biz" && x.st === 2)) || (filt === "me" && circ.some((m) => m.c === p.id)));
  const sheet = () => { const s = $("gl_sheet"), P = shown(); ov.classList.toggle("gsel", !!sel);
    if (!sel) { s.innerHTML = '<div class="gl-sum"><b>' + P.length + ' cities</b><span>Counted only. Counts under 5 are hidden. SAMPLE</span></div><div class="gl-list" role="list">' + P.map((p) => '<button type="button" role="listitem" class="gl-city" data-c="' + p.id + '"><b>' + p.c + '</b><span>' + cnx(p.g + p.t) + '</span></button>').join("") + '</div><div class="gl-fine">City level only. Night lights: NASA\u2019s Goddard Space Flight Center, Miguel Roman (NASA/GSFC). Not endorsed by NASA.</div>'; return; }
    const p = pins.find((x) => x.id === sel);
    const nEv = DISC.items.filter((x) => x.c === p.c && x.k === "event").length, nBz = DISC.items.filter((x) => x.c === p.c && x.k === "biz" && x.st === 2).length;
    s.innerHTML = '<div class="g3-card' + (CITY_IMG[p.id] ? " ph" : "") + '">' + (CITY_IMG[p.id] ? '<img src="faces/' + CITY_IMG[p.id] + '" alt="">' : "") + '<button type="button" class="gl-back" id="gl_back" aria-label="Back to all cities">\u2039</button><span class="g3-cap">' + (CITY_IMG[p.id] ? "STOCK PHOTO \u00b7 SAMPLE" : "SAMPLE") + '</span><h3>' + p.c + '</h3><div class="g3-st"><span><b>' + (p.g + p.t < 5 ? "<5" : "5+") + '</b>circles and tutors</span><span><b>' + nEv + '</b>events</span><span><b>' + nBz + '</b>food</span></div></div><div class="gl-fine">Exact counts are hidden below 5 to protect small groups.</div>' + (dcItems(p.c) || '<div class="gl-fine">No sample listings for this city yet.</div>') + '<button type="button" class="btn s gl-near" id="gl_near">OPEN IN DISCOVER</button>';
    $("gl_back").addEventListener("click", () => { sel = null; hl(); sheet(); if (G) { G.arcsData([]); G.controls().autoRotate = !still; G.pointOfView({ altitude: 2.4 }, 700); } });
    $("gl_near").addEventListener("click", () => { close(); openDiscover({ city: p.c }); }); };
  const hl = () => { for (const e of ov.querySelectorAll(".g3-pin")) { const on = e.dataset.id === sel; e.classList.toggle("sel", on); if (e._vm) { try { e._vm.boolean("selected").value = on; } catch (x) {} } } };
  const pick = (id) => { const p = pins.find((x) => x.id === id); if (!p) return; sel = id; setTimeout(hl, 50); if (G) G.controls().autoRotate = false; if (G) { G.pointOfView({ lat: p.la, lng: p.lo, altitude: .8 }, 900); const h0 = pins.find((x) => x.id === "dur"); G.arcsData(h0 && h0.id !== p.id ? [{ a: h0.la, b: h0.lo, c: p.la, d: p.lo }] : []); } sheet(); };
  const clusters = () => { const alt = G ? G.pointOfView().altitude : 2.4, deg = alt > 2.2 ? alt * 3 : 0, P = shown(), out = [];
    for (const p of P) { const c = deg && out.find((o) => Math.hypot(o.la - p.la, (o.lo - p.lo) * Math.cos(p.la * Math.PI / 180)) < deg); if (c) { c.m.push(p); c.la = c.m.reduce((a, x) => a + x.la, 0) / c.m.length; c.lo = c.m.reduce((a, x) => a + x.lo, 0) / c.m.length; } else out.push({ la: p.la, lo: p.lo, m: [p] }); }
    return out.map((o) => o.m.length === 1 ? Object.assign({ cl: 0 }, o.m[0]) : { id: "cl:" + o.m.map((x) => x.id).join(","), cl: o.m.length, c: o.m.map((x) => x.c).join(", "), la: o.la, lo: o.lo, g: o.m.reduce((a, x) => a + x.g, 0), t: o.m.reduce((a, x) => a + x.t, 0) }); };
  let lastKey = "";
  const paint = (force) => { if (!G) return; const P = clusters(), key = P.map((p) => p.id).join("|"); if (!force && key === lastKey) return; lastKey = key; G.htmlElementsData(P); setTimeout(hl, 30); };
  ov.querySelector(".gl-chips").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; filt = b.dataset.f; sel = null; for (const x of ov.querySelectorAll(".gl-chips button")) x.classList.toggle("on", x === b); paint(true); sheet(); });
  $("gl_sheet").addEventListener("click", (e) => { const b = e.target.closest(".gl-city"); if (b) pick(b.dataset.c); });
  const qi = $("g3_q"), sg = $("g3_sug");
  const cityList = () => pins.filter((p) => p.c.toLowerCase().indexOf(qi.value.trim().toLowerCase()) >= 0);
  qi.addEventListener("focus", () => ov.classList.add("gq")); qi.addEventListener("blur", () => setTimeout(() => ov.classList.remove("gq"), 200));
  qi.addEventListener("input", () => { const v = qi.value.trim(); if (!v) { sg.hidden = true; return; } const L = cityList(); sg.innerHTML = L.length ? L.map((p) => '<button type="button" data-c="' + p.id + '">' + p.c + '</button>').join("") : '<span>No sample city by that name</span>'; sg.hidden = false; });
  sg.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; sg.hidden = true; qi.value = ""; qi.blur(); pick(b.dataset.c); });
  qi.addEventListener("keydown", (e) => { if (e.key === "Enter") { const L = cityList(); if (L[0]) { sg.hidden = true; qi.blur(); pick(L[0].id); } } });
  const zoomBy = (f) => { if (!G) return; const v = G.pointOfView(); G.pointOfView({ altitude: Math.max(.35, Math.min(3.2, v.altitude * f)) }, 450); };
  $("g3_zi").addEventListener("click", () => zoomBy(.6)); $("g3_zo").addEventListener("click", () => zoomBy(1.6));
  $("g3_zr").addEventListener("click", () => { sel = null; if (G) { G.arcsData([]); G.controls().autoRotate = !still; G.pointOfView({ lat: -5, lng: 25, altitude: 2.4 }, 900); } hl(); sheet(); });
  const cnt = () => { const f = { all: pins.length, g: pins.filter((p) => p.g).length, t: pins.filter((p) => p.t).length, e: pins.filter((p) => DISC.items.some((x) => x.c === p.c && x.k === "event")).length, b: pins.filter((p) => DISC.items.some((x) => x.c === p.c && x.k === "biz" && x.st === 2)).length, me: pins.filter((p) => circ.some((m) => m.c === p.id)).length }; for (const b of ov.querySelectorAll(".gl-chips button")) { if (!b.querySelector("i")) b.insertAdjacentHTML("beforeend", "<i>" + f[b.dataset.f] + "</i>"); } };
  const gStart = () => Promise.all([GLOBE_PROVIDER.pins(), GLOBE_PROVIDER.circle(), loadGlobeLib(), fetch("rive/countries.json").then((r) => r.json())]).then((r) => {
    pins = r[0]; circ = r[1]; cnt(); const Globe = r[2], land = r[3], st = $("g3_st"); setTimeout(() => { if (!st.querySelector(".g3-leg")) { st.insertAdjacentHTML("beforeend", '<span class="g3-leg">SAMPLE \u00b7 ILLUSTRATED AVATARS, NOT REAL USERS</span>'); } }, 600);
    G = Globe()(st).width(st.clientWidth).height(st.clientHeight).backgroundColor("rgba(0,0,0,0)").showGlobe(true).showAtmosphere(true).atmosphereColor("#6FA8FF").atmosphereAltitude(.22)
      .globeImageUrl("rive/earth-night.jpg").showGraticules(false).onGlobeReady(() => { try { const gm = G.globeMaterial(); gm.emissive.set("#ffffff"); gm.emissiveMap = gm.map; gm.emissiveIntensity = 2.4; gm.color.set("#000000"); gm.shininess = 0; gm.needsUpdate = true; } catch (e) {} })
      .arcsData([]).arcStartLat((d) => d.a).arcStartLng((d) => d.b).arcEndLat((d) => d.c).arcEndLng((d) => d.d).arcColor(() => ["#8FA9FF", "#FFFFFF"]).arcStroke(.5).arcAltitudeAutoScale(.35).arcDashLength(.4).arcDashGap(.2).arcDashAnimateTime(still ? 0 : 2200)
      .htmlElementsData([]).htmlLat((p) => p.la).htmlLng((p) => p.lo).htmlAltitude(.01)
      .htmlElement((p) => { if (!p.cl && PINEL[p.id]) return PINEL[p.id]; const n = p.g + p.t, el = document.createElement("button"); if (!p.cl) PINEL[p.id] = el; el.type = "button"; el.className = "g3-pin sn" + (p.cl ? " cl" : ""); el.setAttribute("aria-label", p.c + (n < 5 ? ", fewer than 5 sample listings" : ", 5 or more sample listings")); const ks = [0, 1, 2, 3], cnt = p.cl ? 0 : Math.min(2, Math.max(1, Math.ceil(n / 3))); el.innerHTML = p.cl ? "<em>" + p.cl + " cities</em>" : '<span class="sn-heat" style="--s:' + (50 + n * 16) + 'px"></span><span class="sn-av">' + Array.from({ length: cnt }, (_, i) => '<i style="--i:' + i + '">' + person(ks[(p.id.charCodeAt(0) + i) % 4], "happy", null, true) + "</i>").join("") + '</span><em>' + (n < 5 ? "\u2022" : "5+") + "</em>"; el.dataset.id = p.id; if (!p.cl && n >= 5) rvLoad().then((R) => { if (!R || !el.isConnected && false) return; const cv = document.createElement("canvas"); cv.width = 220; cv.height = 220; cv.className = "sn-rv"; (el.querySelector(".sn-av") || el).insertBefore(cv, null); try { const rv = new R.Rive({ src: "rive/node.riv", canvas: cv, autoplay: true, stateMachines: "Node", autoBind: true, layout: new R.Layout({ fit: R.Fit.Contain }), onLoad: () => { const vm = rv.viewModelInstance; if (vm) { vm.number("count").value = n; vm.color("accent").value = 0x66FFB020; el._vm = vm; vm.boolean("selected").value = el.classList.contains("sel"); } }, onLoadError: () => cv.remove() }); } catch (e) { cv.remove(); } }); el.addEventListener("click", () => { if (p.cl) { G.pointOfView({ lat: p.la, lng: p.lo, altitude: .7 }, 900); } else pick(p.id); }); return el; });
    
    try { for (const l of G.lights()) { if (l.isAmbientLight) l.intensity = .7; if (l.isDirectionalLight) { l.intensity = 1.3; l.position.set(-1.5, .6, 1); } } } catch (e) {}
    const c = G.controls(); c.autoRotate = !still; c.autoRotateSpeed = .5; c.enableDamping = true;
    G.pointOfView({ lat: -15, lng: 28, altitude: 1.75 }, 0);
    new ResizeObserver(() => G.width(st.clientWidth).height(st.clientHeight)).observe(st);
    G.onZoom(() => paint()); paint(true); sheet(); if (REVIEW && Q.get("pin")) setTimeout(() => pick(Q.get("pin")), 900);
  }).catch(() => { ov.remove(); openGlobe2d(); });
  { const stg = $("g3_st"); const lazy = DEMO === "globe" && !/[?&]go=1/.test(location.search); if (lazy && stg) { stg.insertAdjacentHTML("beforeend", '<button type="button" class="g3-go" id="g3_go">Tap to open the globe</button>'); $("g3_go").addEventListener("click", () => { $("g3_go").remove(); gStart(); }); } else gStart(); }
}
