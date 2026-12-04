// Headless runtime check for PUBLIC_BUILD=1: no 4xx/5xx requests, no page errors, no request for a people file.
// Needs puppeteer-core and a Chrome binary (CHROME=/path). Usage: PUBLIC_BUILD=1 npm run build && node scripts/check-public-build.mjs
import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
const require = createRequire(process.env.PUPPETEER_NM ? join(process.env.PUPPETEER_NM, "x.js") : import.meta.url);
const puppeteer = require("puppeteer-core");
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "dist"), PORT = 8697;
const srv = spawn("python3", ["-m", "http.server", String(PORT)], { cwd: root, stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const PEOPLE = /(person_|face_|hero_ma|gen_|scene_)/; const bad = [];
const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"], headless: "new" });
try {
  for (const W of [390, 320]) for (const q of ["", "?review=1", "?demo=languages", "?demo=meyou"]) {
    const p = await b.newPage(); await p.setViewport({ width: W, height: 844 });
    p.on("response", (r) => { const u = r.url(); if (r.status() >= 400 && true) bad.push(r.status() + " " + u); });
    p.on("request", (r) => { if (PEOPLE.test(r.url())) bad.push("people file requested " + r.url()); }); p.on("pageerror", (e) => bad.push("pageerror " + e.message)); p.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) bad.push("csp: " + m.text().slice(0, 160)); });
    await p.goto("http://localhost:" + PORT + "/iqhoshambazo/index.html" + q, { waitUntil: "networkidle0" });
    for (const t of ["today", "practice", "versus", "friends", "me"]) { await p.evaluate((t) => { const x = [...document.querySelectorAll("button")].find((e) => e.textContent.trim().toLowerCase() === t); if (x) x.click(); }, t); await new Promise((r) => setTimeout(r, 500)); const clip = await p.evaluate(() => { const out = []; document.querySelectorAll("body *").forEach((el) => { if (!el.offsetParent) return; const own = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) return; const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); if (!b.width) return; const a = el.parentElement && el.parentElement.closest("section,button,li,.bt,.lx-t,div[class]"); if (!a) return; const ab = a.getBoundingClientRect(); if (ab.width && (b.right > ab.right + 1 || b.left < ab.left - 1) && getComputedStyle(a).overflow !== "auto" && getComputedStyle(a).overflowX !== "auto" && getComputedStyle(a).overflowX !== "scroll") out.push((el.className || el.tagName) + ":" + el.textContent.trim().slice(0, 20)); }); return out.slice(0, 5); }); for (const x of clip) bad.push("text beyond its container at " + W + " on " + t + " " + q + ": " + x); const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (ov > 1) bad.push("horizontal overflow " + ov + "px at " + W + " on " + t + " " + q); }
    await p.close();
  }
} finally { await b.close(); srv.kill(); }
if (bad.length) { console.error("PUBLIC BUILD CHECK FAILED:\n" + [...new Set(bad)].join("\n")); process.exit(1); }
console.log("public build runtime check ok: no 4xx/5xx, no people-file request, no page errors");
