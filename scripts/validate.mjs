import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const fail = (m) => errors.push(m);

function load(name) {
  try {
    return JSON.parse(readFileSync(join(root, "data", name), "utf8"));
  } catch (e) {
    fail(`data/${name}: ${e.message}`);
    return [];
  }
}

const entries = load("entries.json");
const regions = load("regions.json");
const glossary = load("glossary.json");
const site = load("site.json");
const regionIds = new Set();
const str = (v) => typeof v === "string" && v.trim().length > 0;

function checkQuotes(w, list) {
  if (list === undefined) return;
  if (!Array.isArray(list)) { fail(`${w}: quotes must be a list`); return; }
  list.forEach((q, i) => {
    if (!q || !str(q.text)) fail(`${w}: quotes[${i}] needs text`);
    if (!q || !str(q.attribution)) fail(`${w}: quotes[${i}] needs an attribution (author, work, translator)`);
    if (!q || !/^https?:\/\/\S+$/.test(q.url ?? "")) fail(`${w}: quotes[${i}] needs a url to the source text`);
    if (q && q.context !== undefined && !str(q.context)) fail(`${w}: quotes[${i}].context must be non-empty text`);
  });
}

function checkSources(w, list) {
  if (list === undefined) return;
  if (!Array.isArray(list)) { fail(`${w}: sources must be a list`); return; }
  list.forEach((s, i) => {
    if (!s || !str(s.title)) fail(`${w}: sources[${i}] needs a title`);
    if (!s || !/^https?:\/\/\S+$/.test(s.url ?? "")) fail(`${w}: sources[${i}] needs an http(s) url`);
  });
}

regions.forEach((r, i) => {
  const w = `regions.json[${i}] (${r.id ?? "?"})`;
  if (!/^[a-z0-9-]+$/.test(r.id ?? "")) fail(`${w}: id must be lowercase letters, digits and hyphens`);
  if (regionIds.has(r.id)) fail(`${w}: duplicate id`);
  regionIds.add(r.id);
  for (const k of ["name", "short", "intro", "whyItMattered"]) if (!str(r[k])) fail(`${w}: missing "${k}"`);
  if (!/^#[0-9a-fA-F]{6}$/.test(r.color ?? "")) fail(`${w}: color must be a hex value like #BA7517`);
  if (!Array.isArray(r.techniques) || !r.techniques.length) fail(`${w}: techniques must be a non-empty list`);
  else r.techniques.forEach((t, j) => { if (!str(t.title) || !str(t.text)) fail(`${w}: techniques[${j}] needs title and text`); });
  const s = r.summary ?? {};
  for (const k of ["firstUse", "firstManufacture", "notable"]) if (!str(s[k])) fail(`${w}: summary.${k} missing`);
});

const ids = new Set();
entries.forEach((e, i) => {
  const w = `entries.json[${i}] (${e.id ?? "?"})`;
  if (!/^[a-z0-9-]+$/.test(e.id ?? "")) fail(`${w}: id must be lowercase letters, digits and hyphens`);
  if (ids.has(e.id)) fail(`${w}: duplicate id`);
  ids.add(e.id);
  if (!Number.isInteger(e.year) || e.year === 0) fail(`${w}: year must be a non-zero integer (negative = BCE)`);
  if (!str(e.topic)) fail(`${w}: missing topic`);
  if (!str(e.description)) fail(`${w}: missing description`);
  if (!["u", "m", "e"].includes(e.type)) fail(`${w}: type must be "u", "m" or "e"`);
  if (!regionIds.has(e.region)) fail(`${w}: unknown region "${e.region}"`);
  if (e.featured !== undefined && typeof e.featured !== "boolean") fail(`${w}: featured must be true or false`);
  if (e.note !== undefined && !str(e.note)) fail(`${w}: note must be non-empty text`);
  if (e.debated !== undefined && typeof e.debated !== "boolean") fail(`${w}: debated must be true or false`);
  checkSources(w, e.sources);
  checkQuotes(w, e.quotes);
  if (site.requireNoteSources && e.note !== undefined && !(Array.isArray(e.sources) && e.sources.length)) fail(`${w}: every note needs at least one source link in "sources"`);
});

const gIds = new Set();
const seenTerms = new Map();
glossary.forEach((g) => { if (g.id) gIds.add(g.id); });
glossary.forEach((g, i) => {
  const w = `glossary.json[${i}] (${g.id ?? "?"})`;
  if (!/^[a-z0-9-]+$/.test(g.id ?? "")) fail(`${w}: id must be lowercase letters, digits and hyphens`);
  if (!str(g.term)) fail(`${w}: missing term`);
  if (!str(g.definition)) fail(`${w}: missing definition`);
  if (g.aliases !== undefined && (!Array.isArray(g.aliases) || !g.aliases.every(str))) fail(`${w}: aliases must be a list of non-empty strings`);
  checkSources(w, g.sources);
  if (g.autolink !== undefined && typeof g.autolink !== "boolean") fail(`${w}: autolink must be true or false`);
  if (g.see !== undefined) {
    if (!Array.isArray(g.see)) fail(`${w}: see must be a list of glossary ids`);
    else g.see.forEach((s) => { if (!gIds.has(s)) fail(`${w}: see refers to unknown id "${s}"`); });
  }
  for (const name of [g.term, ...(g.aliases ?? [])]) {
    const k = String(name).toLowerCase();
    if (seenTerms.has(k) && seenTerms.get(k) !== g.id) fail(`${w}: "${name}" is already used by "${seenTerms.get(k)}"`);
    seenTerms.set(k, g.id);
  }
});
if (new Set(glossary.map((g) => g.id)).size !== glossary.length) fail("glossary.json: duplicate ids");

if (!/^[a-z0-9-]+\.html$/.test(site.standaloneFile ?? "")) fail('site.json: standaloneFile must be a file name such as "my-site.html"');
for (const k of ["title", "lede", "footer"]) if (!str(site[k])) fail(`site.json: missing "${k}"`);
if (!Array.isArray(site.summaryHeadings) || site.summaryHeadings.length !== 4) fail('site.json: summaryHeadings must list four column names');
for (const k of ["u", "m", "e"]) {
  const t = site.types?.[k];
  if (!t || !str(t.label) || !str(t.blurb)) fail(`site.json: types.${k} needs label and blurb`);
}

if (errors.length) {
  console.error(`Found ${errors.length} problem(s):\n- ` + errors.join("\n- "));
  process.exit(1);
}
console.log(`OK: ${entries.length} entries, ${regions.length} regions, ${glossary.length} glossary terms.`);
