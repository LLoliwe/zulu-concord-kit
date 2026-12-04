/**
 * build-apps.ts: bundle the two static apps into dist/ with plain node.
 * No bundler dependency: type stripping is a tiny transform over the
 * repo's own erasable-syntax TypeScript, run with node's strip-types.
 * Never hand edit dist/.
 */
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Strip erasable TypeScript from the repo's own sources.
 * Only handles the syntax that actually appears in core/ and apps/
 * (type aliases, param/return/const annotations, generics on new,
 * `as const`, `import type`). Anything else must be written as plain JS.
 */
export function stripTypes(src: string): string {
  const out: string[] = [];
  let inTypeAlias = false;
  for (const line of src.split("\n")) {
    if (inTypeAlias) {
      if (/^};?\s*$/.test(line)) inTypeAlias = false;
      continue;
    }
    if (/^\s*(export\s+)?type\s/.test(line)) {
      if (!/;\s*$/.test(line)) inTypeAlias = true;
      continue;
    }
    if (/^\s*import\s+type\s/.test(line)) continue;
    let s = line;
    s = s.replace(/\s+as\s+const\b/g, "");
    s = s.replace(/new (Map|Set)<[^>]*>/g, "new $1");
    // Return type on a signature line: covers both plain names and
    // object-literal / array types (`: { a: X }[] {`). The signature
    // must keep its opening brace.
    s = s.replace(/^(\s*(?:export\s+)?(?:async\s+)?function\s+\w+\([^)]*\))\s*:\s*.*\{$/, "$1 {");
    if (/^\s*(?:export\s+)?(?:async\s+)?function\s+\w+\(/.test(s)) {
      s = s.replace(/(\(|,\s*)([A-Za-z_$][\w$]*)\s*:\s*[^,)=]+/g, "$1$2");
    }
    s = s.replace(/^(\s*(?:export\s+)?(?:const|let)\s+[A-Za-z_$][\w$]*)\s*:\s*[^=]+?(\s*=\s*)/, "$1$2");
    out.push(s);
  }
  return out.join("\n");
}

/** Collapse multi-line import statements into single lines. */
function collapseImports(src: string): string {
  return src.replace(/import\s*\{([^}]*)\}\s*from\s*(["'][^"']*["']);?/g, (_m, names, from) => {
    const flat = names.replace(/\s+/g, " ").trim();
    return `import { ${flat} } from ${from};`;
  });
}

