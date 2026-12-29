# ✳ OMNI

**Turn one example into a tiny offline app.** Paste a table, write what you want the first row to look like, and inspect the rule OMNI learns. Hand someone a standalone HTML tool that runs on their own data.

[Open OMNI](https://nanjjang.github.io/OMNI/) · [Download releases](https://github.com/nanjjang/OMNI/releases) · MIT

![Example to URL transformation](docs/preview.png)

[Watch the 14-second walkthrough](https://github.com/nanjjang/OMNI/releases/download/v0.2.0/OMNI.mp4)

[한국어 설명](README.ko.md) · [Windows Lens](https://github.com/nanjjang/OMNI/releases/latest/download/OMNI-Windows-x64.zip)

## From screenshots to a spreadsheet

On Windows x64, extract the release ZIP and open **OMNI-Lens.exe**. Copy a cropped table screenshot and press **Ctrl + Alt + O** while Lens is open. Windows OCR uses installed language packs. Review the editable result against the image, tune Gap if whitespace separates columns, then **Copy + OMNI** and paste into Source. Download Excel or teach a transformation. Lens never registers a startup item. The binary is unsigned.

Columns are estimated from whitespace. Overlapping text, grid lines, unusual fonts and merged cells can defeat extraction. Multiple OCR passes can also add false words. Check every important value.

## More local tools

- Drop **XLSX** to import the first visible sheet. Raw values only, including serial dates. Formulas and error cells are rejected. Download Excel writes literal strings, preserving IDs. No workbook styling is round-tripped.
- **Image fit** accepts a pasted or dropped PNG, JPEG or WebP. Enter a KiB limit. OMNI tries quality settings, then reduces dimensions if needed. Output is still WebP or JPEG. Animation and metadata are discarded.
- Use **Reset rules** to return to the input columns. The live preview is capped at 150 rows or 16,000 characters. Download and copy use all records.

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
- This is a local table transformer. System-wide paste interception and arbitrary file conversion are outside this release.

## Develop

Node 22+ and npm. Run `npm ci`, `npm run build`, then open `dist/index.html`. Run `npm test` for inference and integrity checks. Run `npx playwright install chromium` and `node verify.js` for offline export and replay.

Save a recipe from the app and run `node cli.js recipe.json json < data.csv` in a shell with input redirection.

For Excel and image verification, install Pillow and openpyxl, then run `node verify-media.js`. Build the Windows companion with .NET 10 using `dotnet publish windows/Omni.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true`. Put omni.html from the web build beside the EXE. With Korean OCR installed, use `python windows/verify.py path/to/OMNI-Lens.exe` to compare all cells of a synthetic table.

Contributions welcome. Include an example input, expected output and one case where your rule should decline to infer. Use synthetic data in reports.

MIT © nanjjang and OMNI contributors. Papa Parse and fflate are distributed under their MIT notices in NOTICE.

