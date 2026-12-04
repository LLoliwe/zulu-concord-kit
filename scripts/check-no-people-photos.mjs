// Fails if any people-photo file name is tracked in git. Run before every push.
import { execSync } from "node:child_process";
const files = execSync("git ls-files", { encoding: "utf8" }).split("\n").filter(Boolean);
const bad = files.filter((f) => /(^|\/)(person_|face_|hero_ma|scene_)[^/]*$/.test(f));
if (bad.length) { console.error("people photo files are tracked:\n" + bad.join("\n")); process.exit(1); }
console.log("no people photo files tracked (" + files.length + " files checked)");
