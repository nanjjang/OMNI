# Contributing to OMNI

Start with Node 22+ and npm. Run `npm ci`, `npm run build`, then open `dist/index.html`. Production HTML contains the scripts, typefaces and third-party notices. Edit the source and rebuild. Run `npm run pages` whenever the browser build changes to regenerate the deployment including the matching service worker. CI compares the public copy with the tested build. Run `node icons.js` and `node social.js` with Chromium installed after changing the brand mark.

## Where to work

| User need | Entry points |
| --- | --- |
| Find a rule across examples or complete a column | teaching.js, disagree.js, completion.js, teach-ui.js, teach-panel.js, origins.js |
| Interpret an input or learn a rule | engine.js, audit.js, inspector.js |
| Save or reopen a project, switch a draft or replay in Node | project.js, workspace.js, workspace-records.js, workspace-view.js, cli.js |
| Keep the workspace responsive on large tables | bulk-input.js, steps.js, job.js, archive.js |
| Fill or append a sheet in a copy of an Excel workbook | workbook-parts.js, workbook-copy.js, workbook-ui.js, xlsx.js |
| Add a table or image conversion | graph.js, batch.js, xlsx.js, image.js |
| Share selected rows and review changes to notes | review-maker.js, review-scope.js, review-page-data.js, review-page-runtime.js, review-page-return.js, review-attachments.js, notes-review.js |
| Review and reconcile files | compare.js, compare-ui.js |
| Extract repeated text and export reusable tools | extract.js, extract-ui.js, recipe.js, tool.js |
| Build an offline form or issue a mobile pass | entry-model.js, entry-builder.js, entry-fields.js, entry-store.js, entry-ui.js, pass.js |
| Publish a filtered table as a standalone guide | guide-model.js, guide-ui.js, guide-data.js, guide-runtime.js, guide-reader.css |
| Check attendance and reconcile two offline copies | attendance.js, door-ui.js, door-review.js, door-camera.js, qr-reader.js |
| Print labels and hand off layouts | label-layout.js, label-ui.js, label-paper.js, label-sheet.css, share.js |
| Change the workspace | index.html, style.css, app.js, grid.js, preview.js, locale.js |
| Run rules in another application | runtime.js, standalone.js, service.js |
| Extend selection tools | extension/selection.js, windows/Lens.cs |

Use synthetic examples. Describe the defect or user task first. Include a failing case and the expected transformation. Keep source columns in order, preserve text identifiers, expose ambiguity and describe lossy steps. Keep third-party processing opt-in. Do not add analytics, blanket site permissions or a background clipboard reader.

## Verify behavior

