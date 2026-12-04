// Review-build screen check (normal build, not PUBLIC_BUILD). Opens each stable review URL at 390 and 320 wide,
// fails on page errors, 4xx/5xx, missing expected element, or text outside its container. Saves PNGs to OUT (default /tmp/review-shots).
// Usage: npm run build && PUPPETEER_NM=/path/node_modules node scripts/check-review-urls.mjs
import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url"; import { mkdirSync, readFileSync } from "node:fs";
const require = createRequire(process.env.PUPPETEER_NM ? join(process.env.PUPPETEER_NM, "x.js") : import.meta.url);
const puppeteer = require("puppeteer-core");
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "dist"), PORT = 8698, OUT = process.env.OUT || "/tmp/review-shots"; mkdirSync(OUT, { recursive: true });
const srv = spawn("python3", ["-m", "http.server", String(PORT)], { cwd: root, stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const URLS = [
  ["picker1", "?review=1&demo=languages", "#langs .lx-go"],
  ["picker2", "?review=1&demo=languages2", "#langs .lx-s3:not([hidden])"],
  ["welcome", "?review=1&demo=onboarding", "#wel .wl-go"],
  ["packcard-xh", "?review=1&demo=packcard&pack=xh", "#pack .pk-bd"],
  ["packcard-ve", "?review=1&demo=packcard&pack=ve", "#pack .pk-bd"],
  ["list-business", "?review=1&demo=apply", ".dc-pg .dc-f input[disabled]"],
  ["drill-pick", "?review=1&demo=drill&noun=uphaphe", "#opts .opt[data-form=lu]"],
  ["drill-build", "?review=1&demo=drill&noun=uphaphe&type=build", "#tiles .tile"],
  ["ui-xh", "?review=1&ui=xh", "#tabs .tab"],
];
const bad = []; const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"], headless: "new" });
try {
  for (const W of [390, 320]) for (const [name, q, sel] of URLS) {
    const p = await b.newPage(); await p.setViewport({ width: W, height: W === 320 ? 640 : 844, deviceScaleFactor: 2 });
    p.on("pageerror", (e) => bad.push(name + "@" + W + " page error " + e.message));
    p.on("response", (r) => { if (r.status() >= 400) bad.push(name + "@" + W + " " + r.status() + " " + r.url()); });
    await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html" + q, { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 1200));
    if (name === "picker1") { await p.evaluate(() => { const d = document.querySelector("#langs .lx-more"); if (d) d.open = true; }); await new Promise((r) => setTimeout(r, 300)); }
    if (!(await p.$(sel))) bad.push(name + "@" + W + " missing " + sel);
    if (name === "packcard-xh" || name === "packcard-ve") { const t = await p.$eval("#pack .pk-bd", (e) => e.textContent); if (!/Draft, not reviewed/.test(t)) bad.push(name + " badge text: " + t); }
    if (name === "drill-pick") { const forms = await p.$$eval("#opts .opt", (e) => e.map((x) => x.dataset.form)); if (forms.length !== 4 || new Set(forms).size !== 4 || forms.filter((f) => f === "lu").length !== 1) bad.push("drill-pick chips: " + forms.join(",")); }
    if (name === "ui-xh") { const t = await p.$eval("#tabs .tab", (e) => e.textContent.trim()); if (/^TODAY$/i.test(t)) bad.push("ui-xh tab label not applied"); }
    const clip = await p.evaluate(() => { const o = []; document.querySelectorAll("#langs *,#wel *,#pack *,#disc *").forEach((el) => { if (!el.getClientRects().length) return; const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) return; const r = document.createRange(); r.selectNodeContents(el); const bb = r.getBoundingClientRect(); if (bb.width && (bb.right > innerWidth + 1 || bb.left < -1)) o.push((el.className || el.tagName) + ":" + el.textContent.trim().slice(0, 20)); }); return o.slice(0, 4); });
    for (const x of clip) bad.push(name + "@" + W + " text outside screen: " + x);
    await p.screenshot({ path: join(OUT, name + "_" + W + ".png") }); await p.close();
  }
} finally { await b.close(); }
// 195px (200% zoom of 390) page overflow on every review URL, and keyboard traversal on the picker and both drill modes.
const b3 = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"], headless: "new" });
try {
  for (const [name, q] of URLS) { const p = await b3.newPage(); await p.setViewport({ width: 195, height: 422 });
    await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html" + q, { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 900));
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) bad.push(name + "@195 horizontal overflow"); await p.close(); }
  const tabs = async (q, n) => { const p = await b3.newPage(); await p.setViewport({ width: 390, height: 844 }); await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html" + q, { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 900));
    if (q.includes("languages")) await p.evaluate(() => { const d = document.querySelector("#langs .lx-more"); if (d) d.open = false; });
    const seq = []; for (let i = 0; i < n; i++) { await p.keyboard.press("Tab"); await new Promise((r) => setTimeout(r, 40)); seq.push(await p.evaluate(() => { const a = document.activeElement; return a ? a.tagName + ":" + (a.id || a.className || "").toString().split(" ")[0] + ":" + (a.textContent || "").trim().replace(/\s+/g, " ").slice(0, 8) : ""; })); } await p.close(); return seq; };
  // colour lint: no light ground other than pure #FFFFFF (Lebo: no cream, off-white or light grey), on every review screen reachable here
  for (const spec of ["?review=1&demo=friends|home", "?review=1&demo=friends|practice", "?review=1&demo=friends|me", "?review=1&demo=friends|friends", "?review=1&demo=friends|ranks", "?review=1&demo=languages", "?review=1&demo=drill&noun=uphaphe", "?review=1&demo=drill&noun=uphaphe&type=build", "?review=1&demo=onboarding", "?review=1&demo=packcard&pack=xh", "?review=1&demo=wordsheet", "?review=1&demo=apply", "?review=1&demo=ticket", "?review=1&demo=checkout", "?review=1&demo=event", "?review=1&demo=card", "?review=1&demo=correct", "?review=1&demo=wrong", "?review=1&demo=match", "?review=1&demo=meprog", "?review=1&demo=meyou", "?review=1&demo=pracflow", "?review=1&demo=scene", "?review=1&demo=discover"]) { const [q, tab] = spec.split("|"); const ctx = await b3.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 390, height: 844 });
    await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html" + q, { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 500));
    if (tab) await p.evaluate((t) => { const h = document.querySelector("[data-t=" + t + "]"); if (h) h.click(); }, tab); await new Promise((r) => setTimeout(r, 600));
    const off = await p.evaluate(() => { const o = new Set(); for (const e of document.querySelectorAll("body *")) { if (!e.offsetParent && getComputedStyle(e).position !== "fixed") continue; const cs = getComputedStyle(e); const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/.exec(cs.backgroundColor); if (!m) continue; const a = m[4] === undefined ? 1 : +m[4]; if (a >= 0.5 && Math.min(+m[1], +m[2], +m[3]) >= 225 && !(+m[1] === 255 && +m[2] === 255 && +m[3] === 255)) o.add(e.tagName + "." + [...e.classList].join(".") + " " + cs.backgroundColor); } const isGold = (c) => { const k = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/.exec(c); if (!k) return false; const a = k[4] === undefined ? 1 : +k[4]; return a >= 0.5 && +k[1] > 190 && +k[2] > 120 && +k[2] < 220 && +k[3] < 120 && +k[1] - +k[3] > 110; };
      for (const e of document.querySelectorAll("body *")) { if (!e.offsetParent && getComputedStyle(e).position !== "fixed") continue; const cs = getComputedStyle(e); for (const prop of ["backgroundColor", "color", "borderTopColor"]) if (isGold(cs[prop])) o.add("GOLD " + prop + " " + e.tagName + "." + [...e.classList].join(".")); }
      return [...o].slice(0, 4); });
    for (const x of off) bad.push("off-white ground on " + spec + ": " + x); await ctx.close(); }
  // clipped / overlapping text and legacy blue, on Home, Practice, Me at 390 and 195
  for (const W of [390, 195]) for (const tab of ["home", "practice", "me"]) { const ctx = await b3.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: W, height: W === 390 ? 844 : 640 });
    await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html?review=1&demo=friends", { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 500));
    await p.evaluate((t) => document.querySelector("[data-t=" + t + "]").click(), tab); await new Promise((r) => setTimeout(r, 700));
    const rep = await p.evaluate((t) => { const out = []; const root = document.getElementById(t); const tns = []; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n = tw.nextNode(); n; n = tw.nextNode()) { const pe = n.parentElement; if (n.textContent.trim() && pe && pe.offsetParent && !pe.closest("svg")) tns.push(n); }
      const R = tns.map((n) => { const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); return { e: n.parentElement, b }; }).filter((x) => x.b.width > 0 && x.b.top < innerHeight - 70);
      for (const { e, b } of R) { if (b.right > innerWidth + 1 || b.left < -1) out.push("outside " + e.className + ":" + e.textContent.trim().slice(0, 20)); const cs = getComputedStyle(e); for (let a = e.parentElement; a && a !== root; a = a.parentElement) { const ac = getComputedStyle(a); if (ac.overflowX !== "visible" || ac.overflow === "hidden") { const ar = a.getBoundingClientRect(); if (b.right > ar.right + 1 || b.left < ar.left - 1) out.push("clipped by " + a.className + ":" + e.textContent.trim().slice(0, 20)); break; } }
        const m = /rgb\((\d+), (\d+), (\d+)/.exec(cs.color); if (m && +m[3] > 200 && +m[1] < 100) out.push("blue text " + e.className); const bg = /rgb\((\d+), (\d+), (\d+)/.exec(cs.backgroundColor); if (bg && +bg[3] > 200 && +bg[1] < 100) out.push("blue fill " + e.className); }
      for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const sh = (q) => ({ left: q.left, right: q.right, top: q.top + q.height * 0.22, bottom: q.bottom - q.height * 0.22 }); const a = sh(R[i].b), c = sh(R[j].b); if (R[i].e === R[j].e || R[i].e.contains(R[j].e) || R[j].e.contains(R[i].e)) continue; const w = Math.min(a.right, c.right) - Math.max(a.left, c.left), h = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top); if (w > 3 && h > 3) out.push("overlap " + R[i].e.textContent.trim().slice(0, 14) + " / " + R[j].e.textContent.trim().slice(0, 14)); }
      return out.slice(0, 6); }, tab);
    const lint2 = await p.evaluate((t) => { const out = []; const root = document.getElementById(t);
      const lum = (c) => { const k = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * k[0] + 0.7152 * k[1] + 0.0722 * k[2]; };
      const parse = (s) => { const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/.exec(s); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; };
      const bgOf = (e) => { for (let a = e; a; a = a.parentElement) { const c = parse(getComputedStyle(a).backgroundColor); if (c && c[3] > 0.5) return c; } return [255, 255, 255, 1]; };
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); for (let n = tw.nextNode(); n; n = tw.nextNode()) { const e = n.parentElement; if (!n.textContent.trim() || !e.offsetParent || e.closest("svg")) continue; const r = document.createRange(); r.selectNodeContents(n); const bb = r.getBoundingClientRect(); if (bb.top > innerHeight - 70 || bb.width === 0) continue; const fg = parse(getComputedStyle(e).color), bg = bgOf(e); if (!fg) continue; const L1 = lum(fg), L2 = lum(bg), cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); if (cr < 4.5) out.push("low contrast " + cr.toFixed(1) + " " + n.textContent.trim().slice(0, 18)); }
      for (const e of root.querySelectorAll("div,span,em,i,section,button")) { if (!e.offsetParent) continue; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); if (r.width < 24 || r.height < 24 || r.top > innerHeight - 70) continue; const hasBorder = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none"; if (!hasBorder) continue; if (e.querySelector("svg,img,canvas,input,button,a") || e.innerText.trim() || e.tagName === "BUTTON") continue; out.push("empty box " + e.tagName + "." + [...e.classList].join(".")); }
      return out.slice(0, 6); }, tab);
    for (const x of lint2) bad.push(tab + "@" + W + " " + x);
    for (const x of rep) bad.push(tab + "@" + W + " " + x); await ctx.close(); }
  { const ctx = await b3.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: 390, height: 844 }); await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html?review=1", { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 900));
    if (!(await p.$("#wel .r5-promenade"))) bad.push("first run (no demo) does not reach the new welcome"); await ctx.close(); }
  for (const W of [390, 320, 195]) { const ctx = await b3.createBrowserContext(); const p = await ctx.newPage(); await p.setViewport({ width: W, height: 640 }); const sl = (ms) => new Promise((r) => setTimeout(r, ms));
    await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html?review=1&demo=friends", { waitUntil: "networkidle0" }); await sl(600); await p.evaluate(() => { const k = document.querySelector("#wel .wl-skip"); if (k) k.click(); const h = document.querySelector("[data-t=home]"); if (h) h.click(); }); await sl(900);
    const hov = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth); const bn = await p.evaluate(() => document.querySelectorAll("#home .bt, #home .bento").length && [...document.querySelectorAll("#home .bt")].some((e) => e.offsetParent));
    const prim = await p.evaluate(() => [...document.querySelectorAll("#home button.start")].filter((e) => e.offsetParent).length);
    if (hov) bad.push("home@" + W + " horizontal overflow"); if (bn) bad.push("home@" + W + " legacy cards visible"); if (prim !== 1) bad.push("home@" + W + " primary actions: " + prim);
    await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html?review=1&demo=drill&noun=uphaphe", { waitUntil: "networkidle0" }); await sl(800);
    for (let i = 0; i < 70; i++) { const st = await p.evaluate(() => { const e = document.getElementById("end"); if (e && !e.hidden && e.scrollHeight > 50) return "end"; const go = document.getElementById("go"); if (go && go.offsetParent) { go.click(); return "go"; } const o = document.querySelector("#opts .opt:not(.right):not(.wrong)"); if (o && o.offsetParent) { o.click(); return "opt"; } const t = document.querySelector("#tiles .tile:not(.used)"); if (t) { t.click(); return "tile"; } return "?"; }); if (st === "end") break; await sl(220); }
    await sl(700); const rv = await p.evaluate(() => ({ ov: document.documentElement.scrollWidth > innerWidth, ledger: !!document.querySelector("#end dl.ledger"), dup: (document.getElementById("end").innerText.match(/Current level/g) || []).length }));
    if (rv.ov) bad.push("results@" + W + " horizontal overflow"); if (!rv.ledger || rv.dup !== 1) bad.push("results@" + W + " ledger missing or duplicate level"); await p.close(); await ctx.close(); }
  { const p = await b3.newPage(); await p.setViewport({ width: 390, height: 844 }); await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html?review=1&demo=drill&noun=uphaphe", { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 700));
    await p.evaluate(() => document.querySelector("#opts .opt:not([data-form=lu])").click()); await new Promise((r) => setTimeout(r, 500));
    const t = await p.$eval("#banner", (e) => e.textContent);
    if (!t.includes("For uphaphe, this draft class 11 rule expects lu-.") || /words take|first sound tells you the family|is a .* word, so/.test(t)) bad.push("wrong-answer copy: " + t.slice(0, 160));
    const chips = await p.evaluate(() => document.body.innerText); if (/Draft cards/.test(chips)) bad.push("Draft cards label still present"); await p.close(); }
  const ps = await tabs("?review=1&demo=languages", 4);
  if (!/^BUTTON/.test(ps[1]) || !/Continue/.test(ps[2]) || !/^SUMMARY/.test(ps[3])) bad.push("picker tab order: " + ps.join(" > "));
  for (const [q, label] of [["?review=1&demo=drill&noun=uphaphe", "pick"], ["?review=1&demo=drill&noun=uphaphe&type=build", "build"]]) {
    const s = await tabs(q, 6); const got = s.slice(2, 6).map((x) => x.split(":")[2].replace(/OWNED.*/, "")); const want = label === "pick" ? got : ["zi", "bu", "l", "u"]; if (label === "pick" && (got.includes("u-") || got.filter((g) => g === "lu-").length !== 1)) bad.push("pick uphaphe chips ambiguous: " + got.join(","));
    if (!/close/.test(s[0]) || !/hintbtn/.test(s[1]) || JSON.stringify(got) !== JSON.stringify(want)) bad.push(label + " tab order: " + s.join(" > ")); }
} finally { await b3.close(); }
// 14-noun drill: one example noun per noun class from rules/concords.json; each must open a card with answer options or tiles.
const NOUNS = JSON.parse(readFileSync(join(root, "..", "rules", "concords.json"), "utf8")).classes.map((x) => x.example.noun);
if (NOUNS.length !== 14) bad.push("expected 14 class nouns, got " + NOUNS.length);
const b2 = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"], headless: "new" });
try {
  for (const n of NOUNS) { const p = await b2.newPage(); await p.setViewport({ width: 390, height: 844 });
    p.on("pageerror", (e) => bad.push("noun " + n + " page error " + e.message));
    await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html?review=1&demo=drill&noun=" + n, { waitUntil: "networkidle0" }); await new Promise((r) => setTimeout(r, 700));
    if (!(await p.$("#opts .opt, #tiles .tile"))) bad.push("noun " + n + ": no card rendered");
    { const t = (await p.title()) + " " + (await p.evaluate(() => document.body.innerText)); if (/iqhoshambazo/i.test(t)) bad.push("noun " + n + ": old app name shown"); if (n === NOUNS[0] && !/Hlanga/.test(t)) bad.push("brand: Hlanga not shown"); }
    await p.close(); }
  { const p = await b2.newPage(); await p.setViewport({ width: 390, height: 844 }); p.on("pageerror", (e) => bad.push("coffee page error " + e.message));
    await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html?review=1&demo=coffee", { waitUntil: "networkidle0" });
    await p.evaluate(() => document.querySelector("[data-t=practice]").click()); await new Promise((r) => setTimeout(r, 500));
    const st = async () => p.evaluate(() => ({ dis: document.getElementById("cfck") && document.getElementById("cfck").disabled, res: (document.getElementById("cfres") || {}).textContent || "", sec: (document.querySelector(".coffee") || {}).textContent || "" }));
    const typeIt = async (t, confirm) => { await p.$eval("#cfin", (e) => { e.value = ""; }); await p.type("#cfin", t); if (confirm) await p.click("#cfok"); };
    let x = await st(); if (!/Draft, not speaker-checked/.test(x.sec) || x.dis !== true) bad.push("coffee: not Draft or Check enabled before confirm");
    await typeIt("[line x]", false); x = await st(); if (x.dis !== true) bad.push("coffee: Check enabled without Confirm");
    await p.click("#cfok"); await p.click("#cfck"); x = await st(); if (!/Draft cue text/.test(x.res)) bad.push("coffee: known miss gave no pack hint: " + x.res);
    await typeIt("[line zzz]", true); await p.click("#cfck"); x = await st(); if (!/Not covered in this lesson/.test(x.res) || /wrong|incorrect/i.test(x.res)) bad.push("coffee: uncovered variant label: " + x.res);
    await typeIt("[line a]", true); await p.click("#cfck"); x = await st(); if (!/Draft prompt 2/.test(x.sec)) bad.push("coffee: did not advance on match");
    await p.reload({ waitUntil: "networkidle0" }); await p.evaluate(() => document.querySelector("[data-t=practice]").click()); await new Promise((r) => setTimeout(r, 500)); x = await st(); if (!/Continue coffee meetup/.test(x.sec)) bad.push("coffee: no Continue offer after reload");
    await p.close(); }
} finally { await b2.close(); srv.kill(); }
if (bad.length) { console.error("review check FAILED:\n" + bad.join("\n")); process.exit(1); }
console.log("review check ok: " + URLS.length * 2 + " screens + " + NOUNS.length + " nouns, shots in " + OUT);
