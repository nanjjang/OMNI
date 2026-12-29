# Data handling and safety

The browser app runs locally after loading. It does not upload source files or request network conversions. Opening GitHub Pages still contacts GitHub to fetch the page. Clipboard writes are explicit. The app keeps rule history in memory. Browser history, clipboard managers and downloads are controlled by your system.

- Saving Studio for offline use registers a service worker only after an explicit action. Its scoped cache contains the public HTML, manifest and icons. It fetches and verifies fixed public URLs, without storing visited links, query strings, drafts or generated downloads. The browser can check for updates when online. Remove the offline copy in the cloud menu. A downloaded HTML file works without browser storage.
- Saving a tool to the gallery is optional. It stores the tool definition, including its name, literal text and any attached layout, in localStorage for this browser profile and origin. Pages sharing this origin may read it. Use Saved tools to delete a saved copy. Browser storage can be cleared or unavailable. Local file behavior varies by browser.
- Use trusted workbooks and images. File limits reduce accidental overload but do not provide a secure sandbox for hostile files.
- Shared links encode the tool name, format and recipe in the URL fragment. This is readable text. It can appear in history, clipboard managers and messages. Review the complete recipe before sharing.
- A tool card has the public tool link in its visible QR code. The built-in reader accepts OMNI tool data, rebuilds a local HTML app with the embedded runtime, and does not visit the scanned address. Using another QR scanner can open the public website. Check the rules and any label header before sharing.
- Changes files contain field names, selected keys, old and new values and entire added or removed records in the original table schema. A match checks data consistency only. There is no author authentication. Inspect every proposed change. The CLI apply command writes to a new file.
- Review generated rules for personal information. Static pieces of examples can be included in exported HTML, Node modules and recipes. Reports may include file names, field names, rule literals or changed values.
- Excel export uses string cells. CSV and TSV prefix potentially executable values with an apostrophe. Plain text is unguarded. Inspect outputs before pasting into spreadsheets.
- HTML and JavaScript tools can run code. Only open tools you trust. Inspect release checksums and source before use. Windows builds are unsigned.
- The Chromium popup requests activeTab on user interaction and uses scripting to read the selection. Replacement is opt-in on plain textareas. The Windows hotkey works while Lens is running and reads a copied image only when invoked.
- The optional local service has no authentication. Use on trusted single-user computers only. Do not forward its port, expose it publicly or run it with elevated privileges.

For a potential vulnerability use private GitHub security reporting when available. Otherwise open a minimal issue requesting a private reporting channel. Do not attach private spreadsheets, credentials or exploitable examples to public issues.