/** Strip module-local imports/exports glue for concatenation. */
function bare(src: string): string {
  return collapseImports(src)
    .split("\n")
    .filter((l) => !/^\s*import\s/.test(l) && !/^\s*export\s*\{/.test(l))
    .join("\n");
}

/** core.js: generated tables + concord logic, no imports. */
function buildCore(): string {
  const tables = bare(stripTypes(readFileSync(join(repoRoot, "core/generated/tables.ts"), "utf8")));
  const concord = bare(stripTypes(readFileSync(join(repoRoot, "core/concord.ts"), "utf8")));
  return `${tables}\n${concord}\nexport { meta, classes, personConcords, knownGaps };\n`;
}

/** main.js: the app's logic + DOM wiring, importing only ./core.js.
 *  Shared modules (beads.ts) are concatenated before the app's own files. */
function buildMain(app: string): string {
  const shared = readFileSync(join(repoRoot, "apps", "shared", "beads.ts"), "utf8");
  const sources = ["logic.ts", "forfeit.ts", "plural.ts", "srs.ts", "hint.ts", "main.ts"].filter((f) => existsSync(join(repoRoot, "apps", app, f))).map((f) =>
    collapseImports(readFileSync(join(repoRoot, "apps", app, f), "utf8"))
  );
  // Merge every name imported from core across the app's files into ONE
  // import line: two separate lines would redeclare shared identifiers
  // (e.g. `meta`) and the whole module would fail to parse.
  const names = new Set<string>();
  for (const s of sources) {
    const m = s.match(/import\s*\{([^}]*)\}\s*from\s*["']\.\.\/\.\.\/core\/index\.ts["'];?/);
    if (m) for (const n of m[1].split(",")) { const t = n.trim(); if (t) names.add(t); }
  }
  const imports = [`import { ${[...names].join(", ")} } from "./core.js";`];
  const bodies = [shared, ...sources]
    .map((s) => bare(stripTypes(s)))
    .join("\n");
  return `${imports.join("\n")}\n${bodies}\n`;
}

/** Copy the self-hosted fonts (and their OFL licences) into an app's dist. */
/** Files with people in them: review builds only. blank.png stands in for them in the public build. */
const PEOPLE_FILE = /^(person_|face_|hero_ma|gen_|scene_)/;
const PEOPLE_REF = /\b(person_[a-z0-9_]+|face_[a-z0-9_]+|hero_ma(?:_blur)?|gen_[a-z0-9_]+|scene_[a-z0-9_]*)\.(jpg|png)/g;
function copyFonts(outDir: string): void {
  const src = join(repoRoot, "apps", "shared", "fonts");
  const out = join(outDir, "fonts");
  { // language packs: draft data files, provenance required per item, index generated from files
    const pSrc = join(repoRoot, "apps", "shared", "packs"), pOut = join(outDir, "packs"); const codes: string[] = [];
    if (existsSync(pSrc)) { mkdirSync(pOut, { recursive: true });
      for (const f of readdirSync(pSrc)) { if (!f.endsWith(".json")) continue; if (f.startsWith("_") && process.env.PUBLIC_BUILD === "1") continue; const d = JSON.parse(readFileSync(join(pSrc, f), "utf8"));
        for (const lv of d.levels || []) for (const it of lv.items || []) for (const k of ["id", "en", "text", "model", "prompt_id", "licence", "source"]) if (!it[k]) throw new Error("pack " + f + " item " + (it.id || "?") + " missing " + k);
        if (d.status !== "draft" && d.status !== "checked") throw new Error("pack " + f + " bad status");
        for (const lv of d.levels || []) for (const it of lv.items || []) if (/not stated|unreviewed/i.test(it.licence) && d.status !== "draft") throw new Error("pack " + f + " has an unreviewed licence but is not draft");
        copyFileSync(join(pSrc, f), join(pOut, f)); if (!f.startsWith("_")) codes.push(f.replace(".json", "")); }
      writeFileSync(join(pOut, "index.json"), JSON.stringify(codes)); }
  }
  { const iSrc = join(repoRoot, "apps", "shared", "i18n-drafts"), iOut = join(outDir, "i18n"); if (existsSync(iSrc)) { mkdirSync(iOut, { recursive: true }); for (const f of readdirSync(iSrc)) if (/^ui_[a-z]+\.json$/.test(f)) { const d = JSON.parse(readFileSync(join(iSrc, f), "utf8")); if (d.status !== "draft") throw new Error("ui " + f + " not draft"); copyFileSync(join(iSrc, f), join(iOut, f)); } } }
  const faceSrc = join(repoRoot, "apps", "shared", "faces");
  const faceOut = join(outDir, "faces");
  if (existsSync(faceSrc)) { mkdirSync(faceOut, { recursive: true }); for (const f of readdirSync(faceSrc)) { if (process.env.PUBLIC_BUILD === "1" && (PEOPLE_FILE.test(f))) continue; copyFileSync(join(faceSrc, f), join(faceOut, f)); } }
  const rvSrc = join(repoRoot, "apps", "shared", "rive"), rvOut = join(outDir, "rive");
  if (existsSync(rvSrc)) { mkdirSync(rvOut, { recursive: true }); for (const f of readdirSync(rvSrc)) copyFileSync(join(rvSrc, f), join(rvOut, f)); }
  const mlSrc = join(repoRoot, "apps", "shared", "maplibre"), mlOut = join(outDir, "maplibre");
  if (existsSync(mlSrc)) { mkdirSync(mlOut, { recursive: true }); for (const f of readdirSync(mlSrc)) copyFileSync(join(mlSrc, f), join(mlOut, f)); }
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(src)) {
    copyFileSync(join(src, f), join(out, f));
  }
}

function generate(): void {
  const dist = join(repoRoot, "dist");
  rmSync(dist, { recursive: true, force: true });
  const theme = readFileSync(join(repoRoot, "apps", "shared", "theme.css"), "utf8");
  for (const app of ["umlungisi", "iqhoshambazo"]) {
    const outDir = join(dist, app);
    mkdirSync(outDir, { recursive: true });
    copyFonts(outDir);
    writeFileSync(join(outDir, "core.js"), buildCore());
    { let mj = buildMain(app); if (process.env.PUBLIC_BUILD === "1") { mj = mj.replace(PEOPLE_REF, "blank.png"); const before = mj; mj = mj.replace('const REVIEW = Q.get("review") === "1";', "const REVIEW = false;"); if (mj === before && app === "iqhoshambazo") throw new Error("PUBLIC_BUILD: could not switch review mode off"); } writeFileSync(join(outDir, "main.js"), mj); }
    writeFileSync(join(outDir, "theme.css"), theme);
    if (existsSync(join(repoRoot, "apps", app, "skin.css"))) writeFileSync(join(outDir, "skin.css"), readFileSync(join(repoRoot, "apps", app, "skin.css"), "utf8"));
    writeFileSync(
      join(outDir, "index.html"),
      readFileSync(join(repoRoot, "apps", app, "index.html"), "utf8")
    );
    console.log(`build-apps: ${app} -> dist/${app} (core.js, main.js, theme.css, index.html, fonts/)`);
  }

  // Landing page: static, links the two apps.
  copyFileSync(join(repoRoot, "apps", "landing", "index.html"), join(dist, "index.html"));
  console.log("build-apps: landing -> dist/index.html");

  // Self-verify: emitted core.js must carry the generator stamp and the API.
  const coreJs = readFileSync(join(dist, "umlungisi", "core.js"), "utf8");
  if (!/AUTO-GENERATED/.test(coreJs)) throw new Error("build-apps: core.js is missing generated tables");
  for (const fn of ["classify", "subjectConcord", "objectConcord", "ruleSource", "checkAgreement"]) {
    if (!new RegExp(`export function ${fn}`).test(coreJs)) {
      throw new Error(`build-apps: core.js lost ${fn}()`);
    }
  }
  if (/from ["'][^"']*\.ts["']/.test(coreJs)) throw new Error("build-apps: core.js still imports .ts");
  for (const app of ["umlungisi", "iqhoshambazo"]) {
    const html = readFileSync(join(dist, app, "index.html"), "utf8");
    if (!/rel="stylesheet" href="\.\/theme\.css"/.test(html)) {
      throw new Error(`build-apps: ${app} index.html does not link ./theme.css`);
    }
    // No external requests at runtime: fonts must be local, no http(s) assets.
    if (/src="https?:|href="https?:\/\/[^"]*\.(woff2|css|js)"/.test(html)) {
      throw new Error(`build-apps: ${app} index.html requests an external asset`);
    }
    const mainJs = readFileSync(join(dist, app, "main.js"), "utf8");
    if (!/export function strandFor/.test(mainJs)) {
      throw new Error(`build-apps: ${app} main.js is missing the shared strand generator`);
    }
  }
  const css = readFileSync(join(dist, "umlungisi", "theme.css"), "utf8");
  if (/url\(\s*["']?https?:/.test(css)) throw new Error("build-apps: theme.css requests an external URL");
  if (!/fonts\/host-grotesk-vf\.woff2/.test(css)) {
    throw new Error("build-apps: theme.css does not use the self-hosted display font");
  }
  // Auth account-linking test case (runs on every build): the Google-then-email
  // case must resolve to ONE account, never spawn a duplicate.
  const iqhJs = readFileSync(join(dist, "iqhoshambazo", "main.js"), "utf8");
  const fnBlock = iqhJs.match(/function resolveSignIn[\s\S]*?function mergeAccounts[\s\S]*?\n}/);
  if (!fnBlock) throw new Error("build-apps: auth account-resolution functions missing");
  const linkRun = new Function(fnBlock[0] + "; return { resolveSignIn, mergeAccounts };")() as {
    resolveSignIn: (a: unknown[], m: string, idf: { email?: string; phone?: string }, v: boolean) => { kind: string; account?: string };
    mergeAccounts: (k: { id: string; streak: number; xp: number }, d: { id: string; streak: number; xp: number }) => { kept: string; streak: number; xp: number };
  };
  const accts = [{ id: "acc-1", email: "nandi@example.com", phone: "+27700000000", methods: ["google"], streak: 5, xp: 300 }];
  const r1 = linkRun.resolveSignIn(accts, "google", { email: "nandi@example.com" }, true);
  if (r1.kind !== "same" || r1.account !== "acc-1") throw new Error("auth-link test: Google re-login must hit the same account");
  const r2 = linkRun.resolveSignIn(accts, "email", { email: "nandi@example.com" }, true);
  if (r2.kind !== "link" || r2.account !== "acc-1") throw new Error("auth-link test: verified email on a Google account must link, not duplicate");
  const r3 = linkRun.resolveSignIn(accts, "email", { email: "nandi@example.com" }, false);
  if (r3.kind !== "blocked") throw new Error("auth-link test: unverified email must never auto-link");
  const r4 = linkRun.resolveSignIn(accts, "phone", { phone: "+27700000000" }, true);
  if (r4.kind !== "link" || r4.account !== "acc-1") throw new Error("auth-link test: verified phone must link to the same account");
  const mg = linkRun.mergeAccounts({ id: "acc-1", streak: 5, xp: 300 }, { id: "acc-2", streak: 1, xp: 20 });
  if (mg.kept !== "acc-1" || mg.streak !== 5 || mg.xp !== 320) throw new Error("auth-link test: merge must keep the original account and never reset streak/XP");
  // OTP mock-code path: the demo code verifies, the expired fixture is rejected
  // as expired, and any other code is rejected as wrong (never silently passes).
  const ccBlock = iqhJs.match(/function checkCode[\s\S]*?\n}/);
  if (!ccBlock) throw new Error("auth-otp test: checkCode function missing");
  const MOCK_CODE_M = iqhJs.match(/MOCK_CODE = "(\d{6})"/);
  const MOCK_EXP_M = iqhJs.match(/MOCK_EXPIRED = "(\d{6})"/);
  if (!MOCK_CODE_M || !MOCK_EXP_M) throw new Error("auth-otp test: mock code constants missing");
  const ccRun = new Function("const MOCK_CODE = \"" + MOCK_CODE_M[1] + "\"; const MOCK_EXPIRED = \"" + MOCK_EXP_M[1] + "\"; " + ccBlock[0] + "; return checkCode;")() as (c: string) => string;
  if (ccRun(MOCK_CODE_M[1]) !== "ok") throw new Error("auth-otp test: the demo code must verify");
  if (ccRun(MOCK_EXP_M[1]) !== "expired") throw new Error("auth-otp test: the expired fixture must be rejected as expired");
  if (ccRun("000000") !== "wrong") throw new Error("auth-otp test: a wrong code must be rejected as wrong");
  console.log("build-apps: auth-link + auth-otp tests ok (one account, unverified never auto-links, merge keeps streak/XP, demo/expired/wrong codes resolve)");
  { // generated-image slots: every gen_* file needs a complete provenance entry, and may never carry a STOCK label
    const gdir = join(repoRoot, "apps/shared/faces"); const man = existsSync(join(gdir, "generated.json")) ? JSON.parse(readFileSync(join(gdir, "generated.json"), "utf8")) : {}; const need = ["tool", "prompt", "reference_url", "reference_author", "reference_licence", "generated_on", "depicts"];
    for (const f of existsSync(gdir) ? readdirSync(gdir) : []) { if (!f.startsWith("gen_")) continue; const e = man[f]; if (!e) throw new Error("generated image without provenance entry: " + f); for (const k of need) if (!e[k]) throw new Error("generated.json " + f + " missing " + k); }
  }
  if (process.env.PUBLIC_BUILD === "1") { // public build must not reference or ship any people file
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
    for (const f of walk(join(repoRoot, "dist"))) { const base = f.split("/").pop() as string; if (PEOPLE_FILE.test(base)) throw new Error("PUBLIC_BUILD ships a people file: " + f);
      if (/\.(js|html|css|json)$/.test(base) && !f.includes("/rive/")) { const txt = readFileSync(f, "utf8"); PEOPLE_REF.lastIndex = 0; const m = PEOPLE_REF.exec(txt); if (m) throw new Error("PUBLIC_BUILD references a people file (" + m[0] + ") in " + f); } }
    console.log("build-apps: public build has no people files and no references to them");
  }
  { // syntax gate: every built app script must parse as an ES module (the type stripper can mangle one-line functions with object literals)
    for (const f of readdirSync(join(repoRoot, "dist"), { withFileTypes: true })) { if (!f.isDirectory()) continue; const mj = join(repoRoot, "dist", f.name, "main.js"); if (!existsSync(mj)) continue;
      const tmp = join(repoRoot, "dist", f.name, ".syntax-check.mjs"); writeFileSync(tmp, readFileSync(mj, "utf8"));
      try { execFileSync(process.execPath, ["--check", tmp], { stdio: "pipe" }); } catch (e) { rmSync(tmp, { force: true }); throw new Error("syntax check failed for dist/" + f.name + "/main.js: " + String((e as any).stderr || e).split("\n").slice(0, 4).join(" | ")); }
      rmSync(tmp, { force: true }); }
    console.log("build-apps: dist main.js syntax check ok");
  }
  { const marker = join(repoRoot, "dist", "REVIEW_BUILD_NOT_DEPLOYABLE.txt");
    if (process.env.PUBLIC_BUILD === "1") rmSync(marker, { force: true });
    else writeFileSync(marker, "Review build: contains sample data switches and stock photos of people with no model release. Do not deploy or publish. Use PUBLIC_BUILD=1 npm run build.\n"); }
  console.log("build-apps: self-check ok (API complete, no .ts imports, theme+fonts local, beads bundled)");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  generate();
}
