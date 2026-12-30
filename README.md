# OMNI

**Turn one example into an offline tool.** Paste a table, type the answer for one row and see how each part of the result connects to a cell. Check the other rows. Export a single HTML file that someone else can run with their own data.

[Open Studio](https://nanjjang.github.io/OMNI/) · [Try a live example](https://nanjjang.github.io/OMNI/#trace) · [Download offline](https://github.com/nanjjang/OMNI/releases/latest/download/omni.html) · [Guide](GUIDE.md) · [한국어](README.ko.md) · [MIT](LICENSE)

[![Five rows of names, codes and teams beside a single reusable rule and the five finished badges](docs/focus.png)](https://nanjjang.github.io/OMNI/)

**Try it in the browser.** Choose **Badge** in the preview. Change the first example to `Maya Chen (D-042)`. The second line should read `Alex Kim (R-018)`. Choose **Focus** to see the table, rule and result together. Your files stay in your browser during conversion. No account or API key is required.

## Trade edits by QR

A workshop moved. Show three sessions on another phone, change the room for **0058** and scan the reply back. The staff roster stays with you. You can also try both roles on one screen.

[![Scan to try a schedule change and review the two edited fields](docs/relay.png)](https://nanjjang.github.io/OMNI/#relay)

[Try the QR exchange](https://nanjjang.github.io/OMNI/#relay) · [Open a request](https://nanjjang.github.io/OMNI/#inbox) · [Print a practice sheet](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-QR-Workshop.pdf) · [Use your own data](GUIDE.md#send-a-request-by-qr)

A request QR contains the selected data. Share it only with your reviewer. You can also send a JSON file and a link to the empty reader.

## Two people edited the same cell

You sent an order for **5** units. Your spreadsheet now says **6**. A teammate replies with **8** and a new pickup desk. [Watch for 30 seconds, then choose what your Excel copy should say](https://nanjjang.github.io/OMNI/watch/).

[![Choose 6 units and desk B3 to move collection to the west entrance](docs/watch/cover.png)](https://nanjjang.github.io/OMNI/watch/)

[Try the full review](https://nanjjang.github.io/OMNI/#handoff) · [Download both sides](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Handoff-Kit.zip) · [Use your own spreadsheet](GUIDE.md#keep-one-edit-from-a-reply)

## Teach a rule in 30 seconds

[![Trace an extra digit to its source, correct one label and use the exported app offline](docs/visual.gif)](https://nanjjang.github.io/OMNI/#trace)

The SKU `A2-03064-INK` should print as **#03064 · LIMA**. Keeping every digit would add the 2 in A2. Six other labels would still look right.

1. [Open the editor](https://nanjjang.github.io/OMNI/#trace) and change **Split by separator** to **All digits**.
2. Select **Changes only**. Follow the highlighted 2 back to the original code.
3. Choose **Cancel** to keep the working rule. Select **Export mini app** to save it.

[Watch the demo](https://github.com/nanjjang/OMNI/releases/download/v0.17.0/OMNI-Visual-en.mp4) · [Static preview](docs/visual.png) · [Get the finished tool](https://github.com/nanjjang/OMNI/releases/download/v0.17.0/OMNI-Label-Desk.html) · [Try a fresh table](GUIDE.md#where-did-that-extra-digit-come-from)

## Ask for a correction without sharing the whole schedule

[Make a review page](https://nanjjang.github.io/OMNI/#reply) · [Try the recipient’s view](https://nanjjang.github.io/OMNI/reply/) · [Download the offline kit](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Reply-Kit.zip)

Pick three workshops, leave out the staff list and let a teammate edit just the times and rooms. They open one HTML file and send back a small JSON reply. Compare it with your current notes and the copy you sent. Keep your **09:48** change and accept their **Lab 2**. [Follow the handoff](GUIDE.md#send-an-offline-review-page).

[![Room and time edits for workshop 0058 in a standalone browser page](docs/reply.png)](https://nanjjang.github.io/OMNI/reply/)

## One room moved

Two workshop notes say **East studio**. Only the 09:45 session moved. [Open the notes as a table](https://nanjjang.github.io/OMNI/#paste), select the second room and type `Lab 2`. See line 6 change before you save. Export the corrected text, a workbook or a searchable guide for guests.

[28s video](https://github.com/nanjjang/OMNI/releases/download/v0.23.0/OMNI-Notes-en.mp4) · [Offline exercise](https://github.com/nanjjang/OMNI/releases/download/v0.23.0/OMNI-Notes-Kit.zip) · [Step by step](GUIDE.md#edit-a-single-line-through-a-table)

## What do you want to make?

| Start with | Try it in Studio |
| --- | --- |
| A city and a pickup location on different sheets | [Open order 0460](https://nanjjang.github.io/OMNI/#project) · [Search both sheets](GUIDE.md#find-an-order-across-two-sheets) |
| My work on a second device | [Reopen order 0460](https://nanjjang.github.io/OMNI/#project) · [Save and resume](GUIDE.md#reopen-a-project-on-another-device) |
| Two people changed the same schedule | [Choose which edits to keep](https://nanjjang.github.io/OMNI/#roundtrip) · [Two Excel files and offline editor](https://github.com/nanjjang/OMNI/releases/download/v0.24.0/OMNI-Review-Kit.zip) · [How it works](GUIDE.md#reconcile-a-returned-workbook-with-notes) |
| A workshop schedule with internal notes | [Pick your own timetable](https://nanjjang.github.io/OMNI/guide/) · [Build a public guide](https://nanjjang.github.io/OMNI/#guide) |
| Two desks have no Wi-Fi | [Combine four check-ins into three guests](https://nanjjang.github.io/OMNI/#twodesks) · [Scan a pass](https://nanjjang.github.io/OMNI/#arrivals) · [24s film](https://github.com/nanjjang/OMNI/releases/download/v0.21.0/OMNI-Arrivals-en.mp4) · [Offline kit](GUIDE.md#check-in-at-two-desks) |
| Visitors arrive one at a time | [Issue a mobile QR pass and save the list](https://nanjjang.github.io/OMNI/#checkin) · [Blank offline form](https://github.com/nanjjang/OMNI/releases/download/v0.21.0/Event-Check-In.html) |
| Two different rules fit your examples | [Find the row that tells them apart](https://nanjjang.github.io/OMNI/#teach) |
| A time looks wrong on an order | [Trace the value to its exact row on another sheet](https://nanjjang.github.io/OMNI/#origin) · [23s video](https://github.com/nanjjang/OMNI/releases/download/v0.19.0/OMNI-Origin-en.mp4) |
| Orders and a pickup directory in separate sheets | [Bring over the time and location](https://nanjjang.github.io/OMNI/#pickup) |
| Two people share the same desk | [Find the second key that assigns the right person](https://nanjjang.github.io/OMNI/#shifts) |
| An unfinished Excel workbook | [Fill eight cells and keep the formatting](https://nanjjang.github.io/OMNI/#dispatch) |
| Two versions of a spreadsheet | [Review individual changes](https://nanjjang.github.io/OMNI/#review) |
| A pile of order messages | [Mark the parts that change and get a table](https://nanjjang.github.io/OMNI/#messages) |
| A guest list | [Print badges with scannable QR codes](https://nanjjang.github.io/OMNI/#badges) |

[![Explore the interactive examples in the gallery](docs/gallery.png)](https://nanjjang.github.io/OMNI/#gallery)

## Keep the work on your device

Open CSV, TSV, XLSX, JSON, JSON Lines and simple Markdown tables. Check the result, convert a batch or export a reusable tool. You can also [save Studio offline](GUIDE.md#take-studio-offline).

**Pick up where you stopped.** Click **Local workspace** to save a private project or take a snapshot in this tab. A project contains the full source and linked table in plain text. [Preview a saved order](https://nanjjang.github.io/OMNI/#project) and step through the matched pickup desks before opening.

**Check what you share.** A shared recipe can include names, headers and literal text. A workbook copy can retain hidden sheets and file metadata. Use **Excel** for a fresh output-only file. [Data handling](SECURITY.md) · [Limits](GUIDE.md#boundaries)

## Run a rule from the terminal

Download [omni-cli.mjs](https://github.com/nanjjang/OMNI/releases/latest/download/omni-cli.mjs), [dispatch.csv](examples/dispatch.csv), [pickup.csv](examples/pickup.csv) and [pickup.json](examples/pickup.json) to the same folder. With Node 22 or later, run

```sh
node omni-cli.mjs --reference pickup.csv pickup.json json dispatch.csv
```

The first order keeps its leading zeros and picks up the correct time, even though the directory is in a different order.

```json
{ "Order": "0007", "Label": "#0042 / SEOUL", "When": "09:00 to 10:00", "Where": "North hall, first floor" }
```

[Portable npm package](https://github.com/nanjjang/OMNI/releases/latest/download/OMNI-CLI.tgz) · [Local HTTP API](GUIDE.md#from-example-to-api) · [Windows Lens, unsigned](https://github.com/nanjjang/OMNI/releases/latest/download/OMNI-Windows-x64.zip) · [All downloads](https://github.com/nanjjang/OMNI/releases/latest)

## Build and contribute

```sh
git clone https://github.com/nanjjang/OMNI.git
cd OMNI
npm ci
npm run build
```

Open `dist/index.html`. For a contribution, include a small synthetic example, its expected output and a case where the rule should stop or ask for help. [Development guide](CONTRIBUTING.md) · [Report an issue](https://github.com/nanjjang/OMNI/issues) · [Third-party notices](NOTICE)
