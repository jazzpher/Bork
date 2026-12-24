# Bork

Bork is an all-in-one AI agent in a single web app: a verified Auto agent with local tools and a workspace, coding help, documents, letter writing, design previews and editing, decision support, video review, video presentations, personal tasks and notes, voice input, attachments and local memory. It runs entirely in the browser — no server, no build step, no accounts. Your chats, decisions, memory and notes stay on your device.

## Try it

Open `index.html` (or tap **Run** in FreeMilk). It works right away in **Demo mode**, with sample replies for every mode.

To connect a real model, tap **Settings** (or the provider badge) and pick:

- **OpenAI** — default model `gpt-4o-mini`
- **Anthropic (Claude)** — default model `claude-sonnet-4-5`
- **Google Gemini** — default model `gemini-2.5-flash`
- **Custom (OpenAI-compatible)** — any `/chat/completions` endpoint such as DeepSeek, OpenRouter or Groq; enter its base URL (for example `https://api.deepseek.com/v1`), model name and API key if it needs one

Paste your API key and a model name. The key is stored only in this browser's `localStorage` and requests go straight from your device to the provider. Nothing passes through a Bork server.

> OpenAI and Anthropic keys are sent with browser-direct requests. Anthropic calls use the `anthropic-dangerous-direct-browser-access: true` header. Gemini uses the `alt=sse` streaming endpoint. If a provider blocks browser requests or you are offline, Bork shows the error and lets you switch back to Demo mode.
>
> Some OpenAI-compatible endpoints and GitHub log downloads block browser CORS. Optional **Settings → CORS relay URL** fixes that: deploy the tiny stateless Worker in `relay/cloudflare-worker.js`, paste its URL, and Bork only falls back to it when a direct request is blocked. Keys still stay in your browser; they pass through your relay only for those forwarded requests.

## Modes

- **Auto** — your full agent. Bork plans the request, uses local tools (tasks, notes, memory, decisions, chats, workspace files, JS check), checks its own work, revises if needed, and shows a run card with steps, activity, Undo and a verification checklist. It picks a path (Chat, Code, Docs, Letters, Design, Decision, Video, Personal or Workspace) without making you switch tabs; the path bar shows what it picked, and you can tap a different path to override the next message.
- **Chat** — general questions, writing, planning and ideas.
- **Code** — your coding agent. Runs the same plan → tools → verify loop as Auto, focused on code: plans the change, writes files into Workspace (folders allowed, e.g. `src/app.js`), runs JavaScript checks with `run_js` (async/await and `require` of workspace modules) and shows what it verified. Code blocks get **Copy** and, for HTML, a live **Preview** button.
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

## Auto agent

Only **Auto** and **Code** run the agent loop; other modes stay single-pass.

- **Loop:** planner → step worker → local tool calls → observations → final answer → self-verification → revision if needed. It works with OpenAI, Anthropic, Gemini, custom OpenAI-compatible providers and Demo mode. Failed calls retry up to 3 times on 429 / 5xx / network errors; if the primary fails before replying, an optional fallback provider can take over.
- **Web research:** `web_search` (DuckDuckGo) and `web_fetch` (any http/https URL) tools; when used, the agent is asked to cite sources as Markdown links. Some sites block browser CORS, so add the optional CORS relay URL.
- **GitHub repo & Actions tests:** optional settings for owner/repo, base branch, workflow file and a fine-grained GitHub token. The agent can index the whole repo with `github_repo_tree` and `github_search_code`, list/read files, import repo text files into the Workspace with `github_import_repo`, write edits to a temporary `bork-agent-…` branch (never the base branch) one file at a time (`github_write_file`) or all at once as one commit + pull request (`github_push_workspace`), trigger the workflow, check run/job status and read job logs, open a pull request with `github_create_pr` and check it with `github_pr_status` (state, mergeability, checks), then read review comments and failing checks with `github_pr_comments` and answer threads with `github_reply_pr_comment`.
- **Diff review before writes:** every Workspace write pauses the run and shows a unified diff in the run card with **Apply** and **Reject**. Rejected diffs are skipped (the file is not written) and reported back to the agent as an observation so it can revise. Small files show the whole diff; large ones show changes with context and a truncation note.
- **Optional code runner:** set **Settings → Code runner URL** to your own small service (`relay/runner-server.js`, Node 18+, no dependencies — run `node relay/runner-server.js` and paste `http://localhost:8787/run`). The agent then gets `run_command`, which sends the Workspace files and a shell command such as `node --test`, runs it in a fresh temporary folder on your machine and returns exit code, stdout and stderr. Without a runner URL the agent keeps using the local sandboxed `run_js`.
- **Queued Auto messages:** while an Auto run is active, type a follow-up and press **Enter** to queue it; it starts automatically after the current run finishes (or is stopped). **Clear queue** removes waiting messages.
- **Short and long tasks:** quick tasks use up to 4 planned steps and a small budget; long multi-step tasks keep step checkpoints, pause/resume/stop, ask you when blocked, pause with **Continue** at budget limits, and survive reload (a running run becomes **Interrupted** and shows **Resume**; with **Auto-resume interrupted runs when Bork reopens** on — the default — Bork continues it automatically when you come back). Runs execute only while the app is open; there is no background server.
- **Tools (local):** tasks (list/add/update/complete/delete), notes (list/add/update/delete), memory (list/add/remove), decisions (list/save/update/delete), chats (list/search/read), workspace files (list/read/write/delete, nested folders allowed), and a sandboxed JavaScript runner (`run_js`: 5 s default timeout, up to 15 s, async/await, `console.log`, `require("./other.js")` for workspace `.js`/`.json` modules, no DOM or network).
- **Verification:** deterministic checks come first (saved tasks/notes/decisions/artifacts, valid HTML/design, document title, fenced code, non-empty answer), then a verifier pass checks every acceptance criterion with evidence. Failed results are revised; after the revision limit the card shows **Needs attention** with the remaining issues instead of claiming success. Things that cannot be checked locally (live facts, subjective taste) are marked unchecked. Short runs trim the verifier and revision draft limit to keep costs down.
- **Token usage & limits:** the run card shows total tokens (input/output), cached tokens when the provider reports them, call count, and an estimated cost if you enter optional per-1M-token prices (including a separate cached-input price). Providers that don't report usage get a clear “est.” estimate. **Max output tokens / call** caps every model call, and **Token budget / Auto run** pauses a run with **Continue** when reached.
- **Autonomy and Undo:** writes apply automatically with an activity log and per-change **Undo** plus **Undo all** (latest 20 operations). Deletes pause for an inline confirmation.
- **Workspace:** files created by Auto or Code live in **Workspace** (Auto/Code bar). Open/preview, download or delete them; files may sit in folders (for example `src/utils/math.js`). They are stored locally in `bork.workspace.v1`.
- **Limits:** workspace paths may include folders with `md/txt/html/css/js/json/csv` extensions, up to 40 files and 40,000 characters each; there is no real terminal, npm or background server (runs execute while the app is open). Internal agent calls use strict JSON prompts with one repair retry and a stable static system prompt for better provider cache hits.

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

