# OMNI guide

[Overview](README.md) · [한국어](GUIDE.ko.md) · [Open Studio](https://nanjjang.github.io/OMNI/)

## Keep one edit from a reply

[Film and interactive workbook](https://nanjjang.github.io/OMNI/watch/) · [Open the reply in Studio](https://nanjjang.github.io/OMNI/#handoff) · [Offline kit](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Handoff-Kit.zip) · [30s MP4](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Handoff-en.mp4)

Order `0460` used to have 5 units at desk A1. Your workbook now has 6. A colleague saw 5, asked for 8 and moved pickup to B3. Keep the 6 and accept the new desk.

1. [Open the example](https://nanjjang.github.io/OMNI/#handoff). **Units** shows all three values. Expand the source row to confirm the city, 부산.
2. Choose **Select simple edits**. Only **Desk** is checked. **Preview copy** shows cell F11, the new 10:30 pickup time and the west entrance. The reference sheet itself stays unchanged.
3. Choose **Keep workbook formatting**. Confirm that the copy includes both worksheets and save. Reopen the copy, choose **Dispatch** and search for `#10`. D11 should still be 6 and F11 should now be B3.
4. To work with the updated table, choose **Open in Studio**. This refreshes the linked output and clears pinned examples. Use **Local workspace** to switch back to the previous version in this tab.

[![One selected field and its effect on the collection time and place](docs/handoff.png)](https://nanjjang.github.io/OMNI/#handoff-desk)

[Compare the three quantities](docs/handoff-choices.png) · [Review on a phone](docs/handoff-phone.png) · [Reopen the saved workbook](docs/handoff-saved.png)

### Try both sides offline

Extract the entire kit. Open `en/Watch.html` for the interactive version. To make your own reply, open `en/Pickup-Review.html`, move to the second order, enter 8 and B3, then download the reply. In `OMNI.html`, open `OMNI-Dispatch.xlsx` and choose **Dispatch**. Use **Request edits → Replies** with the reply and the original page. Choose **Order** as the ID. **Compare** opens the same decision. The full Studio example also connects the pickup sheet. The kit includes the finished workbook, the approved change file and the linked CSV.

### Review your own table

Open a table, choose **Request edits** and pick one or two columns whose combined values uniquely identify each row. On **Review page**, include only the rows and fields you want the recipient to see. Mark editable fields. Keep your own unchanged copy of the page. The **Excel** tab makes a separate one-sheet text workbook for the same exchange.

After the recipient replies, open the **current** table. Choose **Request edits → Replies**. Pair a JSON reply with the original HTML page, or a returned workbook with the original review workbook. Select the same ID columns in the same order and compare. Resolve clears and conflicts individually. Check every selection before saving.

| Download | Contents |
| --- | --- |
| Keep workbook formatting | The complete source workbook, including other sheets, metadata and possibly earlier cell text. OMNI reopens the copy to check all values in the edited sheet. |
| New workbook | All rows and columns of the reviewed source sheet as text, including fields left out of the request. Excludes linked fields and other sheets. |
| Changes only | All source column names, affected IDs and approved old and new values in `.omni.changes.json`. |

If a cell is protected, has an unsupported format or cannot keep an exact number, the first option may be unavailable. You can still save the reviewed table or just the changes. Only share a review page with the intended rows and fields. [Data handling](SECURITY.md)

## Find an order across two sheets

[Open the orders](https://nanjjang.github.io/OMNI/#project) · [Offline exercise](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Project-Kit.zip) · [Focus mode](docs/focus.png)

The order sheet has the city **부산**. A separate pickup sheet has the location **North hall**. Find the order that matches both.

1. Choose **Open project**. On a laptop, select **Focus** to keep the current result in a strip above the table. Change the preview column to **Collection point** and step back one row.
2. Select Search or press **Ctrl K** or **⌘ K**. Enter `@north` to see the five orders whose linked location matches.
3. Narrow the query to `@north 부산` and press **Enter**. Words can occur in different fields of the same row. Studio scrolls sideways to the first matching term. Row 10 is order **0460**. Its collection point is **North hall, first floor**.
4. Enter `#10` to jump straight to the tenth data row. Use `@0460` to look up the order number. The arrow keys move through matches. Escape closes Search.

[![Five matching orders with their order numbers and product codes](docs/search.png)](https://nanjjang.github.io/OMNI/#project)

**On a phone** · [Transform view](docs/phone-editor.png) · [Output view](docs/phone-result.png)

Switch between **Source** and **Transform** using the bottom bar. Use the arrows on the preview to move between rows. Tap its value to open the visual editor for that field and row. Select **Output** to see the current order highlighted.

Search without `@` to find commands and examples in English or Korean. Try **Focus** or **집중**. **Rows** searches the source table and linked fields. The magnifying glass in **Output** searches generated results. In a table with no rule, switching the preview leaves all the original columns in the export.

## Send a request by QR

[Try both sides on one screen](https://nanjjang.github.io/OMNI/#relay) · [Open the reader](https://nanjjang.github.io/OMNI/#inbox) · [Print the exercise](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-QR-Workshop.pdf)

Two workshops are in East studio. Move **0058** to **Lab 2**. Leave **0042** where it is.

1. Open the exercise and choose **Show request QR → Try it on this screen**. This practice view passes real QR images to the reader. It uses sample notes, even when you have another table open.
2. Go to the second record and check **0058**. Change **Room**. Choose **Review reply → Reply QR → Show reply QR → Read as the sender**.
3. Compare the original and proposed room. Tick the change and apply. Check that the team, the rehearsal and the first room are still in the notes. Use Undo to bring back the old room.

### Use two devices

In your source table choose **Request edits**. In notes choose **Share & review edits → Review page**. Select IDs, records and permissions as described [below](#send-only-what-the-reviewer-needs). Choose **Preview page → QR**.

1. Have the reviewer scan the small link with a phone camera. It opens an empty reader on GitHub Pages. To stay offline, open **Gallery → Inbox** in a saved copy of OMNI instead.
2. On the reviewing device choose **Scan request**. On the sending device choose **Show request QR**. The large code contains the data. Center it in the scanner. Alternatively, save the QR image and open, paste or drop it in the scanner. A camera is optional. It starts only on request and stops when the scan finishes, the scanner closes or the tab is hidden.
3. If the request spans codes, show them one at a time or play the sequence. The reader accepts them in any order and shows missing numbers. Reopening the code viewer creates a new set. Reset the reader before changing sets.
4. The reviewer edits a field, checks **Review reply** and chooses **Reply QR → Show reply QR**. On the original device select **Scan their reply**. The original request stays attached for comparison. Keep a copy before closing the workspace if you need it later.
5. Choose **Compare**, review the differences and select what to keep. For a later comparison, open **Replies → Scan reply** and add the original request file. A match checks IDs, editable fields and old values. It does not prove who made the edits.

### Print for a workshop

After showing a request, choose **Print handout**. Pick A4 or US Letter. The paper follows the request language. The title and link to the empty reader can be hidden separately. Use **Print or save PDF** at 100% with browser headers and footers off. **Save printable HTML** creates a standalone document that you can open in a browser and print later.

Each page holds up to four numbered data codes. Keep matching set IDs together. To work from a PDF, scan the printed codes or open clear PNG, JPEG or WebP screenshots of entire pages in the reader. If a photo misses a number, move closer and capture just that code. Convert a PDF page to an image before opening it in the reader.

**Anyone who sees the codes can read the data.** Hiding a printed title leaves it in the request. Check the selected fields and rows before showing or printing. The codes are compressed, unencrypted and limited to 48 KiB of UTF-8 JSON and 24 codes. The number of records that fit depends on the content. Save JSON if the transfer is too large.

### Send a data file

For a channel that blocks HTML attachments, set **Send as → JSON** in the preview. Save `Request.omni.review.json` and use **Copy instructions** to send the reader link in the selected language. The text you copy does not include your records. The recipient can open the file in [Inbox](https://nanjjang.github.io/OMNI/#inbox), make changes and download `OMNI-Reply.json`. Inbox can also read an OMNI review HTML file as data and rebuild the form locally.

The [offline kit](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Reply-Kit.zip) contains both languages, the two QR images, both JSON files and a ready-to-use HTML review page. Use the same language folder for both sides. Compare the sample reply with `2-Current.txt` to see what happens when you both change the time.

## Send an offline review page

[Make the page](https://nanjjang.github.io/OMNI/#reply) · [Open as the reviewer](https://nanjjang.github.io/OMNI/reply/) · [Try both sides offline](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Reply-Kit.zip) · [Phone view](docs/reply-phone.png)

A workshop organizer wants a teammate to confirm three rooms and times. The organizer also has a private rehearsal and a staffing column. Only the three public workshops should leave the organizer’s computer.

[![Two proposed updates for the weather workshop, with the original room and start time visible](docs/reply.png)](https://nanjjang.github.io/OMNI/reply/)

### Send only what the reviewer needs

1. [Open the four sample notes](https://nanjjang.github.io/OMNI/#reply). For your own notes, use **Paste data** with labelled cards or repeated messages, then **Share & review edits → Review page**.
2. Choose a stable ID that is unique across all your notes. Combine two fields if needed. Every recipient will see the IDs. In the example the ID is **Code**, including its leading zeros.
3. Set **Time** and **Room** to **Editable**, **Session** to **Read only**, and **Team** to **Leave out**. Set the title, message and initial interface language. The recipient can switch languages. Your text stays as written.
4. Expand **Choose**. Keep the three workshops and leave out rehearsal `0220`. Search can use a private field such as Team. Searching alone keeps the current selection. **Only matches** replaces it with the matches across all pages.
5. Click **Preview page**. Check the record count and field names, try an edit and switch to the phone layout. **Save HTML** exports the original values. Send only `OMNI-Review.html` and keep an unchanged copy.

[See how the page is configured](docs/reply-maker.png)

### Review without an account

Open the HTML file in a browser you trust. Select **0058**, change the time to `09:55` and the room to `Lab 2`. Choose **Review reply → Download reply**. Send `OMNI-Reply.json` back through your usual channel. To continue later, open the same page and choose **Open reply**. Closing the tab loses unsaved work.

### Resolve a difference

Unzip the [exercise](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Reply-Kit.zip). Open `OMNI.html`. In **Paste data**, paste the contents of `en/2-Current.txt`. Choose **Share & review edits → Replies**. Select your reply or `en/OMNI-Reply.json` and the original `en/OMNI-Review.html`. Use **Code** and click **Compare**.

[![Only the room is selected. The start time changed to 09:48 locally and 09:55 in the reply.](docs/reply-compare.png)](https://nanjjang.github.io/OMNI/#reply)

| Field | Sent | In your notes | Returned | With simple edits selected |
| --- | --- | --- | --- | --- |
| 0058 · Room | East studio | East studio | Lab 2 | Lab 2 |
| 0058 · Time | 09:45 | 09:48 | 09:55 | 09:48 |
| 0042 · Time | 09:00 | 08:50 | Unchanged | 08:50 |

Choose **Select simple edits** then **Apply 1 edit**. Compare with `en/3-Room-only.txt`. Undo restores the preceding text. Repeat and select the time too for `en/4-Both-changes.txt`. Use **TXT** to save before closing.

**Trust and limits.** A reply contains the IDs of changed records, field names and old and new values in plain text. Studio can check those claims against the actual page you sent, including which rows and fields were editable. Without it, check every change individually. A matching file cannot prove who replied. Only open HTML from trusted sources. The page allows up to 24 MB, replies up to 16 MB. Note fields must fit on one line. See [data handling](SECURITY.md).

## Reopen a project on another device

[Open the example](https://nanjjang.github.io/OMNI/#project) · [Download the offline exercise](https://github.com/nanjjang/OMNI/releases/download/v0.29.0/OMNI-Project-Kit.zip) · [See the phone layout](docs/project-phone.png)

You stopped at order **0460**. Studio can reopen the source, the three pickup desks, the rules and your place in the table from one file. Try it with the sample orders.

[![The saved project opens on record 10, with its label, pickup time and collection point](docs/project.png)](https://nanjjang.github.io/OMNI/#project)

1. In the preview, choose **Reference**. Order 0460 uses desk A1 on the first floor. Go one record forward. Order 0498 uses B3 at the west entrance.
2. Go back to the saved position or type a row number. Check **Source**, **Rules** and **Result** before you open the file. Opening starts at the selected record. Cancel keeps your previous work.
3. Choose **Download**. Compare the CSV with `Expected.csv` in the kit. The label for 0460 reads `#0004 / 부산`.
4. To carry the original formatting into the output, open **Morning pickup** above the main heading and select **Reconnect**. Choose [OMNI-Dispatch.xlsx](examples/OMNI-Dispatch.xlsx). Studio checks column names, row order and values on the source and any linked sheet in that workbook. Save a copy with a new **Morning** sheet. Compare with `With results.xlsx` in the kit.

### Save your own work

Choose **Local workspace** or the project name. Outside an input field, Ctrl+S or ⌘S also opens this panel. Expand the sections to check the data, give the project a name and choose **Save project**. Resolve rule warnings and failed rows first. Studio checks every record. Open the downloaded `.omni.json` with **Open file**, drop it on Studio or use **Open project**.

| What to keep | What to use |
| --- | --- |
| Source text, the full linked table, rules, selected row and output settings | **Save project**. Keep the file private. It contains plain text. The limit is 50 MB. |
| One version while experimenting | **Take snapshot**. **Switch back** exchanges it with the current state. A new import can replace this slot. **Forget**, clearing the input or closing the tab clears the slot. |
| A rule for someone else's rows | **Save recipe** or **Export mini app**. Review literal text in the rule before sharing. |
| Hidden sheets, original formatting or formulas | Keep the original workbook separately. A project omits workbook bytes and undo history. Reconnecting checks table values and cannot verify who made the file. |

To reproduce the CSV with Node 22+, extract the kit and run this in its folder. Use a new output filename each time.

```sh
node omni-cli.mjs replay Pickup.omni.json csv Mine.csv
```

Omit both final arguments to print the saved output format. Use `xlsx` for a fresh workbook containing only results. See [the complete example project](examples/Pickup.omni.json) and [the data handling notes](SECURITY.md).

## Reconcile a returned workbook with notes

[Open the three-way comparison](https://nanjjang.github.io/OMNI/#roundtrip) · [Download both workbooks and the offline editor](https://github.com/nanjjang/OMNI/releases/download/v0.24.0/OMNI-Review-Kit.zip)

You sent your workshop schedule to a teammate on Monday. On Tuesday you both changed the room for session `0136`. Wednesday's workbook comes back with different row and column orders. There are three versions of that room.

| Session | Sent | Your notes now | Returned | With simple edits selected |
| --- | --- | --- | --- | --- |
| 0042 | 08:50 | 09:00 | 08:50 | 09:00 |
| 0058 | East studio at 09:45 | East studio at 09:45 | Lab 2 at 09:55 | Lab 2 at 09:55 |
| 0136 | Rain garden | Listening room | Roof terrace | Listening room |

[![The room, time and conflict in a three-way comparison](docs/roundtrip.png)](https://nanjjang.github.io/OMNI/#roundtrip)

1. Click **Kept 1 local edit** to see why the first workshop still starts at 09:00. Click it again to go back.
2. **Select simple edits** picks the two edits to `0058`. Choose **Conflicts** to inspect `0136` and expand **View line 12**. Leave it unchecked to keep Listening room, or check it to accept Roof terrace. [Phone view](docs/roundtrip-phone.png)
3. **Apply** uses the selected edits across all pages. Save **TXT** before closing. **Undo** restores the entire preceding text in one step. In the kit, the results are `Keep-local-room.txt` and `Use-returned-room.txt`.

### Try a handoff with your team

- Open **Paste data**. Paste labelled cards or repeated messages. Choose **Share & review edits → Excel**. Pick one unique and stable ID, or combine two fields. Check the columns to send. The new workbook includes the ID columns and the columns you chose, for **every** record. Review these values for sensitive details before sharing.
- Keep a copy of what you send. Ask your teammate to edit cells as text and leave headers and ID values intact. A returned file can reorder or omit records and fields. Missing rows are left alone. Clearing a cell is a separate choice.
- To bring changes back, paste the current notes, choose **Share & review edits → Replies** and use the same ID fields. Add the returned file. Add the exact original workbook if your notes have changed. Without it, OMNI can only compare the current notes to the reply. It cannot tell who changed which field.
- Choose **Compare**. Review matches before applying. Search works across IDs, field names, values and original line numbers. **Select simple edits** covers matching records across all pages. Conflicts, clears and multi-line values stay out of the bulk selection. A multi-line edit must be fixed in the file.
- Use one text-only worksheet, with no merged cells, hidden rows or columns, errors or formulas. Each file must fit the reader limits of 16 MB, 32 MB of selected workbook data after expansion and 500,000 cells. A missing, repeated or unknown ID blocks the comparison. Changing an ID to another valid ID can pair a reply with the wrong note. Use IDs that never change and verify the proposed lines.
- OMNI checks the whole proposed text again before applying. If a value changes the structure of a message or an unselected field, the text stays intact. Comparisons and undo states live in the tab. No sync service or account is involved.

## Edit a single line through a table

[Try it](https://nanjjang.github.io/OMNI/#paste) · [Watch 28 seconds](https://github.com/nanjjang/OMNI/releases/download/v0.23.0/OMNI-Notes-en.mp4) · [Download the offline kit](https://github.com/nanjjang/OMNI/releases/download/v0.23.0/OMNI-Notes-Kit.zip)

Two workshops say **East studio**. Only the 09:45 session has moved. The second note lists the room first.

1. Open the example. Point to **East studio** on the 09:45 row or use Tab. The source strip shows line 6. **Find in text** selects that exact occurrence in the original notes.
2. Choose that cell and type `Lab 2`. Check the proposed line and choose **Update notes**. The 09:00 workshop stays in East studio. **Undo** restores the last cell edit. Editing the source directly or changing formats clears the undo step.
3. Choose **TXT** to save the edited notes or **Excel** to get a new workbook with text cells. **Guide** lets you make a searchable programme. Include Time, Session and Room. Keep Code unchecked. Review the actual fields before saving the HTML.
4. Use **Use in Studio** when you want to work on the table. Save any edits to the original notes first. The Studio table is a separate copy.

[![Only the 09:45 room changed. Line 6 is selected and the first room is intact.](docs/paste.png)](https://nanjjang.github.io/OMNI/#paste)

To try your own data, choose **Paste data** or paste outside the editing fields. Studio handles the paste you initiate. Each card uses one `Label: value` or `Label = value` per line, with a blank line between cards. Use the same labels once per card, in any order. Leave the value empty if a field has no value. For repeated messages, try `Order=007 | Item=Pen | Qty=5` with one order per line. The editor checks that an edit changes only the chosen cell. Line endings in the text box and TXT are LF. The preview and undo are temporary. Save the file before closing.

For copied cells, confirm **First row → Headers** or **Data**. If needed choose the separator under **Read as**. The preview accepts up to 2,000,000 characters, 100,000 rows, 500 fields and 1,000,000 data cells. For large spreadsheets use **Open file**. Excel exports and saved guides never overwrite the table behind the paste dialog.

## Give visitors a searchable programme

[Browse the programme](https://nanjjang.github.io/OMNI/guide/) · [Edit the original table](https://nanjjang.github.io/OMNI/#guide) · [Download the finished HTML](https://github.com/nanjjang/OMNI/releases/download/v0.22.0/OMNI-Guide.html)

The organiser has thirteen entries. Twelve are workshops. The other one tells staff when to set up. Every row has an internal note. Visitors should see the workshops and be able to take home a personal timetable.

1. Open the editor example and choose **Edit**. **Source** has seven fields. **Include rows by** uses *Publish* with the exact value *Yes*. Five checkboxes are on. Both *Publish* and *Internal note* stay out of the guide.
2. Choose **Preview**. Find *Maya*, bookmark both workshops and clear the search. Choose **Review & save**. You can save those two bookmarks or all twelve matching workshops. Check the title, introduction, record counts and field names before **Save HTML**.
3. Open the saved file in a browser with JavaScript enabled. You can search across fields, choose a category, sort, reverse the order or switch to cards. The person who receives the file can choose **My picks** and **Save a copy** to make a smaller guide.

[![Editing the public fields of the workshop programme](docs/guide-editor.png)](https://nanjjang.github.io/OMNI/#guide)

### Make one from your table

Import or paste your table into Studio. Choose **Guide** in the output panel. Start from **Output** to use transformed values or **Source** to choose from the original table, including any linked columns. The editor starts with one selected field. Set a main field, an optional leading value such as time and a category such as track. Pick a cover colour, add a title and a short introduction.

**Check the result count.** Search and category filters apply to every page. If you change fields while viewing a subset, the editor keeps those rows. **Remove limit** releases that selection. Check the row filter again when switching tables. A saved guide contains all of its chosen values in readable form. It has no password or access control. Read the public fields themselves for private details, including values brought in by a rule.

A new copy is built from the included records. It omits the old table, bookmarks and search terms. Bookmarks last until you leave or reload the tab. Save a copy before closing. Mobile file viewers may disable scripts. Use a browser or the [hosted example](https://nanjjang.github.io/OMNI/guide/).

The editor accepts 1–25,000 records, 1–24 included fields and up to six million characters in the projected table. A cell may contain up to 32,767 characters. An exact row filter supports 500 distinct choices and the reader supports up to 200 categories. The sort treats text with numbers naturally. It does not parse arbitrary dates or currencies.

## Check in at two desks

[Try the merge](https://nanjjang.github.io/OMNI/#twodesks) · [Scan a sample pass](https://nanjjang.github.io/OMNI/#arrivals) · [24-second walkthrough](https://github.com/nanjjang/OMNI/releases/download/v0.21.0/OMNI-Arrivals-en.mp4) · [Offline example kit](https://github.com/nanjjang/OMNI/releases/download/v0.21.0/OMNI-Arrival-Kit.zip)

Two volunteers have the same guest list and no Wi-Fi. Each checks in two people. Maya visited both desks. Choose **Merge** in the [example](https://nanjjang.github.io/OMNI/#twodesks) to see three guests, with Maya’s earlier time.

[![A pass for Maya matches the third guest and offers Undo](docs/arrivals.png)](https://nanjjang.github.io/OMNI/#arrivals)

### Replay the actual files

1. Extract the kit, open the **en** folder and launch `Attendance.html` in a browser. Under **Entries**, choose **Open attendance**, select `Desk-B.xlsx` and confirm **Open list**.
2. Choose **Open image** and select `A-003.png`. Maya has already arrived. The count stays at two.
3. Choose **Merge** and select `Desk-A.xlsx`. Check both times for A-003 and the proposed result. **Cancel** leaves the current times untouched. **Merge** applies the preview.
4. Choose **Save Excel** and compare the result with `Both.xlsx`. A-001, A-003 and A-007 have times. The screen shows local time. The workbook stores UTC, so Maya’s **09:15** in Seoul is **00:15 UTC**. [See the mobile review](docs/two-desks.png).

### Use your own guest list

- **Before the event**, prepare one list in the [entry form](https://nanjjang.github.io/OMNI/#checkin) or a QR layout in Print studio. Choose **Attendance** for the selected range. Each guest needs a name and a unique single-line QR value. Save the unmarked attendance file and give the same file to each desk. Check that their clocks agree.
- **At the door**, use **Open attendance** in the empty form. Start the camera and center one pass, open an image, type its exact QR value or search by name. The camera is optional. Browser permission and a secure context are required for live scanning. A repeat keeps the original time. A code outside the list changes nothing. Fix mistakes with **Undo**. Use **Waiting** to see who is missing.
- **At handoff**, save a separate Excel file at each desk and transfer the files yourself. **Open list** replaces the working attendance after confirmation. **Merge** combines it with a second copy of the same list. It matches the QR value, name, details and printed code regardless of row order. A mismatch blocks the entire merge. A later check-in cannot replace an earlier one. An undo on one desk cannot erase a time still present on another. Check the preview before accepting.
- **For a new session**, save first, then use **Reset** to clear times while keeping names and badges. You can immediately undo the reset. To avoid carrying a previous session into a new one, use a fresh copy and keep each session’s files together. Identical lists have no event identifier.

Attendance lives in memory in this tab. Closing the panel keeps it available. Save before closing the tab. Check that your download completed. The attendance workbook contains personal data. It has one sheet and the five headers `QR`, `Name`, `Details`, `Code`, `Arrived (UTC)`. Keep these headers, exact text and timestamps intact. **Save inputs** stores the form entries separately. The shareable form and its QR tool card omit the guest list and check-in times.

Use 1–10,000 guests, QR values up to 256 characters and printed fields up to 512 characters each. A copied pass can be replayed. Match a person’s identity separately if needed. Files do not synchronize in real time.

## Hand out a form and keep the list

[Open event check-in](https://nanjjang.github.io/OMNI/#checkin) · [Self-contained HTML](https://github.com/nanjjang/OMNI/releases/download/v0.21.0/Event-Check-In.html) · [QR tool card](https://github.com/nanjjang/OMNI/releases/download/v0.21.0/Event-Check-In.omni.png)

Type **Maya Chen**, choose **Design** and press **Add to list**. The first entry gets **A-001**. Click **Show pass** to open the large QR code and save a PNG. Keep typing to add the next person. The number on the new form advances while the previous badge remains visible until you start a new entry.

[![Register a visitor and see their badge before adding it to the list](docs/checkin.png)](https://nanjjang.github.io/OMNI/#checkin)

### Choose what to send

| Recipient | Send | Contents |
| --- | --- | --- |
| Another desk | **Share form** and then HTML, a link or a QR card | A blank tool with the name, rules, field settings and optional layout. The link loads Studio on first use. |
| One guest | Click the guest’s number and select **Save PNG** | A [mobile pass](docs/pass-phone.png) with printed text and the QR value. Here the code contains only the number. Anyone can copy it. |
| The print shop | **Labels → Save HTML** | The selected labels with their values and QR codes. Print at actual size. |
| The next shift | **Save inputs** | An Excel file containing the entered values and numbers. On a fresh copy of the same tool choose **Open inputs** to resume. |
| A reporting tool | **CSV** or the format selected in table view | The transformed results for the entire list. A search only filters the screen. |

If two desks are registering new people independently, give them distinct prefixes such as **A-001** and **B-001**. To track arrivals for an existing list, give both desks the same attendance workbook. Each list lives in one browser tab. There is no server collection, cross-device sync or automatic recovery. Editing keeps the code. Removing a row does not free its number in this tab. A reopened workbook can only tell you the highest number still present. A QR code is readable text and cannot prove a person’s identity.

### Build a form from an existing rule

1. Start with [the label editor](https://nanjjang.github.io/OMNI/#trace) and choose **Cancel** to keep the working rule. Select **Export mini app → Entry form → Set up fields**.
2. The form asks for the source columns the rule uses. Change their order, leave a short text box, use a multiline note or enter one choice per line. Use **Auto number** for a prefix ending in 1–12 digits. At least one field needs manual input.
3. Enter test values in **Try the form**. A rule that splits a product code needs all its parts. The preview uses the same rule as the exported app. Click **Use these fields**. These settings apply to the copy you share. Test entries are discarded.
4. Review literal text, choice lists, numbers, headers and label settings before sharing. The recipient can read them. Attach a print layout to see a live badge. A layout with **QR content** also enables **Mobile pass** in Print studio.
5. Open the downloaded HTML without a network connection. The inputs start empty. **Table view** opens the same data in the editor. Return with **Entry form**. Extra columns, duplicate serials, fields that cannot be represented and attached workbooks stay in table view so that a form edit cannot erase them.

Use one unlinked table with 1–24 referenced fields. Each list accepts up to 10,000 entries, 8,192 characters per field and four million characters of quoted CSV. Lists support up to 40 distinct choices per field. **Open inputs** reads a single visible worksheet with the expected headers and compatible values. Save the original workbook separately. Existing file and Excel size limits apply. Recipes and Node exports transform tables. HTML, browser links and tool cards can carry the form itself.

## Where did that extra digit come from?

The code `A2-03064-INK` should print as **#03064 · LIMA**. Extracting every digit also picks up the 2 in A2. Six other labels look right with either rule.

1. [Open the working rule](https://nanjjang.github.io/OMNI/#trace). Row 4 shows the second part of the code. Change **Split by separator** to **All digits** to reproduce the mistake.
2. Choose **Changes only**. The preview highlights the extra 2 and shows the single affected row. Choose **Apply edits** to try it on the whole table.
3. Click **203064** in the live preview. Choose **Split by separator**, part **2**, separator **-**. Check the highlighted source, apply the fix and select **Export mini app**.

[Download the finished tool](https://github.com/nanjjang/OMNI/releases/download/v0.17.0/OMNI-Label-Desk.html) and paste this into it. The fields have changed places. The first label should read **#00007 · OSLO**.

```csv
City,SKU
Oslo,A9-00007-RED-L
Paris,P5-0273-OS-11
Lisbon,K1-9903-GRY
```

Drag a part to reorder it, use the arrow controls on a phone or press **Alt + ← / →** on a focused part. Changes stay in the editor until you apply them. **Undo** restores the previous rule. Input rows stay on your device. Check fixed text and column names before sharing a tool.

## Trace a result to its source

[Open order 0460](https://nanjjang.github.io/OMNI/#origin). Why is pickup at **09:00**? The tenth order in Dispatch says **A1**. The first record in Pickup gives **A1** its time. **Review link** highlights the route and the exact row in the second table. The numbers count data rows, starting below the header.

[![The tenth order uses the first entry in the directory](docs/origin.png)](https://nanjjang.github.io/OMNI/#origin)

[Watch the 23-second walkthrough](https://github.com/nanjjang/OMNI/releases/download/v0.19.0/OMNI-Origin-en.mp4). Choose **Review link → Change reference** and paste the new schedule below. Select **Use pasted table → Link tables**. A1 moves to row 3. Only the five orders for A1, including 0460, change to 17:30.

```csv
Desk,Pickup time,Collection point
B3,10:30 to 11:30,"West entrance, third floor"
C2,14:00 to 15:00,"South hall, second floor"
A1,17:30 to 18:30,"North hall, first floor"
```

1. Close the detail view. In **Output**, choose **Rows**, then the search icon. Type **부산** and press Enter. Select the highlighted **#0004 / 부산**.
2. Choose **0004** to see which characters came from the original SKU. Choose **부산** to see the city instead. **Source row** returns to the selected field. **Edit visually** opens that exact part of the rule in Studio.
3. Switch to **CSV** to check quoting. The search checks values before formatting. **Copy value** adds an apostrophe before a possible spreadsheet formula. Copying a complete result follows the selected format.

[See the result table](docs/result.png) · [Phone layout](docs/result-mobile.png) · [Try the offline pickup tool](https://github.com/nanjjang/OMNI/releases/download/v0.19.0/Pickup-Labels.html)

Use arrow keys in the table, Page Up or Page Down to move between groups of 15 rows, and Enter to trace the selected cell. Use Enter or Shift+Enter in the search box to cycle through matches. The search checks all output cells, including fields beyond the first 16. It ignores case and recognizes equivalent Unicode spellings. A later conversion error stops the search. Fields dropped by your rule are outside the search.

## Link two sheets by a shared value

[![Twelve orders take their time and collection point from three reference rows](docs/pickup.png)](https://nanjjang.github.io/OMNI/#pickup)

[Open the example](https://nanjjang.github.io/OMNI/#pickup) · [Two-sheet workbook](examples/OMNI-Dispatch.xlsx) · [Completed workbook](https://github.com/nanjjang/OMNI/releases/download/v0.18.0/OMNI-Pickup.xlsx) · [Offline tool](https://github.com/nanjjang/OMNI/releases/download/v0.18.0/Pickup-Labels.html)

The source has twelve orders. Several use the same pickup desk. The second sheet has just three desks. Open the example and follow orders **0007** and **0019** to **A1**. Both get the 09:00 window. Use the page arrows to check every match. Choose **Link tables**. Under **Save a workbook copy**, select **Add a sheet** to keep both originals and add a third sheet with the results.

To use your own data, import the main table, then choose **Link**. Select another visible worksheet in this workbook, paste a reference table or open another file. Choose the matching columns on each side. The headers can be different. Select the fields to bring over and edit their new names if needed. A source column is never overwritten. A plain table keeps every column. When you're transforming data, you can choose whether to add the new fields to the output as well.

### Two people share one desk

[![One desk, two different schedules. Adding Day separates all six orders.](docs/shifts.png)](https://nanjjang.github.io/OMNI/#shifts)

[Try the schedule](https://nanjjang.github.io/OMNI/#shifts). A1 points to both Rina and Min. **Add Day** resolves the ambiguity. Order 0104 now goes to Min on Monday at 09:00. Order 0105 goes to Rina on Tuesday at 11:30.

- One or two key columns match exact text. Spaces, letter case, Unicode characters and leading zeros matter. Repeated source keys are allowed and stay in order.
- A missing or repeated reference key blocks the link. A suggestion considers up to twelve shared headers that differ in the first conflicting pair. It checks each candidate against the entire directory and shows up to three valid choices with their match counts. Choose a key explicitly if the two tables use different names.
- **Unmatched only** shows missing source keys. **Unmatched keys** saves the source row numbers and the selected key fields as a CSV. Choose **Leave added fields blank** to keep unmatched rows with empty additions. If nothing matches, choose different keys. Source and reference row numbers start at 1 after the header.
- Edit a source record to recalculate its link. Use **Review link → Change reference** to replace the second table. **Unlink** forgets the in-memory reference and clears rule history. Custom formulas that depended on those fields may need new column names.
- Linked tables have the two-million-cell limit, including added columns. Up to 100 added fields can contribute at most 32 million characters. A direct link is one source plus one reference. Switch extracted lines to a table first.
- Linked recipes store the key pairs, field names, aliases and missing-match policy alongside output rules. Both tables are supplied again by the recipient. A standalone app can run offline. A browser with a previously saved Studio may need an update before it understands version 2 recipes.

### Use one directory across a batch

Attach the reference, open **Batch**, select source files and check **Apply current rules**. The same in-memory directory serves the whole group. A missing required match stops the archive. The report contains processing notes and file names.

For a terminal run, save [omni-cli.mjs](https://github.com/nanjjang/OMNI/releases/latest/download/omni-cli.mjs) beside [dispatch.csv](examples/dispatch.csv), [pickup.csv](examples/pickup.csv) and [pickup.json](examples/pickup.json). Use Node 22 or later.

```sh
node omni-cli.mjs --reference pickup.csv pickup.json json dispatch.csv
node omni-cli.mjs --reference pickup.csv pickup.json xlsx dispatch.csv tickets.xlsx
```

Use `--reference` before the output format with a single-purpose Node export. If present, `--encoding` applies to both text tables. For the local HTTP endpoint, send a JSON object with two table strings in a single request. Each request uses its own directory.

```json
{
  "source": "Order,City,SKU,Desk\n0007,Seoul,KR-0042-NAVY,A1",
  "reference": "Desk,Pickup time,Collection point\nA1,09:00,North hall"
}
```

## What if two examples fit four rules?

[![OMNI highlights which digits produced each candidate label](docs/teach.png)](https://nanjjang.github.io/OMNI/#teach)

[Try it in Studio](https://nanjjang.github.io/OMNI/#teach) · [Watch the 24-second demo](https://github.com/nanjjang/OMNI/releases/download/v0.15.0/OMNI-Teach-en.mp4) · [Partly filled CSV](examples/labels.csv) · [See the fill preview](docs/fill.png)

You want **#0042 · SEOUL** and **#10527 · TOKYO**. Both examples fit “all digits”, “first number”, and counting parts from either end of the SKU. The difference matters on two other rows.

| Source | Choices | Choose |
| --- | --- | --- |
| A2-03064-INK | 203064, 03064, 2 | **03064** |
| UK-816-ICE-XL | 816, ICE | **816** |

Hover over an answer or move focus to see the source text. Choose both answers, review the other labels, then click **Apply rule**. You now have `#{{SKU|part:2:-}} · {{City|upper}}`. Try a new file with **Export mini app**.

With your own table, click **Find rule**. Type answers for two different rows or paste a single column of answers. If several interpretations agree everywhere, choose the one you want to reuse. The search is deterministic and bounded. It considers up to eight short examples, 100 columns and 24 candidate rules. All displayed rules are evaluated across the entire current table. A rule that fits these rows may fail on another file. Review literals and column names before sharing.

### Complete a partly filled column

Import [labels.csv](examples/labels.csv) into a clean Studio and click **Find rule**. OMNI detects a column with blanks and two distinct answers. It keeps that column out of the inputs and requires each candidate to reproduce **every** existing value. Only empty strings count as blanks. Preview the three new labels, then save a copy. A reused recipe recalculates the whole target column on new files.

You can also learn with Node 22+ using the [standalone command](https://github.com/nanjjang/OMNI/releases/latest/download/omni-cli.mjs).

```sh
node omni-cli.mjs teach Label labels.csv label-rule.json
node omni-cli.mjs label-rule.json xlsx labels.csv completed.xlsx
```

Omit the recipe filename to inspect candidates. The summary may include private literals and candidate answers. An ambiguous or limited search returns exit code 2 and creates no recipe. Enter another answer in the suggested row and try again. Existing output files are protected.

## Fill eight cells without rebuilding a workbook

[Try the workbook](https://nanjjang.github.io/OMNI/#dispatch) · [Download the original XLSX](examples/OMNI-Dispatch.xlsx) · [Completed copy](https://github.com/nanjjang/OMNI/releases/download/v0.16.0/OMNI-Dispatch-filled.xlsx)

[![Preview the cells in the Dispatch sheet before saving a copy](docs/workbook.png)](https://nanjjang.github.io/OMNI/#dispatch)

The example is a real workbook with two sheets. Four labels already exist. **Fill blanks** writes eight text values in `Dispatch!E6:E13`, including `#0004 / 부산`. The desk directory on the Pickup sheet, styled cells, numeric quantities and text order IDs stay intact.

1. Import the original workbook and choose **Dispatch**. Select **Find rule**, review the four existing answers, then **Apply rule**.
2. In Output, choose **Save a workbook copy**. Step through the exact cell addresses. If an existing answer disagrees or a proposed value is empty, OMNI blocks the entire fill.
3. For a different result, choose **Add a sheet**. All output columns go into a new sheet as text. Existing worksheets keep their original bytes.
4. Check the sheet count and confirm that you trust the file before downloading. A copy retains hidden sheets, other formulas and metadata. Recalculate formulas in your spreadsheet application. For a clean values-only workbook, choose **Excel**.

Use ordinary XLSX files up to 16 MB. Import reads up to 32 MB of expanded worksheet data and 500,000 cells. A full copy supports 48 MB expanded across up to 4,096 entries. Macros, external links and some specialized parts block full copies. Formulas in other sheets, protection on the target sheet, hidden cells, merges and data validation can block fills. Editing source records detaches the workbook. Import the original again to create a copy.

## Start with a real task

[![Explore the featured walkthrough and examples by topic](docs/gallery.png)](https://nanjjang.github.io/OMNI/#gallery)

[Find a rule](https://nanjjang.github.io/OMNI/#teach) · [Review two tables](https://nanjjang.github.io/OMNI/#review) · [Make badges](https://nanjjang.github.io/OMNI/#badges) · [Pick an ID](https://nanjjang.github.io/OMNI/#pieces) · [Split text](https://nanjjang.github.io/OMNI/#messages) · [Choose a city](https://nanjjang.github.io/OMNI/#routes) · [Match columns](https://nanjjang.github.io/OMNI/#match) · [Find duplicates](https://nanjjang.github.io/OMNI/#duplicates)

Choose **Examples** and pick a topic such as **Spreadsheets**. A search like `excel conflict` opens a route to the three-way exercise. Press Enter to open a single match.

Open **Gallery → Recipes** to see templates that fit your table. Matching templates are listed first. **Export mini app → Save to gallery** saves the same reviewed definition as a share link in this browser profile. A saved copy opens in a new tab with a blank input. Remove it under **Saved tools**. Download HTML for a portable copy, especially when using private browsing or opening OMNI as a local file.

## Take Studio offline

[Save a browser copy](https://nanjjang.github.io/OMNI/#offline) · [Get one HTML file](https://github.com/nanjjang/OMNI/releases/latest/download/omni.html)

Use the cloud button on the hosted Studio. **Save for offline use** keeps the app at the same address in this browser. After the ready message, try opening a saved link or the gallery with the network off. When online, Studio requests the current page. Use **Check for updates** to refresh the offline copy. An incomplete update leaves the previous working copy in place.

Browser storage can be cleared. **Download HTML** gives you a separate file you can keep and move between computers. Both options save a clean Studio with sample data. To keep your own work, save the recipe and original data separately. **Remove copy** leaves your gallery alone. Installing an app shortcut is optional and depends on your browser.

## Choose the right field

[See how to disambiguate two matching cities](docs/walkthrough.gif) · [Watch the 19-second video](https://github.com/nanjjang/OMNI/releases/download/v0.7.0/OMNI-Share.mp4) · [Studio overview](docs/preview.png)

Suppose a parcel starts and ends in Seoul. Typing `0001 → Seoul` leaves two plausible rules. OMNI looks for a record where the columns disagree and shows what each choice would produce. [Open the example](https://nanjjang.github.io/OMNI/#routes) and choose **To**. The third label should read **0003 → Paris** in the English example.

No sign-in, model download or API key is required. Data processing runs on your device. Check your rules before sharing. The name, field names and literal parts of a recipe can contain sensitive text.

## Keep the right part of a code

[![Highlight 0042 in a product code and compare the results of four rules](docs/pieces.png)](https://nanjjang.github.io/OMNI/#pieces)

[Try product codes](https://nanjjang.github.io/OMNI/#pieces) · [Download the SKU tool](https://github.com/nanjjang/OMNI/releases/download/v0.10.0/SKU-Code.html) · [Sample CSV](examples/products.csv) · [Recipe](examples/sku.json)

**Pick part** lets you highlight `0042` in `KR-0042-NAVY`. Four rules can agree on that one cell. Compare their results on a different row before choosing.

| Input | Second part from the left | Second from the right | Positions 4–7 |
| --- | --- | --- | --- |
| KR-0042-NAVY | 0042 | 0042 | 0042 |
| JP-10527-WHITE | 10527 | 10527 | 1052 |
| UK-816-ICE-XL | 816 | ICE | 816- |

Select a field, highlight text or tap a suggested part, and choose a rule. Optionally change the case, trim spaces or encode the value. Add a new column, replace the active rule or insert it at the cursor. The preview samples up to five rows. **Apply to all rows** checks the proposed column against the entire table. An unavailable part stops the operation and identifies the record.

The editable rule `{{SKU|part:2:-}}` reads the second hyphen-separated part. Use `{{SKU|part:-1:-|lower}}` for the final part in lowercase. `number:1` reads the first group of Unicode numbers, `word:1` reads a group of letters and marks, and `take:4:4` reads four Unicode code points starting at position four. You can chain up to five operations. Part selection requires a separator and a nonempty part. The picker uses a single-line example up to 8,192 UTF-16 code units long.

## Print QR badges from a guest list

[![Print Studio showing a badge and its output field assignments](docs/print-studio.png)](https://nanjjang.github.io/OMNI/#badges)

[Try eight visitor badges](https://nanjjang.github.io/OMNI/#badges) · [Watch the 26-second demo](https://github.com/nanjjang/OMNI/releases/download/v0.9.0/OMNI-Print-en.mp4) · [Download the badge maker](https://github.com/nanjjang/OMNI/releases/download/v0.9.0/Visitor-Badges.html) · [Preview an A4 sheet](https://github.com/nanjjang/OMNI/releases/download/v0.9.0/Visitor-Badges.pdf)

Choose **Labels** in Output. Map output columns to a headline, details, a printed code and an optional QR value. Set a header, accent color, paper size and row range. All selected records are checked for text overflow and missing QR values before generating a sheet. If a row fails, choose a larger design or shorten that field. Print up to 500 rows per run.

| Layout | Size | Per sheet |
| --- | --- | --- |
| Badge | 90 × 60 mm | 8 |
| Parcel | 90 × 46 mm | 10 |
| Mini | 60 × 34 mm | 21 |

Choose A4 or US Letter. Use actual size with browser headers and footers turned off. Print a test page and scan a sample before using printed labels. The templates have their own margins and gaps and may not align with pre-cut stock.

**Save HTML** in Print Studio creates static printable sheets containing the selected text and QR data. Keep these files private when appropriate. To share a reusable layout instead, close Print Studio and choose **Export mini app**. Opt in to including the layout in links or HTML, and review the header and rule text. The next person supplies their own records.

## Turn repeated text into columns

Open **Extract** and try lines like `Order=001 | Item=Cedar Lamp | Qty=12`. OMNI proposes fields for common separators. To define your own pattern, clear fields, select each changing value in the first line, then name it. Unselected text must match exactly. Ambiguous or unmatched lines block import. Select a flagged line number to fix the original text. Review the first 30 matches before using the table. Blank lines are ignored. Use up to 32 fields, 100,000 nonempty lines and two million characters.

[![Separate parcel IDs, cities and country codes by marking a single line](docs/extract.png)](https://github.com/nanjjang/OMNI/releases/download/v0.6.0/OMNI-Extract.mp4)

[Watch the extraction demo](https://github.com/nanjjang/OMNI/releases/download/v0.6.0/OMNI-Extract.mp4)

### Save the whole operation

After **Use table**, write the output example as usual. **Save recipe** and **Export mini app** now remember both steps. Feed the exported tool new lines, or run **Batch** on matching `.txt` and `.log` files. The original line pattern stays visible above the source. **Switch to table** converts the current values to CSV in memory and removes the pattern.

Check the recipe before sharing. Every unselected character in the first line becomes a fixed part of the pattern. Choose changing values carefully, including any private identifiers. Never share an example that leaves sensitive text in the rule.

Try the [parcel recipe](examples/parcels.json) with the [sample text](examples/parcels.txt). Run `node cli.js examples/parcels.json json examples/parcels.txt` after `npm ci`.

[Download the actual Parcel labels tool](https://github.com/nanjjang/OMNI/releases/download/v0.6.0/Parcel-Labels.html) · [Preview](docs/parcel-tool.png)

## Adapt a tool to different column names

[Try matching columns](https://nanjjang.github.io/OMNI/#match). A tool might need **Destination** while your table has both **City** and **Delivery City**. Choose a source using the sample values or search by column name. Check the first three results, then apply. This changes field references in the rules and clears pinned examples. Your source stays intact.

OMNI suggests exact names and unique variants with different case, spacing, dots, underscores or hyphens. It never applies a suggested rename without confirmation. Use **Unlink** to free a column. To undo a match, use **Undo** in Studio or **Original rules** in a shared tool. Re-export to keep the new names. Matching is available for table input.

## Open a file in its original language

Studio recognizes UTF-8 and UTF-16 with a byte order mark. For other files it tries strict UTF-8 first. If that fails, compare live previews. Pick the readable text and choose **Check & open**. The whole file is checked before it replaces your table. Cancel to keep your current work.

For an unsigned text file that looked valid but opened with the wrong characters, use the encoding button under Source before editing the rows. The picker includes Korean CP949, Shift JIS, GB18030, Big5 and Windows code pages. A readable sample alone cannot identify an encoding with certainty. Review names, punctuation and IDs before saving.

Compare and Batch use the same reader. In Batch, you can reuse your choice for subsequent files that fail UTF-8. Unicode files keep their own encoding. Each text file's chosen input encoding appears in `report.json`. Output text is UTF-8.

In the terminal, put the encoding flag first, for example `node omni-cli.mjs --encoding cp949 - xlsx input.csv result.xlsx`. Run `--help` for available labels. Set the local API's `Content-Type` charset or `X-OMNI-Encoding` request header. Conflicting labels and invalid text fail the conversion.

## Work with real tables

Choose **Paste / edit** or drop a file. Select a row with the arrow keys. Search across cells and use the pencil to edit one record. Hover over a value in the text preview to trace it to the original column. Use **Ctrl+K** or **⌘K** to find actions. Choose **Gallery** for examples, or switch the workspace to Korean and try the shipping labels.

**Undo and redo** remember up to twenty recipe changes in memory. Replacing the source or editing a record resets that history and unpins examples. Source files are never edited in place.

## Review spreadsheets together

[Open the two-file example](https://nanjjang.github.io/OMNI/#review) · [Original CSV](https://github.com/nanjjang/OMNI/releases/download/v0.14.0/Orders-source.csv) · [Selected changes](https://github.com/nanjjang/OMNI/releases/download/v0.14.0/Orders.omni.changes.json) · [Reviewed workbook](https://github.com/nanjjang/OMNI/releases/download/v0.14.0/Reviewed-Orders.xlsx)

[![Review an address change and one new order, leaving the remaining rows alone](docs/review.png)](https://nanjjang.github.io/OMNI/#review)

Choose **Compare** and open the second file. Match rows by a unique key or use **Add key** for a pair such as order number and item code. Keys compare as exact text. Blank or duplicate combinations require correction. Only equally named non-key fields are compared.

Filter and search every difference. Check individual cells to take the new values. Rows unique to one side expand to show the values you would add or remove. Selections persist across pages. **Select page** affects the visible differences only.

| Output | Contents |
| --- | --- |
| Save reviewed Excel | The original columns with your selected edits, removals and additions. Retained rows keep their order. New rows follow in second-file order with empty cells for missing fields. |
| Save changes file | Field names, keys, old and new values for chosen cells, and complete source-shaped rows for chosen additions and removals. Review for private data before sharing. |
| All differences · CSV | A full log of field changes and unmatched keys, independent of selection. Paired keys appear as JSON arrays. |
| Side by side · Excel | Every original row with the second table's non-key columns appended where keys match. Unmatched incoming records are excluded. |

### Send a correction, then check it against the recipient's copy

Open the original CSV and drop the `.omni.changes.json` file onto Studio. The reader checks the requested changes against the current data, then opens a review. You can deselect changes before saving. The sample changes order `0102` to Vienna and adds order `0148`.

All original column names must still be present, with no extras. Their order and the row order may change. A cell edit checks its old value, a removal checks every field and an addition requires an unused key. A single conflict stops the whole import. Unrelated edits survive. This check does not verify who authored the file. Review every change, especially removals. The file limit is 16 MB.

```sh
node omni-cli.mjs check Orders.omni.changes.json Orders-source.csv
node omni-cli.mjs apply Orders.omni.changes.json Orders-source.csv accepted.xlsx
```

The general CLI accepts text table input. **check** reports counts without writing data. **apply** writes a new XLSX, JSON, JSONL, CSV or TSV based on the filename. Save to an unused path.

## Share a working tool as a link

Use **Export mini app → Copy link**. The tool name, format and rules are stored in the URL fragment. Recipients can review the rule and try it with their own data. The app does not include a separate copy of your rows or pinned examples. Fixed text in rules and patterns still travels with the link. Treat the link as public, including when pasting into chat or saving browser history. For more than 32 output fields or 6,000 encoded characters, use the HTML download.

### Send a tool as a QR card

Choose **Export mini app → QR card → Save PNG**. Scan the image with a phone to open the public web app with your rule. The visible code carries the entire link, including the name, fixed text, field names and any included label layout. Anyone with the image can read it. Long recipes may require HTML instead.

**Offline** · Drop a `.omni.png` file onto Studio. For a screenshot or renamed image, choose **Gallery → Read a tool card**. OMNI decodes the pixels on the device. Inspect the rules, then open the tool in a new tab or download a self-contained HTML file. Your current table stays in place. The reader does not follow web addresses. If a code is blurry, use the original image or crop to one QR code.

## From example to API

**Inspect** checks every record. Filter duplicates, empty cells or formula-like text. Jump to a page, select a flag to see the source, or **Edit** a record and check the refreshed report. Matching results may be intentional. The JSON report includes field names, literal rules and record numbers. Review it before sharing.

![Inspect duplicates, formula-like text and empty outputs](docs/inspect.png)

**Large tables** open as paged rows when pasted into an empty or fully selected input. The expanded output opens on the selected record’s page. Search, inspection and exports can show local progress. Select **Cancel** or press Esc while the progress window is open. A cancelled export creates no partial download. Excel output is compressed in groups of rows. The original source, archive chunks and duplicate index still use memory. Reading a large source file or re-parsing an edited record can still block the interface.

In **Export mini app**, choose **Node CLI + API** for a single runnable module. Requires Node 22+ with no package installation. Run only code you trust. For the shipping example in the video, use a CSV with the same headers as the original.

```sh
node omni-tool.mjs json input.csv
node omni-tool.mjs xlsx input.csv result.xlsx
node omni-tool.mjs serve 7341
```

With a checkout and `npm ci`, the equivalent workflow is:

```sh
node cli.js examples/links.json json examples/items.csv
node cli.js serve examples/links.json 7341
```

In a second terminal:

```sh
curl -H "X-OMNI: 1" --data-binary @examples/items.csv http://127.0.0.1:7341/v1/convert/json
```

Use `curl.exe` on Windows. The endpoint reads a table body (UTF-8 by default) and returns csv, tsv, json, jsonl, md, html, txt or xlsx. Use the format as the last URL segment. This service binds to IPv4 loopback and rejects Origin headers. It has **no client authentication**. Use only on a trusted single-user computer. Never expose it to a network. Stop with Ctrl+C. Limits are two conversions at once, 2 MB requests, 16 MB responses and six seconds per worker.


### A portable command for any recipe

[Download omni-cli.mjs](https://github.com/nanjjang/OMNI/releases/latest/download/omni-cli.mjs) and run it with Node 22+. You can convert a full table with `node omni-cli.mjs - xlsx data.csv result.xlsx` or replace `-` with a saved recipe path. Existing output files are protected from replacement.

For a local npm command and the bundled examples, download [OMNI-CLI.tgz](https://github.com/nanjjang/OMNI/releases/latest/download/OMNI-CLI.tgz). In a new folder containing the archive, run the following commands. The archive installs offline and does not need lifecycle scripts.

```sh
npm install --offline --ignore-scripts --no-audit --no-fund ./OMNI-CLI.tgz
npx --offline omni node_modules/omni/examples/sku.json json node_modules/omni/examples/products.csv
```

The first three IDs should be `0042`, `10527` and `816`. Use the archive linked here. We do not distribute this project through the npm registry.

## Convert a folder of exports

Drop multiple table files into the app. Choose a format, enable **Apply current rules** to reuse your example, then download a ZIP with a conversion report. You can also batch resize still images to a WebP or JPEG size limit. Batches accept up to 100 files and 50 MB combined, with a 100 MB output cap. Reports contain original file names. One bad file stops the batch.

**OMNI Selection** is an experimental [Chromium extension](https://github.com/nanjjang/OMNI/releases/latest/download/OMNI-Selection.zip). It is distributed as unpacked source, outside the Chrome Web Store. Inspect the source before loading it. Select a table or delimited text, then use the extension action or Alt+Shift+O. It requests activeTab, scripting and contextMenus. No persistent host access. Editable replacement is limited to ordinary textareas. The popup is temporary and closing it discards edits. Restricted pages and cross-origin frames are unsupported.

## From screenshots to a spreadsheet

On Windows x64, extract the release ZIP and open **OMNI-Lens.exe**. Copy a cropped table screenshot and press **Ctrl + Alt + O** while Lens is open. Windows OCR uses installed language packs. Review the editable grid against the image. Select a cell to highlight its position, tune Gap if whitespace separates columns, then **Copy + OMNI** and paste into Source. Save TSV exports the edited grid directly.

![Windows Lens highlights the selected OCR cell](docs/lens.png) Download Excel or teach a transformation. Lens never registers a startup item. The binary is unsigned.

Columns are estimated from whitespace. To override the layout, click between columns in the image to add a guide. Click a guide to remove it, or right-click to restore automatic spacing. Guides use the center of each recognized word and can preserve an entirely empty column. Overlapping text, grid lines, unusual fonts and merged cells can defeat extraction. Multiple OCR passes can also add false words. Check every important value.

## More local tools

- Drop **XLSX** to choose a visible worksheet. The same picker works in Compare. Batch takes an exact sheet name or defaults to each workbook’s first visible worksheet. A missing named sheet cancels the archive. Simple integer masks such as `00000` preserve leading zeros. Other cells use raw values, including serial dates. Formulas and error cells on the chosen sheet block import. Excel export uses text cells, frozen headers, filters, alternating row colors and fitted column widths. Use **Save a workbook copy** to retain the original sheets and styling.
- **Image fit** accepts a pasted or dropped PNG, JPEG or WebP. Enter a KiB limit. OMNI tries quality settings, then reduces dimensions if needed. Output is still WebP or JPEG. Animation and metadata are discarded.
- Use **Reset rules** to return to the input columns. The file preview shows up to 150 rows or 16,000 characters at a time. The table shows 15 rows and up to 16 fields per view. Download and copy use all records.

## Try it

Select **Paste / edit** in Source and paste this table.

```csv
Name,ID
Jane Park,003
Lisa Lee,012
```

Type **Hello Jane (003)** into Example output. OMNI proposes `Hello {{Name|first}} ({{ID}})` and generates **Hello Lisa (012)** for the next record. Change the rule, keep original columns or add new ones. Choose JSON, CSV, TSV, Markdown or plain text.

**Export mini app** lets you name a tool and embeds the recipe, selected output format and runtime in a single HTML file. It opens with a focused input and result view. Select **Edit tool** to change the recipe. Open it offline, supply new records with matching column names in any order, and reuse the transformation. No account, model, server or browser extension required.

### Teach with two rows

If both origin and destination are NY, type **To NY**. OMNI looks for a row where the fields disagree. Choose the destination in the comparison, or click **Pin example + next** and enter **To TX** for a row with LA and TX. OMNI compares both outputs to resolve the destination. Inspect the editable rule before exporting. Up to ten short examples are supported. Values identical across all examples may become literal text.

## Boundaries

- Table input includes CSV, TSV, simple Markdown tables, JSON Lines or JSON objects. Use unique headers without braces or pipes. All values become text. Missing and null values become empty strings. Nested JSON is compacted.
- Source tables and projected values are limited to two million cells and 32 million characters each. Split large jobs that need more than eight million substitutions. The preview shows a page and exports validate the full output.
- Inference matches the longest known example value (at least two UTF-16 code units). It tries raw, upper, lower, trim, slug, url, digits, domain, user, first and last, plus common combinations with upper and lower. Ties across columns require manual review. The first matching operation wins within a column. Check the preview, especially for coincidental matches and constants.
- Recipes include literal text and headers. Check the export dialog for private content. Only open HTML files from trusted sources. Data is processed in browser memory. No telemetry.
- CSV and TSV prefix formula-like values with an apostrophe. Text and Markdown are unescaped for spreadsheet formulas. Review before pasting. Use JSON for exact strings.
- This is a local table transformer. System-wide paste interception and arbitrary file conversion are outside this release.

## Extend the conversion graph

See [graph.js](graph.js) and [batch.js](batch.js). Adapters are regular functions registered by trusted application code. The graph picks the lowest total cost and can skip adapters marked as lossy. Loss labels are provided by adapter authors. No external plugins are downloaded or run.

```js
import { ConversionGraph } from "./graph.js"
const graph = new ConversionGraph()
  .add("text", "lines", value => value.split("\n"))
  .add("lines", "json", lines => JSON.stringify(lines))
const { value, route } = await graph.run("Paris\nSeoul", "text", "json")
```

## Develop

Node 22+ and npm. Run `npm ci`, `npm run build`, then open `dist/index.html`. Run `npm test` for inference and integrity checks. Run `npx playwright install chromium` and `node verify.js` for offline export and replay.

Save a recipe from the app and run `node cli.js recipe.json json < data.csv` in a shell with input redirection.

For Excel and image verification, install Pillow and openpyxl, then run `node verify-media.js` and `node verify-workbook.js` and `node verify-lookup.js`. Build the Windows companion with .NET 10 using `dotnet publish windows/Omni.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true`. Put omni.html from the web build beside the EXE. With Korean OCR installed, use `python windows/verify.py path/to/OMNI-Lens.exe` to compare all cells of a synthetic table.

See [contribution notes](CONTRIBUTING.md) and [data handling](SECURITY.md). Contributions welcome. Include an example input, expected output and one case where your rule should decline to infer. Use synthetic data in reports.

MIT © nanjjang and OMNI contributors. See NOTICE for Papa Parse, fflate, iconv-lite, uqr, jsQR, Lucide, Manrope and JetBrains Mono terms.
