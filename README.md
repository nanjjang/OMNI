# ✳ OMNI

**Turn one example into a tiny offline app.** Paste a table, write what you want the first row to look like, and inspect the rule OMNI learns. Hand someone a standalone HTML tool that runs on their own data.

[Open OMNI](https://nanjjang.github.io/OMNI/) · [Download releases](https://github.com/nanjjang/OMNI/releases) · MIT

![Example to URL transformation](docs/preview.png)

[Watch the 14-second walkthrough](https://github.com/nanjjang/OMNI/releases/download/v0.2.0/OMNI.mp4)

## Try it

Paste this table into Source.

```csv
Name,ID
Jane Park,003
Lisa Lee,012
```

Type **Hello Jane (003)** into Example output. OMNI proposes `Hello {{Name|first}} ({{ID}})` and generates **Hello Lisa (012)** for the next record. Change the rule, keep original columns or add new ones. Choose JSON, CSV, TSV, Markdown or plain text.

**Export mini app** embeds the recipe and runtime in a single HTML file. Open it offline, supply new records with matching column names in any order, and reuse the transformation. No account, model, server or browser extension required.

### Teach with two rows

If both origin and destination are NY, type **To NY**, click **Pin example + next**, then enter **To TX** for a row with LA and TX. OMNI compares both outputs to resolve the destination. Inspect the editable rule before exporting. Up to ten short examples are supported. Values identical across all examples may become literal text.

## Boundaries

- Input is UTF-8 CSV, TSV or JSON objects. Use unique headers without braces or pipes. All values become text. Missing and null values become empty strings. Nested JSON is compacted.
- Inference matches the longest known example value (at least two UTF-16 code units). It tries raw, upper, lower, trim, slug, url, digits, domain, user, first and last. Ties across columns require manual review. The first matching operation wins within a column. Check the preview, especially for coincidental matches and constants.
- Recipes include literal text and headers. Check the export dialog for private content. Only open HTML files from trusted sources. Data is processed in browser memory. No telemetry.
- CSV and TSV prefix formula-like values with an apostrophe. Text and Markdown are unescaped for spreadsheet formulas. Review before pasting. Use JSON for exact strings.
- This is a local table transformer. System-wide paste, OCR and arbitrary file conversion are outside this release.

## Develop

Node 22+ and npm. Run `npm ci`, `npm run build`, then open `dist/index.html`. Run `npm test` for inference and integrity checks. Run `npx playwright install chromium` and `node verify.js` for offline export and replay.

Save a recipe from the app and run `node cli.js recipe.json json < data.csv` in a shell with input redirection.

Contributions welcome. Include an example input, expected output and one case where your rule should decline to infer. Use synthetic data in reports.

MIT © nanjjang and OMNI contributors. Papa Parse is distributed under its own MIT notice in NOTICE.