- Run `npm run verify:package` to install the tarball in isolation without registry access and verify its command, programmatic import and worker. Run `node verify-offline.js` with Chromium to exercise saved HTML, mixed-release updates, offline replay and scoped removal.
- Run `npm test` for table integrity, conversion routes, local HTTP and CLI behavior.
- Install Chromium with `npx playwright install chromium`. Run `node verify.js` for offline replay, recipe exports and large tables.
- Run `node verify-visual.js` to edit one occurrence of a repeated field, change part order and undo the change, check a failure past row 2,100 and open a saved tool without the private source. Pass an app URL and `firefox` or `webkit` to use those engines.
- Run `node verify-teach.js` to distinguish overlapping patterns, block stale and conflicting answers, preserve already-filled cells, and replay a taught column on new input.
- Run `node verify-extract.js` for a full round trip from sample lines through browser, saved recipe, offline tool, CLI and ZIP conversion.
- Run `node verify-encoding.js` for a mixed-encoding batch, two versions of a Korean CSV, a corrupt byte past the preview and the exported Node and HTML tools. Pass firefox or webkit to verify another engine.
- Run `node verify-handoff.js` to check workbook edits against an independent Excel reader. Exercise the linked field preview, verify that the original sheet still reopens and ask what private values a recipient could see.
- Run `node verify-search.js` for a multilingual lookup in a wide table of 28,032 rows, interrupted searches and draft recovery. `node verify-mobile.js` follows touch jumps and checks the active row after a correction or invalid rule. `node verify-focus.js` checks that previewing another field preserves the raw export and undo history. Try Firefox and WebKit by passing the page URL and engine as arguments.
- Run `node demo-studio.js` after building. It follows the English and Korean examples from the README and guide, including a lookup across the linked pickup sheets. Review the captures in `work/` at laptop and phone widths.
- Run `node verify-design.js` for source selection, keyboard commands, editing, zoom-width reflow and automated contrast checks. Inspect English and Korean layouts visually.
- With Pillow, openpyxl and zxing-cpp installed, run `node verify-entry.js` to issue, edit and remove passes, resume an Excel list, scan the rendered pass after recompression and verify private drafts stay out of both export formats. Run `node demo-entry.js` to produce both sample forms and replay them offline from their QR cards.
- Run `node verify-project.js` with Python and openpyxl. A mobile tab and installed CLI must recover the same CSV. An error on row 501 must keep the open draft. A changed reference sheet must block reconnection. `node demo-project.js` recreates the pickup kit and checks that an actual Studio save matches examples/Pickup.omni.json.
- Run `node verify-inbox.js` and `node verify-transfer.js` after changes to request files, the guest editor or the scanner. They reopen downloads offline, protect drafts, mix incomplete sets and compare exact source lines after approval. The camera fixture uses a rotated browser canvas. `node measure-scanner.js` compares decoded frames at fixed scales under blur and JPEG compression. It makes no physical camera measurements.
- With Poppler, Pillow, pypdf and zxing-cpp installed, run `node verify-handout.js`. The shipping app generates A4 and Letter output, then both an independent decoder and Studio reassemble the selected rows from whole pages. The bilingual example is written to `work/OMNI-QR-Workshop.pdf`. Run `node relay-cover.js` to update the README posters.
- Run `node verify-replies.js` to build an offline review page with a private filter, recover edits on a second device, reject an out-of-scope ID and apply only a simple change to reordered text. `node demo-reply.js` exports the two actual pages in `docs/reply/` and `docs/reply-ko/` and builds `work/OMNI-Reply-Kit.zip`. Use `node demo-reply.js --check` to compare published bytes with fresh downloads and replay the conflict without rewriting the site.
- Run `node verify-notes.js` with Python and openpyxl installed. A second spreadsheet implementation inspects the exported columns and reorders, removes and edits records. The browser must apply only the chosen changes to their exact original lines. `node demo-review-notes.js` writes the two-language practice kit after exercising both decisions on a conflicting room assignment.
- Run `node verify-intake.js` for headerless data, repeated messages, exact line edits across pages, XLSX literals, selected guide fields and cancellation with a previous draft. `node demo-notes.js` and `node demo-notes.js --ko` capture real downloads. Then `node pack-notes.js` bundles the bilingual offline exercise. With FFmpeg on PATH, `node film-notes.js --render` exports a silent walkthrough. Add `--ko` for Korean. The original videos use a separately generated soundtrack. It is not needed to build or run OMNI.
- Run `node verify-guide.js` to check excluded data in both generations of a reader, the second page of identical titles in a 25,000-row CSV and a Korean search. Regenerate public workshop guides with `node demo-guide.js` after a build. `node demo-guide.js --check` compares both actual exports to the files in `docs/`.
- Run `node verify-arrivals.js` with openpyxl to compare actual workbooks from two desks, check cancellation, reassigned numbers, reset recovery and exact duplicate times. Chromium also reads a rotated pass through a simulated camera and releases tracks if permission arrives late. No physical camera is invoked.
- Run `node verify-results.js` to trace a label to its original characters and reference row, change the rule and undo it, then search a wide table and catch a failed lookup beyond the preview.
- Run `node verify-lookup.js` with openpyxl to compare all pickup labels against the original sheets, check two-key repairs and unmatched exports, and replay separate, private inputs in HTML, a link and a Node tool.
- Run `node verify-workbook.js` with openpyxl and Pillow. It imports a two-sheet workbook, fills blank labels, appends a separate sheet and checks formatting, untouched ZIP members, original cell addresses and hidden-sheet handling. Pass a base URL and optionally firefox or webkit to repeat the round trip.
- Run `node verify-review.js` with openpyxl for compound keys, filtered paging and selective workbook exports. It checks the portable changes file against a reordered source, a newer unrelated edit and stale values.
- With Pillow and openpyxl installed, run `node verify-media.js` to open generated spreadsheets, inspect ZIP outputs and measure the encoded image.
- Run `node verify-inspector.js` to locate, repair and recheck a late flag after a thousand duplicates. Run `node verify-large.js` with openpyxl to cancel a live workbook export and compare every row of the retry.
- For file URL, clipboard fallback, Unicode and worksheet interoperability, install Pillow, openpyxl and `npx playwright install chromium firefox webkit`. Run `node verify-portability.js` or pass one browser name. These are Playwright builds, not physical device tests.
- Run `node verify-labels.js` with Poppler, CJK fonts, Pillow, pypdf and zxing-cpp. It captures the print path and saved sheet as PDFs, renders their pages, and independently decodes each QR in its expected physical cell.
- Run `node extension/verify.js` in a disposable profile. Its temporary manifest can access a loopback test page because programmatically opening a popup does not simulate a toolbar gesture. The release manifest contains no host permissions.
- On Windows with .NET 10, build using `windows/package.ps1`. Run the Korean OCR fixture only with the corresponding language pack. Manually verify your actual screenshot separately.

