# Folio

A private study workspace with a desktop OpenCode host and an independent browser edition.

## Opening the desktop edition

Extract the archive. On an Apple silicon Mac, open Folio.app. On Windows x64, open Start Folio.cmd in the extracted folder. Leave the bundled files together. Folio uses a dedicated browser window when Chrome on macOS or Edge or Chrome on Windows is available. Otherwise it opens the default browser. No npm, Terminal commands, external database or paid API key are required for these builds. The launchers are unsigned. Use the browser edition if your system blocks them. The private web edition has separate storage.

Settings → Quit Folio stops the local server. It listens on the loopback interface only. Settings → Show Markdown folder opens the folder for Obsidian. Files created in Folio appear in ~/Folio/Library and are grouped by subject. Edits in Obsidian to these Markdown files are picked up every few seconds. Use Import files for additional documents. Renaming a file outside Folio or adding new files to this folder does not update its database. The database and imported source cache live in ~/Folio/.folio. The archive in Settings hides a page without erasing its disk copy. Keep backups.

## First session

1. Open Biology → Diffusion and run the experiment. Change the initial share and test the membrane. Click Quiz me or answer a check directly on the page. Progress shows your actual attempts.
2. Import a searchable textbook. Open it or attach it with + in the assistant. Try "Teach me chapter 8." Folio reads the PDF outline or detects numbered chapter openings. PDF citations use one-based file pages, which can differ from printed page numbers. For large chapters, it selects excerpts from across the chapter. Ask about a particular page to focus on it. Image-only pages have no OCR. Use the text view for copying.
3. On desktop, wait for OpenCode to connect. Use the model menu to switch between available free models, Study tools and on-device AI. For example, ask "Create a lesson on the unit circle with a draggable diagram and three checks" or "Add a harder transfer question to this lesson." Stop interrupts an in-progress response. Confirm a finished edit or revert it from Page options → Version history. Generated HTML activities run only when opened explicitly in an isolated frame. Review generated content for accuracy.
4. Study tools work without a language model. Try "Summarize this page", "Make flashcards", "Plot 2*sin(x)", or search for a concept. Study tools produce extracts and fill-in prompts, not generative answers. The browser edition also offers Qwen 2.5 1.5B through WebAssembly. The optional first download is approximately 1.1 GB, and needs storage, memory and access to Hugging Face. If your browser already exposes an available built-in language model, that appears as another choice.
5. Use Study plan → Exam plan to schedule recall, practice and a retest. Rate your cards in Flashcards to space future reviews. A new conversation starts a separate chat. Select text to discuss it or save a linked highlight.

## Your data

Use Settings → Export full backup before moving between devices or clearing site data. Restore the ZIP in the other edition using Settings → Restore backup. Restore replaces that library after initiating an export of the current one. Check the backup download before proceeding. No account sync is performed. The web edition uses browser storage and needs a connection to load its application files. Do not use private browsing for long-term storage.

The desktop app runs the bundled OpenCode process with tools denied, automatic sharing off and an authenticated local API. Folio controls document edits. Only models with zero input and output prices reported in the supported provider catalog appear. Provider availability, plan limits and prices are outside Folio's control. The app asks before sending context to a selected provider. Requests can include your selected material, recent chat, PDF excerpts and attempts. Free providers may retain data. Keep private data local. Original PDFs are read-only in Folio. Use the original copy for archival purposes.

## Editor and shortcuts

Use the pen icon to write Markdown, [[internal links]], $inline math$ or $$display math$$. The editor toolbar inserts supported fenced activities. Standard Markdown editors can read the plaintext, while the interactive blocks run in Folio. Keyboard shortcuts use Command or Control with K for search, B for the library, J for the assistant, E for the editor and S for save.

## Development

Use Node 24. Run `npm ci`, `npm run build`, then `npm test`. Launch using `npm run desktop` with OpenCode 1.19.6 on your path or FOLIO_ENGINE set to its absolute binary path. `npm run dev` runs the browser edition. `node tests/engine.mjs` runs a real OpenCode integration test against a local fixture server. Set FOLIO_HOME to choose an isolated test library. No user files or authentication credentials are included in this source tree.

Production app licenses are in dist/licenses.txt. Desktop bundles include Node and OpenCode license notices.


## Lesson colors

Use `[term](#ink-teal)` for a term and `$\textcolor{teal}{x}$` for the matching symbol. The built-in colors are blue, lavender, teal, gold, sage and coral. They adapt to the reader's theme. For a sine graph with sliders, add an empty fenced code block with the language `wave`. The existing `graph` block still accepts editable expressions.
