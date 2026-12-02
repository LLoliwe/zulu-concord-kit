/**
 * build-apps.ts: bundle the two static apps into dist/ with plain node.
 * No bundler dependency: type stripping is a tiny transform over the
 * repo's own erasable-syntax TypeScript, run with node's strip-types.
 * Never hand edit dist/.
 */
import { copyFileSync, readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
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
  const sources = ["logic.ts", "main.ts"].map((f) =>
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
function copyFonts(outDir: string): void {
  const src = join(repoRoot, "apps", "shared", "fonts");
  const out = join(outDir, "fonts");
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
    writeFileSync(join(outDir, "main.js"), buildMain(app));
    writeFileSync(join(outDir, "theme.css"), theme);
    writeFileSync(
      join(outDir, "index.html"),
      readFileSync(join(repoRoot, "apps", app, "index.html"), "utf8")
    );
    console.log(`build-apps: ${app} -> dist/${app} (core.js, main.js, theme.css, index.html, fonts/)`);
  }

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
  if (!/fonts\/bricolage-grotesque-latin-wght-normal\.woff2/.test(css)) {
    throw new Error("build-apps: theme.css does not use the self-hosted display font");
  }
  console.log("build-apps: self-check ok (API complete, no .ts imports, theme+fonts local, beads bundled)");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  generate();
}
