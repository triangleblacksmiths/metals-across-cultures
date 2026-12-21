# Metals Across Cultures

A static website showing when different cultures first used metals and when they began manufacturing them, across seven regions: the Near East and Anatolia, Europe, Scandinavia, Africa, South Asia, East Asia and the Americas.

There is no build step and no dependencies. All content lives in two JSON files, so most edits never touch code.

```
index.html            page shell
assets/style.css      styling (light and dark mode, print styles)
assets/app.js         renders the timeline and region pages from the data
data/entries.json     every timeline entry
data/site.json        title, intro text, entry-type labels, footer, standalone file name
data/regions.json     region names, colors, intro text, techniques, summary
data/glossary.json    glossary terms (also auto-linked from the text)
scripts/validate.mjs  checks the data files for mistakes
scripts/build-standalone.mjs  bundles everything into one HTML file (downloads/metals-timeline.html)
.github/workflows/    validates every change and deploys to GitHub Pages
```

## Run locally

Browsers block `fetch` on `file://` pages, so serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Standalone single-file copy

The site header has a **Download HTML** link that saves `downloads/metals-timeline.html`: one file with the styles, script and all data inlined. It opens directly from disk (no server needed), works offline apart from the source links, and can be emailed or hosted anywhere. The link is hidden inside the standalone copy itself.

To rebuild it after editing the data:

```bash
node scripts/build-standalone.mjs
```

The file name comes from `standaloneFile` in `data/site.json`. The GitHub Actions workflow rebuilds the file on every deploy, so the live site always offers an up-to-date download. A copy is also committed to `downloads/` so the link works when you run the site locally.

## Put it on GitHub

This folder is already a git repository with one commit on `main`. To publish it:

```bash
# with the GitHub CLI
gh repo create metals-across-cultures --public --source=. --remote=origin --push

# or create an empty repository on github.com, then
git remote add origin https://github.com/<your-username>/metals-across-cultures.git
git push -u origin main
```

## Publish with GitHub Pages

1. Push this folder to a GitHub repository (branch `main`).
2. In the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push a change. The workflow in `.github/workflows/pages.yml` validates the data and deploys the site.

Pull requests run the validation only, so broken data cannot reach the live site.

## Edit the timeline

Open `data/entries.json`. Each entry looks like this:

```json
{
  "id": "africa-iron-800bce",
  "year": -800,
  "topic": "Iron",
  "type": "m",
  "region": "africa",
  "featured": true,
  "description": "Smelting in West and Central Africa (Termit, Nok), independently developed",
  "source": "https://example.org/optional-citation"
}
```

| Field | Required | Notes |
| --- | --- | --- |
| `id` | yes | Unique. Lowercase letters, digits and hyphens. |
| `year` | yes | Whole number. **Negative means BCE** (`-800` is 800 BCE, `600` is 600 CE). Never `0`. |
| `topic` | yes | Shown as the entry title (the metal or subject). |
| `type` | yes | `"u"` first use (shaping found or native metal), `"m"` manufacture (smelting, alloying, casting, refining), `"e"` milestone (trade route, policy, landmark event). |
| `region` | yes | Must match an `id` in `regions.json`. |
| `description` | yes | One sentence. Plain text only. |
| `featured` | no | `true` shows the entry on the combined timeline. Entries without it appear on region pages and when "Include regional detail entries" is ticked. |
| `note` | no | An annotation, shown in a collapsible "Note" under the entry. Use it for context, evidence, or caveats. |
| `debated` | no | `true` adds a "Debated" badge and includes the entry in the "Debated dates only" filter. |
| `quotes` | no | A list of quotations from historical writers, shown under the entry. See below. |
| `sources` | no | A list of `{ "title", "url" }` links, shown in the entry's note panel. Recommended for any new or disputed date. |

Entries are sorted by `year` automatically, so you can add them anywhere in the file.

### Quotations

Each quotation looks like this:

```json
"quotes": [
  {
    "context": "Optional line shown above the quotation.",
    "text": "Their armour was of bronze, and their houses of bronze...",
    "attribution": "Hesiod, Works and Days (about 700 BCE), translated by H. G. Evelyn-White (1914)",
    "url": "https://theoi.com/Text/HesiodWorksDays.html"
  }
]
```

Rules for quotations:

- Name the author, the work and the translator in `attribution`, and link to the text in `url`.
- Use public-domain texts and translations (for example, translations published before 1930), and check the wording against the linked page.
- Use `/` between lines of verse.
- Keep them short. A line or two is usually enough.
- Tick "Quotations only" on the home page to see just the quoted entries.

## Edit a region

Open `data/regions.json`. Each region has `name`, `short` (used in nav and filters), `color`, `intro`, a list of `techniques` (each with a `title` and `text`), `whyItMattered`, and a `summary` row for the table on the home page.

## Edit the glossary

Open `data/glossary.json`. Each term looks like this:

```json
{
  "id": "lost-wax-casting",
  "term": "Lost-wax casting",
  "definition": "A casting method in which a wax model is covered in clay...",
  "aliases": ["lost-wax", "lost wax"],
  "autolink": true,
  "see": ["piece-mold-casting"]
}
```

| Field | Required | Notes |
| --- | --- | --- |
| `id` | yes | Unique. Used in links such as `#/glossary/lost-wax-casting`. |
| `term` | yes | The headword. |
| `definition` | yes | Plain text. |
| `aliases` | no | Other spellings or plurals to recognize in the text. |
| `autolink` | no | Defaults to `true`. Set `false` for very common words (such as "bronze") that would add noise if linked everywhere. They still appear on the glossary page. |
| `see` | no | Ids of related terms. |

Whenever a term or alias appears in an entry, note, region text or the summary table, the first occurrence in that block is turned into a dotted-underline link to its glossary entry, with the definition as a hover tooltip. Terms are listed alphabetically, so you can add them anywhere in the file.

## Add a region

1. Add a new object to `data/regions.json`. Pick a unique lowercase `id` and a hex `color`.
2. Add entries to `data/entries.json` that use that `id`.

Navigation, filters, the summary table and the region page are generated from the data.

## Change the site text

`data/site.json` holds the title, the intro paragraph, the three entry-type labels, the footer line, the standalone file name, and `requireNoteSources`. When `requireNoteSources` is `true` the validator rejects any note without a source link. It is `false` here because the older notes were written before source links were added; new notes should still include them.

## Check your changes

```bash
node scripts/validate.mjs
```

It reports duplicate ids, unknown regions, bad years, missing fields, malformed colors, malformed `quotes` and `sources`, and glossary problems such as unknown `see` references or two terms sharing the same alias. CI runs the same check.

## A note on accuracy

Dates for early metallurgy are approximate and some are debated, notably early iron in India and Africa and the Haya steel claims. When changing a date, add a `source` and say in the pull request if scholars disagree.
