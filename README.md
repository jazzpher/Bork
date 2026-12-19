# Bork

Bork is an all-in-one AI agent in a single web app: coding help, personal tasks and notes, design previews, and office documents (Word, PDF, PowerPoint, Excel). It runs entirely in the browser — no server, no build step, no accounts. Your chats and notes stay on your device.

## Try it

Open `index.html` (or tap **Run** in FreeMilk). It works right away in **Demo mode**, with sample replies for every mode.

To connect a real model, tap **Settings** (or the provider badge) and pick:

- **OpenAI** — default model `gpt-4o-mini`
- **Anthropic (Claude)** — default model `claude-sonnet-4-5`
- **Google Gemini** — default model `gemini-2.5-flash`

Paste your API key and a model name. The key is stored only in this browser's `localStorage` and requests go straight from your device to the provider. Nothing passes through a Bork server.

> OpenAI and Anthropic keys are sent with browser-direct requests. Anthropic calls use the `anthropic-dangerous-direct-browser-access: true` header. Gemini uses the `alt=sse` streaming endpoint. If a provider blocks browser requests or you are offline, Bork shows the error and lets you switch back to Demo mode.

## What each mode does

- **Chat** — general questions, writing, planning and ideas.
- **Code** — code generation, debugging and explanations. Code blocks get **Copy** and, for HTML, a live **Preview** button.
- **Docs** — pick a format above the composer:
  - **Word** → real `.docx` download (falls back to a Word-compatible `.doc` if the docx library cannot load).
  - **PDF** → opens a clean print view with **Print → Save as PDF** (falls back to downloading a printable HTML file if pop-ups are blocked).
  - **PowerPoint** → real `.pptx` download with slide previews (falls back to downloadable HTML slides).
  - **Excel** → real `.xlsx` download with a table preview (falls back to a `.xls` table).
- **Design** — describe a page, poster, logo or app screen. Bork returns a self-contained HTML file and renders it in a live preview inside the chat, with **Open full preview**, **Download HTML** and **Copy HTML**.
- **Personal** — three tabs:
  - **Assistant** — planning and advice, plus **Plan my day with Bork**, which sends your open tasks to the assistant.
  - **Tasks** — add, check off, delete and clear completed tasks. Saved on this device.
  - **Notes** — create, edit and delete quick notes. Saved on this device.

## Composer and chat behaviour

- Tap a suggestion chip to send it right away.
- **Enter** sends; **Shift+Enter** adds a new line.
- Tap the **microphone** to dictate a prompt with the browser's speech recognition. A live transcript appears above the composer; tap the mic again to stop, and the final transcript is inserted at the cursor so you can edit it before sending.
- The paperclip attaches **images, text files and PDFs**. Attachment chips appear above the input and can be removed before sending. Text and PDF contents are added to the model context when available; attached images preview inside the sent message.
- While a reply streams, the send button becomes **Stop**; stopping keeps the partial response.
- **New chat** starts a fresh conversation in the current mode; **Saved chats** lists that mode's conversations so you can switch, rename or delete them.
- Each mode keeps its own saved conversations, stored in `localStorage`. The first message names a new conversation automatically; rename it any time.
- Error replies aren't sent back as conversation context.
- Full conversation history is trimmed (last 24 messages / about 28k characters) before each request.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | App shell, modals, script includes |
| `styles.css` | Dark responsive theme and mobile layout |
| `js/markdown.js` | Small Markdown renderer (headings, lists, tables, code blocks) |
| `js/export.js` | `.docx`, `.pptx`, `.xlsx`, print-to-PDF, CSV and design helpers |
| `js/providers.js` | OpenAI, Anthropic and Gemini streaming + Demo replies |
| `js/app.js` | State, storage, attachments, voice input, UI wiring, modes, tasks, notes and settings |

PDF and Office libraries load from jsDelivr (`pdfjs-dist`, `docx`, `xlsx`, `pptxgenjs`). Each export has a local fallback if a CDN script didn't load; PDF text extraction needs `pdfjs-dist`, so a PDF can still be attached and previewed as a file when its text isn't available.

## Privacy and limits

- Chats, attachments, tasks, notes and settings are stored only in this browser (`bork.*` keys in `localStorage`). Large attached images are resized before being stored.
- **Clear all data** in Settings removes all Bork keys from this browser.
- Demo mode is offline and produces sample responses — it is not a real model.
- Voice input needs browser speech recognition support and microphone permission. Depending on the browser, speech audio may be processed by its speech service; Bork doesn't store audio. Unsupported browsers show a message.
- Browsers can block downloads or pop-ups; the print view also includes a **Print / Save as PDF** button you can tap.
- External CDN scripts require internet access on first load; the fallbacks still let you download compatible files without them.

## Next ideas

The roadmap at the bottom of the chat lists features that can be added next, starting with task due dates and design revisions.