A change is ready when the affected real workflow works, including an input that ought to be rejected. Explain remaining limitations in the pull request.

## Rebuild the interactive film

Start with `npm run build`. The checked-in films are optional first-party media. The standalone Studio and its service worker do not load or cache them.

1. Run `node watch-build.js` to write the English and Korean Pages lessons and guest pages. Run `node watch-cover.js` with Chromium to update the sharing cards. Run `node verify-watch.js` to compare each decision against a fresh Studio download, including a rapid change of choice and a language switch. On browsers with H.264, it also seeks to the conflict and checks that the captions describe the right action.
2. Run `node demo-handoff.js` to edit the real guest form, compare the reply, export the result, reimport the XLSX and package both lessons. Run `node verify-watch.js --kit` to repeat the exercise with the extracted archive. Pass `firefox` or `webkit` as the last argument to use another installed engine.
3. To reshoot, run `node film-handoff.js` and repeat with `--ko`. Inspect the storyboards in `work/handoff-en` and `work/handoff-ko`. Add `--render` to encode a silent master with FFmpeg. Only add `--sound=path/to/local.wav` for a track you can redistribute. The released edit uses original AI-generated instrumental music. A fresh silent capture can be made without the soundtrack.
4. For new scored masters in `work/OMNI-Handoff-en.mp4` and `work/OMNI-Handoff-ko.mp4`, run `node pack-film.js`. This replaces the web copies and posters, and checks that the end card still decodes after downscaling to 384 pixels. Use `node pack-film.js --check` to read the existing media without replacing it. Rebuild the kit after changing media.

## Record the print demo

After the label check, run `node demo-print.js --proof` to inspect representative frames before a full render. Add `--ko` for the Korean cut. With ffmpeg installed, omit `--proof` to encode a silent 26-second product walkthrough at 1280 × 1280. The stage uses real screenshots and output sheets from the offline app. The two published videos add the same original instrumental generated for OMNI with Sound. Audio is not part of the application or required for the build.

## Record the rule-finding walkthrough

After a build, run `node demo-teach.js --proof` for the English storyboard or add `--ko` for Korean. Remove `--proof` to render the silent video with FFmpeg and Chromium. The script derives the opening choices from the app, downloads a working HTML tool and runs it offline on a second table before recording. Release edits include original music.

## Record the visual editor walkthrough

After a build, run `node demo-visual.js --proof` for the storyboard. Add `--ko` to exercise the Korean example and UI. Omit `--proof` to encode a 16-second silent MP4 with FFmpeg. The script follows the extra digit to its source, changes the rule, reviews the one affected row and checks the downloaded app on a second table with the browser offline.

## Replay two offline desks

Run `node demo-entry.js`, `node demo-arrivals.js --proof`, `node demo-arrivals.js --ko --proof` and `node pack-desks.js` after building. The last command bundles both locales and their real exported Excel files. The proof compares times in the separate workbooks with the one-click example. All guests and times are synthetic. Remove `--proof` with FFmpeg installed to encode a 24-second silent film using those same captures. The released editions add an instrumental track made with Sound for this demo.
