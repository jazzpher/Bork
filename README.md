# Bork

Bork is an all-in-one AI agent in a single web app: auto-routed chat, coding help, documents, letter writing, design previews and editing, decision support, video review, video presentations, personal tasks and notes, voice input, attachments and local memory. It runs entirely in the browser — no server, no build step, no accounts. Your chats, decisions, memory and notes stay on your device.

## Try it

Open `index.html` (or tap **Run** in FreeMilk). It works right away in **Demo mode**, with sample replies for every mode.

To connect a real model, tap **Settings** (or the provider badge) and pick:

- **OpenAI** — default model `gpt-4o-mini`
- **Anthropic (Claude)** — default model `claude-sonnet-4-5`
- **Google Gemini** — default model `gemini-2.5-flash`

Paste your API key and a model name. The key is stored only in this browser's `localStorage` and requests go straight from your device to the provider. Nothing passes through a Bork server.

> OpenAI and Anthropic keys are sent with browser-direct requests. Anthropic calls use the `anthropic-dangerous-direct-browser-access: true` header. Gemini uses the `alt=sse` streaming endpoint. If a provider blocks browser requests or you are offline, Bork shows the error and lets you switch back to Demo mode.

## Modes

- **Auto** — one box for everything. Bork looks at the request and chooses a path (Chat, Code, Docs, Letters, Design, Decision, Video or Personal) without making you switch tabs. The path bar shows what it picked, and you can tap a different path to override the next message.
- **Chat** — general questions, writing, planning and ideas.
- **Code** — code generation, debugging and explanations. Code blocks get **Copy** and, for HTML, a live **Preview** button.
- **Docs** — pick a format above the composer:
  - **Word** → real `.docx` download (falls back to a Word-compatible `.doc` if the docx library cannot load).
  - **PDF** → opens a clean print view with **Print → Save as PDF** (falls back to downloading a printable HTML file if pop-ups are blocked).
  - **PowerPoint** → a slide preview, **Play slideshow** with transitions and title/bullet animations, **Download PowerPoint** (real `.pptx`), and **Download slideshow HTML** (a self-contained animated slideshow you can present in a browser). The `.pptx` export is static; the animated HTML keeps the transitions and animations.
  - **Excel** → real `.xlsx` download with a table preview (falls back to a `.xls` table).
- **Letters** — a guided Letter writer for formal letters and follow-ups: recipient, tone, purpose and key points. The finished draft appears in the chat and can be revised there, copied, downloaded as Word, or printed/saved as PDF.
- **Design** — describe a page, poster, logo or app screen. Bork returns a self-contained HTML file with a live preview. Use **Edit preview** to edit text directly and select an element to change its text or fill color; **Undo** / **Redo** step through tweaks; **Done editing** saves a new revision with a **Previous version** link and download beside the current one. Asking for changes in the chat also creates revisions with a link to the previous design.
- **Decision** — a guided Decision helper: enter the decision, its options, and what matters (with optional high/medium/low weight). **Ask Bork** compares options, gives a recommendation with reasons and a next step; **Save decision** keeps it on this device so it can be reopened and updated.
- **Video** — two panels:
  - **Review a video** — paste a YouTube/Facebook link or choose a video file, and optionally add a transcript, timestamps or focus notes. Bork reviews what it can read and asks for a transcript or video file when it cannot access the video content.
  - **Make a video presentation** — write a title and a script/narration (one scene per line) and choose seconds per scene. Bork records a captioned video in the browser: MP4 where the browser supports `MediaRecorder` MP4, otherwise WebM. Preview it in the panel before downloading. Narration plays with the browser voice during preview; the captions are baked into the video.
- **Personal** — three tabs:
  - **Assistant** — planning and advice, plus **Plan my day with Bork**, which sends your open tasks to the assistant.
  - **Tasks** — add tasks with an optional due date, priority (High/Medium/Low) and optional note. Open tasks sort by urgency, overdue tasks are highlighted, and **Plan my day with Bork** includes the dates, priorities and notes. **Edit** changes a task's name, due date, priority or note in place. Switch **List / Calendar** to see tasks on a month grid: days with tasks show dots, days with open overdue tasks are marked, and tapping a day lists its tasks below so you can complete or edit them. Saved on this device.
  - **Notes** — create, edit and delete quick notes. Saved on this device.

