import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const data = Object.fromEntries(
  ["entries", "regions", "glossary", "site"].map((k) => [k, JSON.parse(read(`data/${k}.json`))])
);

// Keep the JSON from ever closing the script tag or breaking the line.
const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const css = read("assets/style.css");
const js = read("assets/app.js").replace(/<\/script/gi, "<\\/script");

let html = read("index.html");
// Use replacer functions: the CSS and JS contain "$&", which String.replace would otherwise expand.
html = html.replace(/\s*<link rel="stylesheet" href="assets\/style.css">/, () => `\n<style>\n${css}\n</style>`);
html = html.replace(
  /<script src="assets\/app.js" defer><\/script>/,
  () => `<script>window.__EMBEDDED_DATA__ = ${json};</script>\n<script>\n${js}\n</script>`
);
if (html.includes("assets/")) throw new Error("Unresolved asset reference in index.html");

mkdirSync(join(root, "downloads"), { recursive: true });
const out = join(root, "downloads", data.site.standaloneFile);
writeFileSync(out, html);
console.log(`Wrote ${out} (${(html.length / 1024).toFixed(0)} KB)`);
