// Copies only the public app files into the GitHub Pages folder. Run: node copy-to-site.js
// Leaves out ma'am's class data (test/maam.*) and anything else that is not part of the app.
import { cpSync, mkdirSync, rmSync, existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL(".", import.meta.url));
const DEST = process.argv[2] || join(homedir(), "Documents", "GitHub", "MoneyCompass");
const KEEP = ["index.html", "test.html", "manifest.webmanifest", "sw.js", "sample-profile.json", "README.md", "package.json", "serve.js", "copy-to-site.js", "ui", "src", "data", "icons", "test"];
const SKIP = new Set(["maam.json", "maam.test.js"]);

mkdirSync(DEST, { recursive: true });
for (const name of readdirSync(DEST)) if (name !== ".git") rmSync(join(DEST, name), { recursive: true, force: true });
for (const name of KEEP) {
  if (!existsSync(join(SRC, name))) continue;
  cpSync(join(SRC, name), join(DEST, name), { recursive: true, filter: (p) => !SKIP.has(p.split(/[\\/]/).pop()) });
}
writeFileSync(join(DEST, ".nojekyll"), "");
console.log("Copied app files to", DEST);