## Composer and chat behaviour

- Tap a suggestion chip to send it right away.
- **Enter** sends; **Shift+Enter** adds a new line.
- Tap the **microphone** to dictate a prompt with the browser's speech recognition. A live transcript appears above the composer; tap the mic again to stop, and the final transcript is inserted at the cursor so you can edit it before sending.
- The paperclip attaches **images, text files and PDFs**. Attachment chips appear above the input and can be removed before sending. Text and PDF contents are added to the model context when available; attached images preview inside the sent message.
- While a reply streams, the send button becomes **Stop**; stopping keeps the partial response.
- **New chat** starts a fresh conversation in the current mode; **Saved chats** lists that mode's conversations so you can switch, rename or delete them.
- **Saved chats** has a search box that filters the current mode's conversations by title and message text, shows a snippet around the match and clears with one tap.
- Each mode keeps its own saved conversations, stored in `localStorage`. The first message names a new conversation automatically; rename it any time.
- **Settings → Assistant memory** stores a few facts or preferences (one per line) and includes them automatically in new chats for every mode. They can be added, edited or cleared there.
- Error replies aren't sent back as conversation context.
- Full conversation history is trimmed (last 24 messages / about 28k characters) before each request.

## Backup and restore

Open **Settings → Local backup** to keep your data safe:

- **Export backup** downloads one JSON file (`bork-backup-YYYY-MM-DD.json`) with your chats, tasks, notes, decisions, memory and settings. It includes your API key, so keep the file private.
- **Import backup** reads a Bork backup file, checks it, asks before replacing everything on this device, then restores it and reloads. Restoring replaces all chats, tasks, notes, decisions, memory and settings; damaged or unsupported files show an error and leave your data untouched.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | App shell, helper panels, modals, script includes |
| `styles.css` | Dark responsive theme, helper panels, design editor and mobile layout |
| `js/markdown.js` | Small Markdown renderer (headings, lists, tables, code blocks) |
| `js/export.js` | `.docx`, `.pptx`, `.xlsx`, print-to-PDF, CSV, design and animated slideshow helpers |
| `js/providers.js` | OpenAI, Anthropic and Gemini streaming + Demo replies |
| `js/app.js` | State, storage, attachments, voice input, memory, modes, helpers, tasks, notes and settings |

PDF and Office libraries load from jsDelivr (`pdfjs-dist`, `docx`, `xlsx`, `pptxgenjs`). Each export has a local fallback if a CDN script didn't load; PDF text extraction needs `pdfjs-dist`, so a PDF can still be attached and previewed as a file when its text isn't available.

## Privacy and limits

- Chats, attachments, decisions, memory, tasks, notes and settings are stored only in this browser (`bork.*` keys in `localStorage`). Large attached images are resized before being stored.
- Exported backups contain your API key in plain text; anyone with the file can use it. Keep backups private and delete old ones you no longer need.
- **Clear all data** in Settings removes all Bork keys from this browser.
- Demo mode is offline and produces sample responses — it is not a real model.
- Voice input needs browser speech recognition support and microphone permission. Depending on the browser, speech audio may be processed by its speech service; Bork doesn't store audio. Unsupported browsers show a message.
- Video review reads metadata from a chosen video file on this device; it can't read a YouTube/Facebook link's content by itself, so paste a transcript when you want a content review.
- Video presentations are recorded in the browser; MP4 requires browser `MediaRecorder` MP4 support (otherwise Bork downloads WebM). The browser's speech voice is preview narration; captions are baked into the video.
- Browsers can block downloads or pop-ups; the print view also includes a **Print / Save as PDF** button you can tap.
- External CDN scripts require internet access on first load; the fallbacks still let you download compatible files without them.

## Next ideas

Every item in the current roadmap is built. New ideas can be added to the roadmap at the bottom of the chat whenever you want to take Bork further.
