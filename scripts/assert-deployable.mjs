// Deploy guard: exits 1 unless dist is a PUBLIC_BUILD=1 build (no review marker, faces/ allow-list only: city_*, earth-night, blank).
import { existsSync, readdirSync } from "node:fs"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist"); const bad = [];
if (existsSync(join(dist, "REVIEW_BUILD_NOT_DEPLOYABLE.txt"))) bad.push("dist is a review build (marker file present)");
const faces = join(dist, "iqhoshambazo", "faces"); if (existsSync(faces)) for (const f of readdirSync(faces)) if (!/^(city_[a-z0-9_]+\.(jpg|png)|earth-night\.[a-z]+|blank\.png|ATTRIBUTION\.md|generated\.json)$/.test(f)) bad.push("file not on the public allow-list: " + f);
if (existsSync(join(dist, "pyrum")) || existsSync(join(dist, "iqhoshambazo", "pyrum"))) bad.push("pyrum preview must not be in dist");
if (bad.length) { console.error("NOT DEPLOYABLE:\n" + bad.join("\n")); process.exit(1); }
console.log("dist is a public build: deployable by this check");