- **Export backup** downloads one JSON file (`bork-backup-YYYY-MM-DD.json`) with your chats (including Auto run cards), tasks, notes, decisions, memory, workspace files and settings. You can include or exclude API keys; with a passphrase it downloads an encrypted `bork-backup-YYYY-MM-DD.enc.json` (AES-GCM, PBKDF2).
- **Import backup** reads plain or encrypted Bork backups, checks them, asks before replacing everything on this device, then restores and reloads. If keys were excluded from a backup, your current keys are kept. Older backups without workspace files still import (with an empty workspace). Damaged, wrong-passphrase or unsupported files show an error and leave your data untouched.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | App shell, helper panels, modals, script includes |
| `styles.css` | Dark responsive theme, helper panels, design editor and mobile layout |
| `js/markdown.js` | Small Markdown renderer (headings, lists, tables, code blocks) |
| `js/export.js` | `.docx`, `.pptx`, `.xlsx`, print-to-PDF, CSV, design and animated slideshow helpers |
| `js/providers.js` | OpenAI, Anthropic, Gemini, custom OpenAI-compatible streaming, usage capture + Demo replies |
| `js/agent.js` | Auto/Code agent loop, JSON protocol, local tools, sandboxed JS runner, GitHub tools (repo tree, search, PR), self-verification, token tracking, workspace helpers, demo agent |
| `js/app.js` | State, storage, attachments, voice input, memory, modes, agent UI, helpers, tasks, notes and settings |
| `relay/cloudflare-worker.js` | Optional stateless CORS relay Worker for blocked provider/GitHub hosts |
| `relay/runner-server.js` | Optional local code runner for `run_command` (Node 18+, no dependencies) |

PDF and Office libraries load from jsDelivr (`pdfjs-dist`, `docx`, `xlsx`, `pptxgenjs`). Each export has a local fallback if a CDN script didn't load; PDF text extraction needs `pdfjs-dist`, so a PDF can still be attached and previewed as a file when its text isn't available.

## Privacy and limits

- Chats, attachments, decisions, memory, tasks, notes, workspace files, Auto runs, usage counters and settings are stored only in this browser (`bork.*` keys in `localStorage`). Large attached images are resized before being stored.
- Custom provider base URLs, optional relay URLs, optional token prices and the optional code runner URL are saved with your settings. If you use the CORS relay, provider requests (including API keys) pass through your own Worker only when a direct request is blocked; the Worker keeps no logs. If you set a code runner URL, the Workspace files and the command are sent to that URL when the agent calls `run_command` — use a runner you host and trust.
- Token counts come from provider usage fields when streaming reports them; otherwise Bork marks them as estimated. Cost is an estimate based on the optional prices you enter and may differ from your provider's bill.
- Auto runs and workspace files count toward browser storage limits; large logs and older undo snapshots are capped. When storage is full, Bork shows a warning.
- Local agent tools work offline; optional web_search, web_fetch and GitHub tools need internet access (and may need the CORS relay for blocked hosts). Auto and Code runs cannot execute while the tab is closed; paused or interrupted runs resume when you reopen the chat (interrupted runs resume automatically unless you turn that off in Settings). Demo mode simulates the agent loop locally.
- **Clear all data** in Settings removes all Bork keys from this browser.
- Exported backups may include API keys and the GitHub token in plain text when keys are included; keep them private. Encrypted backups use your passphrase locally (there is no recovery if you forget it).
- Demo mode is offline and produces sample responses — it is not a real model.
- Voice input needs browser speech recognition support and microphone permission. Depending on the browser, speech audio may be processed by its speech service; Bork doesn't store audio. Unsupported browsers show a message.
- Video review reads metadata from a chosen video file on this device; it can't read a YouTube/Facebook link's content by itself, so paste a transcript when you want a content review.
- Video presentations are recorded in the browser; MP4 requires browser `MediaRecorder` MP4 support (otherwise Bork downloads WebM). The browser's speech voice is preview narration; captions are baked into the video.
- Browsers can block downloads or pop-ups; the print view also includes a **Print / Save as PDF** button you can tap.
- External CDN scripts require internet access on first load; the fallbacks still let you download compatible files without them.

## Next ideas

Every item in the current roadmap is built. New ideas can be added to the roadmap at the bottom of the chat whenever you want to take Bork further.
