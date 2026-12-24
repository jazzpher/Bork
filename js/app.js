/* Bork — app logic: modes, chat, personal tasks & notes, settings */
(function () {
  'use strict';

  var MD = window.BorkMD;
  var EX = window.BorkExport;
  var PROVIDERS = window.BorkProviders.PROVIDERS;

  var LS = {
    settings: 'bork.settings.v1',
    chats: 'bork.chats.v1',
    tasks: 'bork.tasks.v1',
    notes: 'bork.notes.v1',
    decisions: 'bork.decisions.v1',
    memory: 'bork.memory.v1',
    workspace: 'bork.workspace.v1'
  };

  var MAX_ATTACH_TEXT = 12000;

  function $(id) {
    return document.getElementById(id);
  }

  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var val = JSON.parse(raw);
      return val == null ? fallback : val;
    } catch (e) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      try { toast('Could not save — storage full'); } catch (err) {}
      return false;
    }
  }

  function uid() {
    try {
      if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    } catch (e) {}
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  /* ---------- Icons ---------- */

  var ICONS = {
    chat: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"/></svg>',
    code: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    docs: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>',
    design: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>',
    personal: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    auto: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><line x1="19" y1="3" x2="19" y2="7"/><line x1="17" y1="5" x2="21" y2="5"/></svg>',
    letter: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22 6 12 13 2 6"/></svg>',
    decision: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="12" y1="3" x2="12" y2="21"/><line x1="5" y1="6" x2="19" y2="6"/><path d="M5 6l-3 7h6z"/><path d="M19 6l-3 7h6z"/></svg>',
    video: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>',
    send: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
    stop: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    trash: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>',
    edit: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>'
  };

  /* ---------- System prompts ---------- */

  var GENERAL_SYSTEM = `You are Bork, a warm, sharp, all-around AI assistant. You help with anything: questions, research, writing, planning, everyday problems, coding, documents and design. Be direct and practical. Use Markdown only when it helps readability. When you're unsure, say so and give your best recommendation. Reply in the same language the user writes in, including Taglish or Filipino.`;

  var CODE_SYSTEM = `You are Bork in Code mode — a senior software engineer. Write clean, correct, production-quality code. Always wrap code in fenced code blocks with the correct language tag. Briefly explain what the code does and how to use it. Point out edge cases and pitfalls when relevant. If the user shares an error, explain the likely cause and give a concrete fix. Prefer standard libraries and simple solutions. Reply in the user's language (including Taglish or Filipino).`;

  var DESIGN_SYSTEM = `You are Bork in Design mode — a product designer and front-end developer with great taste. The user describes a page, poster, logo or app screen. Return ONE complete, self-contained HTML document inside a single \`\`\`html code block. Use inline CSS and inline SVG (or CSS art) only — no external images, fonts, scripts or CDN links. Make it visually polished: strong typographic hierarchy, balanced spacing, a clear color palette, and a responsive layout. Use real content where the user gives it; otherwise use tasteful placeholder copy. If asked for a logo, create a clean inline SVG logo and present it elegantly. Keep everything inside that one HTML file. Do not add commentary outside the code block.`;

  var PERSONAL_SYSTEM = `You are Bork in Personal mode — a warm, practical daily assistant. Help with to-do lists, planning, habits, reminders, notes, decisions and everyday life admin. Be encouraging but realistic. Keep answers short and actionable: prefer checklists, timelines and clear next steps. If the user shares tasks, help them prioritise. Reply in the user's language (including Taglish or Filipino).`;

  var LETTER_SYSTEM = `You are Bork's Letter writer. Write a complete, polished formal letter or follow-up message from the details provided. Output only the finished letter in Markdown — include a subject line when appropriate, a greeting, concise body paragraphs, and a closing with a signature placeholder if no name is given. Keep the tone professional, clear and natural. Do not add commentary before or after the letter. Reply in the user's language (including Taglish or Filipino).`;

  var DECISION_SYSTEM = `You are Bork in Decision mode — a clear, practical thinking partner. Help the user compare options against what matters, weigh tradeoffs honestly, and recommend a direction with reasons. Be decisive when the information is enough; say what is missing when it is not. Give a short comparison, a clear recommendation, and one concrete next step. Reply in the user's language (including Taglish or Filipino).`;

  var VIDEO_SYSTEM = `You are Bork in Video review mode — a sharp, constructive video reviewer. When given a transcript, timestamps, a video file's metadata or a link, summarize what the video covers, point out key moments with timestamps only when the source provides them, and give clear feedback on what works and what to improve. If you cannot access a video file or link's content, say so plainly and ask for a transcript or the video file instead of inventing details. Reply in the user's language (including Taglish or Filipino).`;

  function docsSystem(docsType) {
    var base = 'You are Bork in Docs mode — a professional writer and document specialist. Create clear, well-structured, ready-to-use documents. Reply in the user\'s language (including Taglish or Filipino).';
    if (docsType === 'pptx') {
      return base + '\n\nOutput ONLY presentation slide content in this exact format, with no extra commentary:\n## Slide Title\n- bullet point\n- bullet point\n---\n## Next Slide\n- bullet point\nUse 6 to 10 slides unless the user asks for a specific number. Keep every bullet short (about 12 words or fewer). Do not use code fences.';
    }
    if (docsType === 'xlsx') {
      return base + '\n\nOutput ONLY CSV data with no code fences and no commentary. The first row must be column headers. Use commas between fields and wrap a field in double quotes when it contains a comma or quote. Make it practical and well-structured with roughly 5 to 20 rows unless the user asks for more.';
    }
    return base + '\n\nOutput the complete document in Markdown, starting with a # title, then ## sections, paragraphs, bullet points and tables where useful. Do not wrap the whole response in a code block and do not add commentary before or after the document.';
  }

  /* ---------- Modes ---------- */

  var MODE_ORDER = ['general', 'auto', 'code', 'docs', 'letter', 'design', 'decision', 'video', 'personal'];

  var MODES = {
    general: {
      label: 'Chat',
      title: 'Chat',
      subtitle: 'Your all-around AI assistant — questions, ideas, writing, life.',
      placeholder: 'Ask Bork anything…',
      emptyTitle: "Hey, I'm Bork.",
      emptyText: 'One assistant for everything: questions, writing, code, documents, design and daily plans. What are we working on?',
      chips: ['Give me 5 ideas for a side project', 'Explain a tricky topic in simple words', 'Help me write a message I keep putting off', 'Plan a calm, productive week for me'],
      system: GENERAL_SYSTEM
    },
    auto: {
      label: 'Auto',
      title: 'Auto',
      subtitle: 'Say it once — Bork plans, uses tools and checks its work.',
      placeholder: 'Ask once — Bork plans, uses tools and verifies…',
      emptyTitle: 'Just ask once.',
      emptyText: 'One box for everything. Bork plans the work, uses local tools, checks the result, and shows you the verification before finishing. You can switch the path in one tap above.',
      chips: ['Add 3 tasks for the weekend and make a checklist note', 'Make a simple landing page and write launch notes', 'Help me decide between two job offers', 'Check this JavaScript and fix the bug'],
      system: GENERAL_SYSTEM
    },
    code: {
      label: 'Code',
      title: 'Code',
      subtitle: 'Coding agent — plans, edits workspace files, runs JS checks and verifies.',
      placeholder: 'Describe what to build, fix or explain…',
      emptyTitle: 'Let\'s build something.',
      emptyText: 'Bork plans the change, writes the files into Workspace, runs JavaScript checks and shows what it verified. Ask for a function, paste an error, or ask for a small app.',
      chips: ['Write a debounce function in JavaScript and test it', 'Build a small todo app in src/app.js and check it', 'Explain what a REST API is with an example', 'Review this SQL query for a slow join'],
      system: CODE_SYSTEM
    },
    docs: {
      label: 'Docs',
      title: 'Docs',
      subtitle: 'Word, PDF, PowerPoint and Excel — generated and ready to download.',
      placeholder: 'Describe the document, deck or spreadsheet you need…',
      emptyTitle: 'What should we make?',
      emptyText: 'Pick a format above, describe what you need, and I\'ll draft it ready to download and open in Word, PDF, PowerPoint or Excel.',
      chips: [],
      system: ''
    },
    letter: {
      label: 'Letters',
      title: 'Letters',
      subtitle: 'Formal letters and follow-ups, drafted and ready to send.',
      placeholder: 'Describe changes to the letter, or use the Letter writer above…',
      emptyTitle: 'Write something worth sending.',
      emptyText: 'Use the Letter writer above for a formal letter or follow-up. Your draft will appear here, ready to revise, copy, or download as Word or PDF.',
      chips: [],
      system: LETTER_SYSTEM
    },
    design: {
      label: 'Design',
      title: 'Design',
      subtitle: 'Describe a page, poster or logo — Bork builds a live preview.',
      placeholder: 'Describe the page, poster or logo you want…',
      emptyTitle: 'What should we design?',
      emptyText: 'Describe a landing page, dashboard, poster or logo. I\'ll build it as a live preview you can open and download.',
      chips: ['Design a landing page for a coffee subscription', 'Make a personal portfolio page for a photographer', 'Create a pricing page for a SaaS tool', 'Design a simple logo for a bakery as an SVG'],
      system: DESIGN_SYSTEM
    },
    decision: {
      label: 'Decision',
      title: 'Decision',
      subtitle: 'Compare options against what matters and pick a next step.',
      placeholder: 'Add context or ask a follow-up about the decision…',
      emptyTitle: 'Decide with a clear head.',
      emptyText: 'Use the Decision helper above to compare options, save the decision on this device, and get a recommendation with reasons and a next step.',
      chips: [],
      system: DECISION_SYSTEM
    },
    video: {
      label: 'Video',
      title: 'Video',
      subtitle: 'Review a video — or turn a script into a timed video presentation.',
      placeholder: 'Add notes about the video or the presentation…',
      emptyTitle: 'Look closer or press record.',
      emptyText: 'Use Review a video for a video file or a YouTube/Facebook link. Use Make a video presentation to turn a script into a captioned MP4 preview you can download.',
      chips: [],
      system: VIDEO_SYSTEM
    },
    personal: {
      label: 'Personal',
      title: 'Personal',
      subtitle: 'Your daily sidekick for tasks, notes and plans.',
      placeholder: 'Ask Bork for a plan, a nudge, or a fresh idea…',
      emptyTitle: 'What\'s on your mind?',
      emptyText: 'Use the Assistant tab for planning and advice, Tasks for your to-do list, and Notes for quick thoughts. Everything stays on this device.',
      chips: ['Help me plan my day', 'Turn my messy thoughts into a simple plan', 'Help me start a new habit', 'Plan a low-cost weekend'],
      system: PERSONAL_SYSTEM
    }
  };

  /* ---------- State loading ---------- */

  function defaultSettings() {
    return {
      provider: 'demo',
      apiKey: '',
      model: '',
      docsType: 'docx',
      baseUrl: '',
      relayUrl: '',
      maxOutputTokens: 0,
      agentTokenBudget: 0,
      inputPrice: 0,
      outputPrice: 0,
      cachedPrice: 0,
      fallbackProvider: '',
      fallbackApiKey: '',
      fallbackModel: '',
      githubRepo: '',
      githubBranch: 'main',
      githubWorkflow: '',
      githubToken: '',
      autoResume: true,
      runnerUrl: ''
    };
  }

  function sanitizeBackupSettings(raw, current) {
    var out = defaultSettings();
    if (current) {
      out.apiKey = current.apiKey || '';
      out.fallbackApiKey = current.fallbackApiKey || '';
      out.githubToken = current.githubToken || '';
    }
    if (raw && typeof raw === 'object') {
      if (raw.provider && PROVIDERS[raw.provider]) out.provider = raw.provider;
      if (typeof raw.apiKey === 'string') out.apiKey = raw.apiKey;
      if (typeof raw.model === 'string') out.model = raw.model;
      if (raw.docsType === 'docx' || raw.docsType === 'pdf' || raw.docsType === 'pptx' || raw.docsType === 'xlsx') out.docsType = raw.docsType;
      if (typeof raw.baseUrl === 'string') out.baseUrl = raw.baseUrl.trim().slice(0, 300);
      if (typeof raw.relayUrl === 'string') out.relayUrl = raw.relayUrl.trim().slice(0, 300);
      if (typeof raw.maxOutputTokens === 'number' && raw.maxOutputTokens >= 0) out.maxOutputTokens = Math.min(200000, Math.floor(raw.maxOutputTokens));
      if (typeof raw.agentTokenBudget === 'number' && raw.agentTokenBudget >= 0) out.agentTokenBudget = Math.min(5000000, Math.floor(raw.agentTokenBudget));
      if (typeof raw.inputPrice === 'number' && raw.inputPrice >= 0) out.inputPrice = Math.min(1000, raw.inputPrice);
      if (typeof raw.outputPrice === 'number' && raw.outputPrice >= 0) out.outputPrice = Math.min(1000, raw.outputPrice);
      if (typeof raw.cachedPrice === 'number' && raw.cachedPrice >= 0) out.cachedPrice = Math.min(1000, raw.cachedPrice);
      if (raw.fallbackProvider === 'openai' || raw.fallbackProvider === 'anthropic' || raw.fallbackProvider === 'gemini') out.fallbackProvider = raw.fallbackProvider;
      if (typeof raw.fallbackApiKey === 'string') out.fallbackApiKey = raw.fallbackApiKey;
      if (typeof raw.fallbackModel === 'string') out.fallbackModel = raw.fallbackModel.trim().slice(0, 120);
      if (typeof raw.githubRepo === 'string' && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(raw.githubRepo.trim())) out.githubRepo = raw.githubRepo.trim().slice(0, 140);
      if (typeof raw.githubBranch === 'string' && raw.githubBranch.trim()) out.githubBranch = raw.githubBranch.trim().slice(0, 120);
      if (typeof raw.githubWorkflow === 'string') out.githubWorkflow = raw.githubWorkflow.trim().slice(0, 160);
      if (typeof raw.githubToken === 'string') out.githubToken = raw.githubToken;
      if (typeof raw.autoResume === 'boolean') out.autoResume = raw.autoResume;
      if (typeof raw.runnerUrl === 'string') out.runnerUrl = raw.runnerUrl.trim().slice(0, 300);
    }
    if (out.provider !== 'demo' && out.provider !== 'custom' && !out.model) {
      out.model = PROVIDERS[out.provider].defaultModel || '';
    }
    return out;
  }

  function loadSettings() {
    return sanitizeBackupSettings(loadJSON(LS.settings, null));
  }

  function sanitizeAttachment(att) {
    if (!att || typeof att !== 'object') return null;
    if (att.kind !== 'image' && att.kind !== 'text' && att.kind !== 'pdf') return null;
    var out = {
      id: typeof att.id === 'string' && att.id ? att.id : uid(),
      kind: att.kind,
      name: typeof att.name === 'string' && att.name.trim() ? att.name.trim().slice(0, 200) : 'Attachment',
      mime: typeof att.mime === 'string' ? att.mime : '',
      size: typeof att.size === 'number' && att.size >= 0 ? att.size : 0
    };
    if (att.kind === 'image') {
      if (typeof att.dataUrl === 'string' && att.dataUrl.indexOf('data:image/') === 0) out.dataUrl = att.dataUrl;
    } else {
      if (typeof att.text === 'string') out.text = att.text;
      if (att.truncated === true) out.truncated = true;
      if (typeof att.extractError === 'string' && att.extractError) out.extractError = att.extractError;
    }
    return out;
  }

  function sanitizeChatMessages(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (msg) {
      return msg && (msg.role === 'user' || msg.role === 'assistant') && typeof msg.content === 'string';
    }).map(function (msg) {
      var clean = { id: msg.id || uid(), role: msg.role, content: msg.content };
      if (msg.meta && typeof msg.meta === 'object') clean.meta = msg.meta;
      if (msg.role === 'user' && Array.isArray(msg.attachments)) {
        var atts = [];
        msg.attachments.forEach(function (att) {
          var cleanAtt = sanitizeAttachment(att);
          if (cleanAtt) atts.push(cleanAtt);
        });
        if (atts.length) clean.attachments = atts;
      }
      return clean;
    });
  }

  function deriveChatTitle(text) {
    var s = String(text == null ? '' : text).replace(/[#*`>\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!s) return 'New chat';
    var words = s.split(' ');
    var title = words.slice(0, 6).join(' ');
    if (words.length > 6) title += '…';
    if (title.length > 60) title = title.slice(0, 59) + '…';
    return title.charAt(0).toUpperCase() + title.slice(1);
  }

  function makeConversation(title, titleAuto) {
    var now = Date.now();
    return {
      id: uid(),
      title: title || 'New chat',
      titleAuto: titleAuto === true,
      createdAt: now,
      updatedAt: now,
      messages: []
    };
  }

  function cleanTitle(value) {
    var s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    if (s.length > 60) s = s.slice(0, 60);
    return s || 'New chat';
  }

  function sanitizeChatStore(raw) {
    var out = {};
    MODE_ORDER.forEach(function (mode) {
      var box = { conversations: [], activeId: null };
      var rawMode = raw && typeof raw === 'object' ? raw[mode] : null;

      if (Array.isArray(rawMode)) {
        var legacyMessages = sanitizeChatMessages(rawMode);
        if (legacyMessages.length) {
          var firstUser = '';
          for (var i = 0; i < legacyMessages.length; i++) {
            if (legacyMessages[i].role === 'user') {
              firstUser = legacyMessages[i].content;
              break;
            }
          }
          var legacy = makeConversation(firstUser ? deriveChatTitle(firstUser) : 'Saved chat', false);
          legacy.messages = legacyMessages;
          legacy.updatedAt = Date.now();
          box.conversations.push(legacy);
          box.activeId = legacy.id;
        }
      } else if (rawMode && Array.isArray(rawMode.conversations)) {
        var seen = {};
        rawMode.conversations.forEach(function (c) {
          if (!c || typeof c !== 'object') return;
          var id = (typeof c.id === 'string' && c.id) ? c.id : uid();
          if (seen[id]) id = uid();
          seen[id] = true;
          var now = Date.now();
          box.conversations.push({
            id: id,
            title: cleanTitle(c.title),
            titleAuto: c.titleAuto === true,
            createdAt: typeof c.createdAt === 'number' ? c.createdAt : now,
            updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : now,
            messages: sanitizeChatMessages(c.messages)
          });
        });
        if (typeof rawMode.activeId === 'string') {
          for (var j = 0; j < box.conversations.length; j++) {
            if (box.conversations[j].id === rawMode.activeId) {
              box.activeId = rawMode.activeId;
              break;
            }
          }
        }
        if (!box.activeId && box.conversations.length) box.activeId = box.conversations[0].id;
      }
      out[mode] = box;
    });
    return out;
  }

  function loadChats() {
    return sanitizeChatStore(loadJSON(LS.chats, null));
  }

  function getActiveConversation(mode) {
    var box = state.chats[mode];
    if (!box) return null;
    for (var i = 0; i < box.conversations.length; i++) {
      if (box.conversations[i].id === box.activeId) return box.conversations[i];
    }
    return null;
  }

  function findConversation(mode, id) {
    var box = state.chats[mode];
    if (!box) return null;
    for (var i = 0; i < box.conversations.length; i++) {
      if (box.conversations[i].id === id) return box.conversations[i];
    }
    return null;
  }

  function ensureActiveConversation(mode) {
    var conv = getActiveConversation(mode);
    if (conv) return conv;
    var box = state.chats[mode];
    if (!box) {
      box = { conversations: [], activeId: null };
      state.chats[mode] = box;
    }
    conv = makeConversation('New chat', true);
    box.conversations.push(conv);
    box.activeId = conv.id;
    return conv;
  }

  function mostRecentConversationId(box) {
    var best = null;
    for (var i = 0; i < box.conversations.length; i++) {
      var c = box.conversations[i];
      if (!best || (c.updatedAt || 0) > (best.updatedAt || 0)) best = c;
    }
    return best ? best.id : null;
  }

  function normalizeDueDate(value) {
    if (typeof value !== 'string') return '';
    var s = value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    var parts = s.split('-');
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    var d = new Date(year, month - 1, day);
    if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return '';
    return s;
  }

  function normalizePriority(value) {
    return value === 'high' || value === 'low' || value === 'medium' ? value : 'medium';
  }

  function priorityLabel(value) {
    return value === 'high' ? 'High' : value === 'low' ? 'Low' : 'Medium';
  }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    if (m.length < 2) m = '0' + m;
    if (day.length < 2) day = '0' + day;
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function formatTaskDue(iso) {
    if (!iso) return '';
    var parts = iso.split('-');
    if (parts.length !== 3) return iso;
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return iso;
    var opts = { month: 'short', day: 'numeric' };
    if (d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
    try {
      return d.toLocaleDateString(undefined, opts);
    } catch (e) {
      return iso;
    }
  }

  function taskDueState(task, today) {
    if (!task || !task.dueDate) return '';
    if (task.dueDate < today) return 'overdue';
    if (task.dueDate === today) return 'today';
    return 'upcoming';
  }

  function taskDueBucket(task, today) {
    var stateName = taskDueState(task, today);
    if (stateName === 'overdue') return 0;
    if (stateName === 'today') return 1;
    if (stateName === 'upcoming') return 2;
    return 3;
  }

  function priorityRank(value) {
    if (value === 'high') return 0;
    if (value === 'low') return 2;
    return 1;
  }

  function sortTasksForDisplay(tasks, today) {
    var ref = today || todayISO();
    return tasks.slice().sort(function (a, b) {
      var aDone = !!a.done;
      var bDone = !!b.done;
      if (aDone !== bDone) return aDone ? 1 : -1;
      if (!aDone) {
        var ab = taskDueBucket(a, ref);
        var bb = taskDueBucket(b, ref);
        if (ab !== bb) return ab - bb;
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
        var ap = priorityRank(a.priority);
        var bp = priorityRank(b.priority);
        if (ap !== bp) return ap - bp;
      }
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
  }

  function sanitizeBackupTasks(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (t) {
      return t && typeof t.text === 'string' && t.text.trim();
    }).map(function (t) {
      return {
        id: typeof t.id === 'string' && t.id ? t.id : uid(),
        text: t.text,
        done: !!t.done,
        createdAt: typeof t.createdAt === 'number' ? t.createdAt : Date.now(),
        dueDate: normalizeDueDate(t.dueDate),
        priority: normalizePriority(t.priority),
        note: typeof t.note === 'string' ? t.note.trim().slice(0, 300) : ''
      };
    });
  }

  function loadTasks() {
    return sanitizeBackupTasks(loadJSON(LS.tasks, []));
  }

  function sanitizeBackupNotes(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (n) {
      return n && (typeof n.body === 'string' || typeof n.title === 'string');
    }).map(function (n) {
      return {
        id: typeof n.id === 'string' && n.id ? n.id : uid(),
        title: typeof n.title === 'string' ? n.title : '',
        body: typeof n.body === 'string' ? n.body : '',
        updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : Date.now()
      };
    });
  }

  function loadNotes() {
    return sanitizeBackupNotes(loadJSON(LS.notes, []));
  }

  function splitChoiceLines(value) {
    if (Array.isArray(value)) {
      return value.filter(function (x) { return typeof x === 'string' && x.trim(); }).map(function (x) { return x.trim().slice(0, 200); }).slice(0, 12);
    }
    if (typeof value !== 'string') return [];
    return value.split(/\r?\n+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 12);
  }

  function sanitizeBackupDecisions(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (d) {
      return d && typeof d.title === 'string' && d.title.trim();
    }).map(function (d) {
      return {
        id: typeof d.id === 'string' && d.id ? d.id : uid(),
        title: d.title.trim().slice(0, 160),
        options: splitChoiceLines(d.options),
        criteria: splitChoiceLines(d.criteria),
        createdAt: typeof d.createdAt === 'number' ? d.createdAt : Date.now(),
        updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : Date.now()
      };
    });
  }

  function loadDecisions() {
    return sanitizeBackupDecisions(loadJSON(LS.decisions, []));
  }

  function sanitizeBackupMemory(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (m) {
      return typeof m === 'string' && m.trim();
    }).map(function (m) {
      return m.trim().slice(0, 240);
    }).slice(0, 40);
  }

  function loadMemory() {
    return sanitizeBackupMemory(loadJSON(LS.memory, []));
  }

  function workspaceKindFor(path) {
    var ext = String(path || '').split('.').pop().toLowerCase();
    if (ext === 'md') return 'markdown';
    if (ext === 'txt') return 'text';
    if (ext === 'html') return 'html';
    return ext || 'text';
  }

  function sanitizeBackupWorkspace(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    var out = [];
    list.forEach(function (f) {
      if (!f || typeof f !== 'object') return;
      if (typeof f.path !== 'string' || f.path.length > 120 || !/^[a-z0-9][a-z0-9._-]{0,40}(\/[a-z0-9][a-z0-9._-]{0,40}){0,4}\.(md|txt|html|css|js|json|csv)$/i.test(f.path)) return;
      if (seen[f.path]) return;
      if (typeof f.content !== 'string' || !f.content.trim()) return;
      seen[f.path] = true;
      out.push({
        path: f.path,
        kind: workspaceKindFor(f.path),
        title: typeof f.title === 'string' && f.title.trim() ? f.title.trim().slice(0, 120) : f.path,
        content: f.content.slice(0, 40000),
        updatedAt: typeof f.updatedAt === 'number' ? f.updatedAt : Date.now()
      });
    });
    return out.slice(0, 40);
  }

  function loadWorkspace() {
    return sanitizeBackupWorkspace(loadJSON(LS.workspace, []));
  }

  function saveDecisions() {
    saveJSON(LS.decisions, state.decisions);
  }

  function saveMemory() {
    saveJSON(LS.memory, state.memory);
    if (memoryInput) memoryInput.value = (state.memory || []).join('\n');
  }

  var state = {
    mode: 'general',
    personalTab: 'assistant',
    settings: loadSettings(),
    chats: loadChats(),
    tasks: loadTasks(),
    notes: loadNotes(),
    decisions: loadDecisions(),
    memory: loadMemory(),
    workspace: loadWorkspace(),
    autoChoice: 'auto',
    autoLast: '',
    autoQueue: [],
    streaming: false,
    abortController: null,
    streamMode: null,
    live: null
  };

  /* ---------- DOM references ---------- */

  var messagesEl = $('messages');
  var emptyEl = $('emptyState');
  var chatSection = $('chatSection');
  var tasksSection = $('tasksSection');
  var notesSection = $('notesSection');
  var attachBtn = $('attachBtn');
  var fileInput = $('fileInput');
  var attachmentsBar = $('attachmentsBar');
  var voiceBar = $('voiceBar');
  var voiceTranscript = $('voiceTranscript');
  var micBtn = $('micBtn');
  var pendingAttachments = [];
  var voice = null;
  var editingDecisionId = null;
  var currentVideoBlob = null;
  var currentVideoUrl = '';
  var currentVideoExt = 'mp4';
  var videoRecording = false;
  var input = $('input');
  var sendBtn = $('sendBtn');
  var composer = $('composer');
  var modeTitle = $('modeTitle');
  var modeSubtitle = $('modeSubtitle');
  var docsBar = $('docsBar');
  var personalTabs = $('personalTabs');
  var providerSelect = $('providerSelect');
  var apiKeyInput = $('apiKeyInput');
  var toggleKeyBtn = $('toggleKeyBtn');
  var modelInput = $('modelInput');
  var keyHint = $('keyHint');
  var modelHint = $('modelHint');
  var keyField = $('keyField');
  var modelField = $('modelField');
  var settingsError = $('settingsError');
  var settingsModal = $('settingsModal');
  var previewModal = $('previewModal');
  var previewFrame = $('previewFrame');
  var previewTitle = $('previewTitle');
  var chatsModal = $('chatsModal');
  var chatsList = $('chatsList');
  var chatsSubtitle = $('chatsSubtitle');
  var autoBar = $('autoBar');
  var autoPathInfo = $('autoPathInfo');
  var autoPaths = $('autoPaths');
  var workspaceModal = $('workspaceModal');
  var workspaceList = $('workspaceList');
  var workspaceCount = $('workspaceCount');
  var helperArea = $('helperArea');
  var letterPanel = $('letterPanel');
  var decisionPanel = $('decisionPanel');
  var savedDecisions = $('savedDecisions');
  var videoReviewPanel = $('videoReviewPanel');
  var videoMakePanel = $('videoMakePanel');
  var videoPreviewBox = $('videoPreviewBox');
  var videoPreview = $('videoPreview');
  var videoNote = $('videoNote');
  var memoryInput = $('memoryInput');
  var clearMemoryBtn = $('clearMemoryBtn');
  var chatSearchInput = $('chatSearchInput');
  var clearChatSearchBtn = $('clearChatSearchBtn');
  var calendarMonthLabel = $('calendarMonthLabel');
  var calendarGrid = $('calendarGrid');
  var calendarDay = $('calendarDay');
  var backupFileInput = $('backupFileInput');
  var queueBar = $('queueBar');
  var queueText = $('queueText');
  var clearQueueBtn = $('clearQueueBtn');

  var editingNoteId = null;
  var editingTaskId = null;
  var taskViewMode = 'list';
  var calendarMonth = startOfMonth(new Date());
  var selectedCalendarDate = todayISO();
  var toastTimer = null;

  /* ---------- Toast ---------- */

  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove('show');
    }, 2400);
  }

  /* ---------- Modals ---------- */

  function openModal(el) {
    if (!el) return;
    el.hidden = false;
    try { document.body.classList.add('modal-open'); } catch (e) {}
  }

  function closeModal(el) {
    if (!el) return;
    el.hidden = true;
    if (el === previewModal && previewFrame) {
      try { previewFrame.srcdoc = 'about:blank'; } catch (e) {}
    }
    if (!document.querySelector('.modal:not([hidden])')) {
      try { document.body.classList.remove('modal-open'); } catch (e) {}
    }
  }

  function openPreview(html, title) {
    if (!previewFrame) return;
    previewTitle.textContent = title || 'Live preview';
    previewFrame.srcdoc = html || '';
    openModal(previewModal);
  }

  /* ---------- Clipboard ---------- */

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e2) {
      return false;
    }
  }

  /* ---------- Scrolling ---------- */

  function scrollToBottom(force) {
    if (!messagesEl) return;
    var near = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 180;
    if (force || near) {
      try { messagesEl.scrollTop = messagesEl.scrollHeight; } catch (e) {}
    }
  }

  /* ---------- Markdown code buttons ---------- */

  function attachCodeButtons(root) {
    if (!root) return;
    var blocks = root.querySelectorAll('.codeblock');
    for (var i = 0; i < blocks.length; i++) {
      (function (block) {
        var codeEl = block.querySelector('code');
        var code = codeEl ? codeEl.textContent : '';
        var copyBtn = block.querySelector('.copy-btn');
        if (copyBtn) {
          copyBtn.addEventListener('click', function () {
            copyText(code).then(function (ok) { toast(ok ? 'Copied to clipboard' : 'Could not copy'); });
          });
        }
        var prevBtn = block.querySelector('.preview-btn');
        if (prevBtn) {
          prevBtn.addEventListener('click', function () {
            openPreview(EX.ensureHtmlDoc(code), 'Code preview');
          });
        }
      })(blocks[i]);
    }
  }

  /* ---------- Export result handling ---------- */

  async function downloadResult(result) {
    try {
      var res = await result;
      if (res && res.message) toast(res.message);
      else if (res && res.toast) toast(res.toast);
      else if (res && res.ok) toast('Done');
    } catch (e) {
      toast((e && e.message) ? e.message : 'Export failed');
    }
  }

  function makeActionButton(label, cls, handler) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn small ' + cls;
    b.textContent = label;
    b.addEventListener('click', handler);
    return b;
  }

  /* ---------- Docs bubble rendering ---------- */

  function renderDocsBubble(bubble, msg) {
    var content = msg.content || '';
    var type = (msg.meta && msg.meta.docsType) || 'docx';
    var fallbackBase = type === 'pptx' ? 'bork-presentation' : (type === 'xlsx' ? 'bork-sheet' : 'bork-document');
    var base = EX.baseFromContent(content, type, fallbackBase);

    if (type === 'pptx') {
      var slides = EX.parseSlides(content);
      if (slides.length) {
        bubble.innerHTML = '<div class="docs-result">' + EX.slidesPreviewHtml(slides) + '<div class="actions"></div></div>';
        var actions1 = bubble.querySelector('.actions');
        actions1.appendChild(makeActionButton('Play slideshow', 'primary', function () {
          openPreview(EX.buildSlideshowHtml(slides), 'Animated slideshow');
        }));
        actions1.appendChild(makeActionButton('Download PowerPoint', 'ghost', function () {
          downloadResult(EX.exportPptx(content, base));
        }));
        actions1.appendChild(makeActionButton('Download slideshow HTML', 'ghost', function () {
          EX.downloadText(EX.buildSlideshowHtml(slides), base + '-slideshow.html', 'text/html;charset=utf-8');
          toast('Animated slideshow downloaded');
        }));
        actions1.appendChild(makeActionButton('Copy text', 'ghost', function () {
          copyText(content).then(function (ok) { toast(ok ? 'Copied' : 'Could not copy'); });
        }));
        return;
      }
    }

    if (type === 'xlsx') {
      var tableHtml = EX.csvPreviewHtml(content);
      if (tableHtml) {
        bubble.innerHTML = '<div class="docs-result">' + tableHtml + '<div class="actions"></div></div>';
        var actions2 = bubble.querySelector('.actions');
        actions2.appendChild(makeActionButton('Download Excel', 'primary', function () {
          downloadResult(EX.exportXlsx(content, base));
        }));
        actions2.appendChild(makeActionButton('Copy CSV', 'ghost', function () {
          copyText(EX.extractCsv(content)).then(function (ok) { toast(ok ? 'Copied CSV' : 'Could not copy'); });
        }));
        return;
      }
    }

    bubble.innerHTML = '<div class="md">' + MD.render(content) + '</div><div class="actions"></div>';
    attachCodeButtons(bubble);
    var actions = bubble.querySelector('.actions');
    if (type === 'pptx') {
      actions.appendChild(makeActionButton('Download PowerPoint', 'primary', function () {
        downloadResult(EX.exportPptx(content, base));
      }));
    } else if (type === 'xlsx') {
      actions.appendChild(makeActionButton('Download Excel', 'primary', function () {
        downloadResult(EX.exportXlsx(content, base));
      }));
    } else if (type === 'pdf') {
      actions.appendChild(makeActionButton('Print / Save PDF', 'primary', function () {
        downloadResult(EX.printPdf(content, base));
      }));
      actions.appendChild(makeActionButton('Download Word', 'ghost', function () {
        downloadResult(EX.exportDocx(content, base));
      }));
    } else {
      actions.appendChild(makeActionButton('Download Word', 'primary', function () {
        downloadResult(EX.exportDocx(content, base));
      }));
      actions.appendChild(makeActionButton('Print / Save PDF', 'ghost', function () {
        downloadResult(EX.printPdf(content, base));
      }));
    }
    actions.appendChild(makeActionButton('Copy text', 'ghost', function () {
      copyText(content).then(function (ok) { toast(ok ? 'Copied' : 'Could not copy'); });
    }));
  }

  /* ---------- Design bubble rendering ---------- */

  function designHtmlEqual(a, b) {
    function norm(value) {
      return String(value == null ? '' : value).replace(/^<!DOCTYPE html>\s*/i, '').trim();
    }
    return norm(a) === norm(b);
  }

  function previousDesignHtmlFor(msg, mode) {
    var conv = getActiveConversation(mode);
    if (!conv) return '';
    var prev = '';
    for (var i = 0; i < conv.messages.length; i++) {
      var m = conv.messages[i];
      if (m.id === msg.id) break;
      if (m.role !== 'assistant' || (m.meta && m.meta.error)) continue;
      var isDesign = mode === 'design' || (mode === 'auto' && m.meta && m.meta.autoPath === 'design');
      if (!isDesign) continue;
      var html = EX.extractDesignHtml(m.content || '');
      if (html) prev = html;
    }
    return prev;
  }

  function designEditorScript() {
    return `<script data-bork-editor="1">
(function () {
  var editing = false;
  var selected = null;
  function clearSelect() {
    if (selected) {
      try { selected.style.outline = ''; } catch (e) {}
    }
    selected = null;
  }
  function setEditing(on) {
    editing = !!on;
    try {
      document.body.contentEditable = editing ? 'true' : 'false';
      document.body.style.cursor = editing ? 'text' : '';
    } catch (e) {}
    if (!editing) clearSelect();
  }
  document.addEventListener('click', function (e) {
    if (!editing) return;
    var t = e.target;
    if (!t || t === document.body || t === document.documentElement) {
      clearSelect();
      try { parent.postMessage({ type: 'bork-design-selected', tag: 'page', text: '' }, '*'); } catch (err) {}
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (selected && selected !== t) {
      try { selected.style.outline = ''; } catch (err) {}
    }
    selected = t;
    try { selected.style.outline = '2px solid #ff7a45'; } catch (err) {}
    try {
      parent.postMessage({
        type: 'bork-design-selected',
        tag: t.tagName ? t.tagName.toLowerCase() : 'element',
        text: String(t.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 50)
      }, '*');
    } catch (err) {}
  }, true);
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type === 'bork-design-edit') {
      setEditing(d.on);
    } else if (d.type === 'bork-design-color') {
      var target = d.target === 'selection' && selected ? selected : null;
      if (target) {
        if (d.mode === 'text') target.style.color = d.color;
        else target.style.backgroundColor = d.color;
      } else if (d.mode === 'text') {
        document.documentElement.style.color = d.color;
      } else {
        document.body.style.backgroundColor = d.color;
        document.documentElement.style.backgroundColor = d.color;
      }
    } else if (d.type === 'bork-design-html') {
      var selOutline = selected ? selected.style.outline : '';
      if (selected) { try { selected.style.outline = ''; } catch (err) {} }
      var root = document.documentElement.cloneNode(true);
      var scripts = root.querySelectorAll('script[data-bork-editor]');
      for (var si = scripts.length - 1; si >= 0; si--) {
        if (scripts[si].parentNode) scripts[si].parentNode.removeChild(scripts[si]);
      }
      var cloneBody = root.querySelector('body');
      if (cloneBody) {
        cloneBody.removeAttribute('contenteditable');
        cloneBody.style.cursor = '';
        if (cloneBody.getAttribute('style') === '') cloneBody.removeAttribute('style');
      }
      var html = '<!DOCTYPE html>\\n' + root.outerHTML;
      if (selected && selOutline) { try { selected.style.outline = selOutline; } catch (err) {} }
      try { parent.postMessage({ type: 'bork-design-html', requestId: d.requestId, html: html }, '*'); } catch (err) {}
    }
  });
})();
<\/script>`;
  }

  function injectDesignEditor(doc) {
    var script = designEditorScript();
    if (/<\/body>/i.test(doc)) return doc.replace(/<\/body>/i, script + '</body>');
    if (/<\/html>/i.test(doc)) return doc.replace(/<\/html>/i, script + '</html>');
    return doc + script;
  }

  function requestDesignHtml(frame) {
    return new Promise(function (resolve, reject) {
      if (!frame || !frame.contentWindow) {
        reject(new Error('Preview is not ready'));
        return;
      }
      var id = uid();
      var done = false;
      var timer = null;
      function cleanup() {
        done = true;
        window.removeEventListener('message', onMsg);
        if (timer) clearTimeout(timer);
      }
      function onMsg(e) {
        if (done) return;
        var d = e.data || {};
        if (d.type === 'bork-design-html' && d.requestId === id) {
          cleanup();
          resolve(String(d.html || ''));
        }
      }
      timer = setTimeout(function () {
        if (!done) {
          cleanup();
          reject(new Error('Preview did not respond'));
        }
      }, 1400);
      window.addEventListener('message', onMsg);
      try {
        frame.contentWindow.postMessage({ type: 'bork-design-html', requestId: id }, '*');
      } catch (e) {
        cleanup();
        reject(e);
      }
    });
  }

  function renderDesignBubble(bubble, msg, previousHtml, mode) {
    var content = msg.content || '';
    var html = EX.extractDesignHtml(content);
    if (!html) {
      bubble.innerHTML = '<div class="md">' + MD.render(content) + '</div>';
      attachCodeButtons(bubble);
      return;
    }
    var doc = EX.ensureHtmlDoc(html);
    var base = EX.baseFromHtml(html, 'bork-design');
    var prevHtml = previousHtml || '';
    var canEdit = mode === 'design' || (mode === 'auto' && msg.meta && msg.meta.autoPath === 'design');
    var prevRow = prevHtml
      ? '<div class="design-revisions"><span class="design-revisions-label">Previous version</span><button type="button" class="btn small ghost" data-act="open-prev">Open</button><button type="button" class="btn small ghost" data-act="download-prev">Download</button></div>'
      : '';
    var editBar = canEdit
      ? '<div class="design-edit-bar" hidden>' +
        '<div class="design-edit-hint">Editing preview — click text to edit it directly, or select an element and choose a color. Done adds a new revision.</div>' +
        '<div class="design-edit-controls">' +
        '<label class="design-color-field">Text <input type="color" class="design-color-text" value="#111827" aria-label="Text color"></label>' +
        '<label class="design-color-field">Fill <input type="color" class="design-color-fill" value="#ffffff" aria-label="Background or fill color"></label>' +
        '<span class="design-selected" hidden></span>' +
        '<button type="button" class="btn small ghost" data-act="undo">Undo</button>' +
        '<button type="button" class="btn small ghost" data-act="redo">Redo</button>' +
        '<button type="button" class="btn small primary" data-act="done">Done editing</button>' +
        '<button type="button" class="btn small ghost" data-act="cancel-edit">Cancel</button>' +
        '</div>' +
        '</div>'
      : '';
    var editButton = canEdit
      ? '<button type="button" class="btn small ghost" data-act="edit">Edit preview</button>'
      : '';
    bubble.innerHTML =
      '<div class="design-card">' +
      '<div class="design-preview"><iframe sandbox="allow-scripts allow-modals allow-popups allow-forms" title="Design preview"></iframe></div>' +
      editBar +
      prevRow +
      '<div class="actions">' +
      '<button type="button" class="btn small primary" data-act="open">Open full preview</button>' +
      '<button type="button" class="btn small ghost" data-act="download">Download HTML</button>' +
      '<button type="button" class="btn small ghost" data-act="copy">Copy HTML</button>' +
      editButton +
      '</div>' +
      '<details class="design-code"><summary>View code</summary><pre><code></code></pre></details>' +
      '<p class="design-note">Live preview — generated by Bork.</p>' +
      '</div>';

    var frame = bubble.querySelector('iframe');
    if (frame) {
      frame.dataset.loaded = '0';
      frame.addEventListener('load', function () { frame.dataset.loaded = '1'; });
      frame.srcdoc = injectDesignEditor(doc);
    }
    var codeEl = bubble.querySelector('.design-code code');
    if (codeEl) codeEl.textContent = html;

    bubble.querySelector('[data-act="open"]').addEventListener('click', function () {
      openPreview(doc, 'Design preview');
    });
    bubble.querySelector('[data-act="download"]').addEventListener('click', function () {
      EX.downloadText(doc, base + '.html', 'text/html;charset=utf-8');
      toast('HTML file downloaded');
    });
    bubble.querySelector('[data-act="copy"]').addEventListener('click', function () {
      copyText(html).then(function (ok) { toast(ok ? 'Copied HTML' : 'Could not copy'); });
    });

    if (prevHtml) {
      var openPrev = bubble.querySelector('[data-act="open-prev"]');
      var downloadPrev = bubble.querySelector('[data-act="download-prev"]');
      if (openPrev) {
        openPrev.addEventListener('click', function () {
          openPreview(EX.ensureHtmlDoc(prevHtml), 'Previous version');
        });
      }
      if (downloadPrev) {
        downloadPrev.addEventListener('click', function () {
          var prevDoc = EX.ensureHtmlDoc(prevHtml);
          var prevBase = EX.baseFromHtml(prevHtml, base + '-previous');
          EX.downloadText(prevDoc, prevBase + '.html', 'text/html;charset=utf-8');
          toast('Previous version downloaded');
        });
      }
    }

    var editBtn = bubble.querySelector('[data-act="edit"]');
    var editBarEl = bubble.querySelector('.design-edit-bar');
    if (!canEdit || !editBtn || !editBarEl || !frame) return;

    var editing = false;
    var editHistory = [];
    var historyIndex = -1;
    var hasSelection = false;
    var frameListener = null;
    var selectedLabel = editBarEl.querySelector('.design-selected');
    var textColor = editBarEl.querySelector('.design-color-text');
    var fillColor = editBarEl.querySelector('.design-color-fill');
    var undoBtn = editBarEl.querySelector('[data-act="undo"]');
    var redoBtn = editBarEl.querySelector('[data-act="redo"]');
    var doneBtn = editBarEl.querySelector('[data-act="done"]');
    var cancelBtn = editBarEl.querySelector('[data-act="cancel-edit"]');

    function postFrame(data) {
      if (!frame || !frame.contentWindow) return;
      try { frame.contentWindow.postMessage(data, '*'); } catch (e) {}
    }

    function handleFrameMessage(e) {
      var d = e.data || {};
      if (!d || !d.type) return;
      if (d.type === 'bork-design-selected') {
        hasSelection = d.tag !== 'page';
        if (selectedLabel) {
          selectedLabel.hidden = false;
          selectedLabel.textContent = d.tag === 'page' ? 'Target: page' : 'Selected: ' + d.tag + (d.text ? ' — ' + d.text : '');
        }
      }
    }

    function sendEditMode(on) {
      postFrame({ type: 'bork-design-edit', on: !!on });
    }

    function snapshotCurrent() {
      return requestDesignHtml(frame).then(function (latest) {
        latest = EX.ensureHtmlDoc(latest);
        var current = editHistory[historyIndex] || '';
        if (!designHtmlEqual(latest, current)) {
          editHistory = editHistory.slice(0, historyIndex + 1);
          editHistory.push(latest);
          historyIndex = editHistory.length - 1;
          if (editHistory.length > 30) {
            editHistory.shift();
            historyIndex = editHistory.length - 1;
          }
        }
        return latest;
      }).catch(function () {
        return editHistory[historyIndex] || doc;
      });
    }

    function applyHistory(index) {
      var targetDoc = editHistory[index];
      if (!targetDoc) return;
      frame.dataset.loaded = '0';
      frame.addEventListener('load', function () {
        frame.dataset.loaded = '1';
        if (editing) sendEditMode(true);
      }, { once: true });
      frame.srcdoc = injectDesignEditor(targetDoc);
      hasSelection = false;
      if (selectedLabel) selectedLabel.hidden = true;
    }

    editBtn.addEventListener('click', function () {
      if (editing) return;
      if (frame.dataset.loaded !== '1') {
        frame.addEventListener('load', function () {
          frame.dataset.loaded = '1';
          editBtn.click();
        }, { once: true });
        return;
      }
      editing = true;
      editHistory = [EX.ensureHtmlDoc(html)];
      historyIndex = 0;
      hasSelection = false;
      editBarEl.hidden = false;
      editBtn.disabled = true;
      editBtn.textContent = 'Editing…';
      if (selectedLabel) selectedLabel.hidden = true;
      frameListener = handleFrameMessage;
      window.addEventListener('message', frameListener);
      sendEditMode(true);
      toast('Editing preview — change text or pick a color');
    });

    if (textColor) {
      textColor.addEventListener('input', function () {
        if (!editing) return;
        postFrame({ type: 'bork-design-color', mode: 'text', color: textColor.value, target: hasSelection ? 'selection' : 'page' });
      });
    }
    if (fillColor) {
      fillColor.addEventListener('input', function () {
        if (!editing) return;
        postFrame({ type: 'bork-design-color', mode: 'fill', color: fillColor.value, target: hasSelection ? 'selection' : 'page' });
      });
    }

    if (undoBtn) {
      undoBtn.addEventListener('click', async function () {
        if (!editing) return;
        await snapshotCurrent();
        if (historyIndex > 0) {
          historyIndex -= 1;
          applyHistory(historyIndex);
        }
      });
    }
    if (redoBtn) {
      redoBtn.addEventListener('click', function () {
        if (!editing) return;
        if (historyIndex < editHistory.length - 1) {
          historyIndex += 1;
          applyHistory(historyIndex);
        }
      });
    }

    async function finishEditing(save) {
      if (!editing) return;
      var latest = save ? await snapshotCurrent() : (editHistory[historyIndex] || doc);
      editing = false;
      if (frameListener) {
        window.removeEventListener('message', frameListener);
        frameListener = null;
      }
      sendEditMode(false);
      editBarEl.hidden = true;
      editBtn.disabled = false;
      editBtn.textContent = 'Edit preview';
      if (selectedLabel) selectedLabel.hidden = true;
      hasSelection = false;

      var originalDoc = EX.ensureHtmlDoc(html);
      if (!save || designHtmlEqual(latest, originalDoc)) {
        frame.dataset.loaded = '0';
        frame.addEventListener('load', function () { frame.dataset.loaded = '1'; }, { once: true });
        frame.srcdoc = injectDesignEditor(originalDoc);
        if (save) toast('No changes made');
        return;
      }

      var conv = getActiveConversation(state.mode);
      if (!conv) return;
      var newMsg = { id: uid(), role: 'assistant', content: latest, meta: { designEdit: true } };
      if (state.mode === 'auto') {
        newMsg.meta.autoPath = (msg.meta && msg.meta.autoPath) || 'design';
      }
      conv.messages.push(newMsg);
      conv.updatedAt = Date.now();
      saveChats();
      renderMessages();
      toast('Design updated');
    }

    if (doneBtn) {
      doneBtn.addEventListener('click', function () { finishEditing(true); });
    }
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () { finishEditing(false); });
    }
  }

  /* ---------- Message elements ---------- */

  function renderUserBubble(bubble, msg, mode) {
    bubble.textContent = '';
    if (mode === 'auto' && msg.meta && msg.meta.autoPath) {
      var pathTag = document.createElement('div');
      pathTag.className = 'auto-used';
      pathTag.textContent = 'Auto → ' + pathLabel(msg.meta.autoPath);
      bubble.appendChild(pathTag);
    }
    var text = msg.content || '';
    if (text) {
      var textEl = document.createElement('div');
      textEl.className = 'user-text';
      textEl.textContent = text;
      bubble.appendChild(textEl);
    }
    if (msg.attachments && msg.attachments.length) {
      var wrap = document.createElement('div');
      wrap.className = 'msg-atts';
      msg.attachments.forEach(function (att) {
        if (att.kind === 'image' && att.dataUrl) {
          var img = document.createElement('img');
          img.className = 'msg-image';
          img.alt = att.name || 'Attached image';
          img.loading = 'lazy';
          img.decoding = 'async';
          img.src = att.dataUrl;
          wrap.appendChild(img);
        } else {
          var row = document.createElement('div');
          row.className = 'msg-file';
          var kind = document.createElement('span');
          kind.className = 'msg-file-kind';
          kind.textContent = att.kind === 'pdf' ? 'PDF' : att.kind === 'image' ? 'Image' : 'Text';
          var name = document.createElement('span');
          name.className = 'msg-file-name';
          name.textContent = att.name || 'Attachment';
          row.appendChild(kind);
          row.appendChild(name);
          wrap.appendChild(row);
        }
      });
      bubble.appendChild(wrap);
    }
  }

  function buildMessageEl(msg, mode) {
    var el = document.createElement('div');
    var isError = !!(msg.meta && msg.meta.error);
    el.className = 'msg ' + msg.role + (isError ? ' error' : '');
    if (msg.id) el.dataset.msgId = msg.id;

    var avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = msg.role === 'user' ? 'Y' : 'B';

    var bubble = document.createElement('div');
    bubble.className = 'bubble';

    el.appendChild(avatar);
    el.appendChild(bubble);

    if (msg.role === 'user') {
      renderUserBubble(bubble, msg, mode);
    } else if (msg.meta && msg.meta.agentRun) {
      renderAgentBubble(bubble, msg, mode);
    } else if (isError) {
      bubble.innerHTML = '<div class="err-title">Couldn\'t get a reply</div><div class="err-text"></div>';
      bubble.querySelector('.err-text').textContent = msg.content || '';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small ghost';
      btn.textContent = 'Open settings';
      btn.addEventListener('click', openSettings);
      bubble.appendChild(btn);
    } else if (mode === 'docs' || mode === 'letter') {
      renderDocsBubble(bubble, msg);
    } else if (mode === 'design') {
      renderDesignBubble(bubble, msg, previousDesignHtmlFor(msg, mode), mode);
    } else if (mode === 'auto' && msg.meta && msg.meta.docsType) {
      renderDocsBubble(bubble, msg);
    } else if (mode === 'auto' && msg.meta && msg.meta.autoPath === 'design') {
      renderDesignBubble(bubble, msg, previousDesignHtmlFor(msg, mode), mode);
    } else {
      bubble.innerHTML = '<div class="md">' + MD.render(msg.content || '') + '</div>';
      attachCodeButtons(bubble);
    }
    return el;
  }

  function buildStreamingEl(text) {
    var el = document.createElement('div');
    el.className = 'msg assistant streaming';
    el.innerHTML = '<div class="avatar">B</div><div class="bubble"></div>';
    var bubble = el.querySelector('.bubble');
    if (text) {
      bubble.innerHTML = '<div class="stream-text"></div>';
      bubble.querySelector('.stream-text').textContent = text;
    } else {
      bubble.innerHTML = '<span class="dots"><i></i><i></i><i></i></span>';
    }
    return el;
  }

  function updateLiveBubble() {
    if (!state.live) return;
    if (state.mode !== state.live.mode) return;
    var active = getActiveConversation(state.mode);
    if (!active || active.id !== state.live.convId) return;
    var el = messagesEl.querySelector('.msg.streaming');
    if (!el) return;
    var bubble = el.querySelector('.bubble');
    if (!bubble) return;
    if (!state.live.text) {
      bubble.innerHTML = '<span class="dots"><i></i><i></i><i></i></span>';
      return;
    }
    var st = bubble.querySelector('.stream-text');
    if (!st) {
      bubble.innerHTML = '<div class="stream-text"></div>';
      st = bubble.querySelector('.stream-text');
    }
    st.textContent = state.live.text;
  }

  /* ---------- Agent run UI ---------- */

  function agentPathLabel(path) {
    if (path === 'workspace') return 'Workspace';
    return pathLabel(path || 'general');
  }

  function agentStatusLabel(run) {
    if (!run) return '';
    if (run.status === 'running') {
      if (run.phase === 'plan') return 'Planning…';
      if (run.phase === 'steps') {
        var step = run.steps && run.steps[run.stepIndex];
        return step ? ('Step ' + (run.stepIndex + 1) + ' of ' + run.steps.length + ' — ' + step.title) : 'Working…';
      }
      if (run.phase === 'final' || run.phase === 'answer') return 'Writing answer…';
      if (run.phase === 'verify') return 'Checking work…';
      if (run.phase === 'revise') return 'Revising…';
      return 'Working…';
    }
    if (run.status === 'paused') return run.budgetNote ? 'Paused — budget reached' : 'Paused';
    if (run.status === 'awaiting_input') return 'Needs your input';
    if (run.status === 'awaiting_approval') return 'Needs your approval';
    if (run.status === 'interrupted') return 'Interrupted';
    if (run.status === 'stopped') return 'Stopped';
    if (run.status === 'partial' || run.status === 'failed') return 'Needs attention';
    if (run.status === 'done') {
      var v = run.verification;
      if (!v) return 'Finished';
      if (v.verdict === 'unverified') return 'Checked locally · unverified';
      var unchecked = (v.criteria || []).filter(function (c) { return c.status === 'unverified'; }).length;
      var failed = (v.criteria || []).filter(function (c) { return c.status === 'fail'; }).length;
      if (failed) return 'Needs attention';
      return unchecked ? ('Verified · ' + unchecked + ' unchecked') : 'Verified';
    }
    return run.status || '';
  }

  function agentStatusKind(run) {
    if (!run) return 'running';
    if (run.status === 'done') {
      var v = run.verification;
      if (v && (v.verdict === 'fail' || (v.criteria || []).some(function (c) { return c.status === 'fail'; }))) return 'fail';
      if (v && v.verdict === 'unverified') return 'warn';
      return 'ok';
    }
    if (run.status === 'partial' || run.status === 'failed') return 'fail';
    if (run.status === 'paused' || run.status === 'interrupted' || run.status === 'awaiting_input' || run.status === 'awaiting_approval' || run.status === 'stopped') return 'warn';
    return 'running';
  }

  function agentStepSymbol(status) {
    if (status === 'done') return '✓';
    if (status === 'running') return '●';
    if (status === 'failed') return '✕';
    return '○';
  }

  function makeAgentButton(label, cls, handler) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn small ' + cls;
    btn.textContent = label;
    btn.addEventListener('click', handler);
    return btn;
  }

  function buildAgentCard(msg) {
    var run = msg.meta.agentRun;
    var card = document.createElement('div');
    card.className = 'agent-card ' + agentStatusKind(run);

    var head = document.createElement('div');
    head.className = 'agent-head';
    var mark = document.createElement('div');
    mark.className = 'agent-mark';
    mark.textContent = 'B';
    var titleWrap = document.createElement('div');
    titleWrap.className = 'agent-title-wrap';
    var title = document.createElement('div');
    title.className = 'agent-title';
    title.textContent = 'Bork Agent';
    var badges = document.createElement('div');
    badges.className = 'agent-badges';
    function addBadge(text, cls) {
      var b = document.createElement('span');
      b.className = 'agent-badge' + (cls ? ' ' + cls : '');
      b.textContent = text;
      badges.appendChild(b);
    }
    addBadge(run.horizon === 'long' ? 'Long task' : 'Quick task', run.horizon === 'long' ? 'long' : 'quick');
    if (run.isDemo) addBadge('Demo', 'demo');
    addBadge(agentPathLabel(run.path), 'path');
    titleWrap.appendChild(title);
    titleWrap.appendChild(badges);
    var statusEl = document.createElement('div');
    statusEl.className = 'agent-status';
    statusEl.textContent = agentStatusLabel(run);
    head.appendChild(mark);
    head.appendChild(titleWrap);
    head.appendChild(statusEl);
    card.appendChild(head);

    if (run.goal) {
      var goal = document.createElement('p');
      goal.className = 'agent-goal';
      goal.textContent = run.goal;
      card.appendChild(goal);
    }

    if (run.usage && (run.usage.calls || 0) > 0) {
      var usageEl = document.createElement('div');
      usageEl.className = 'agent-usage';
      var u = run.usage;
      var inPrice = Number(state.settings.inputPrice) || 0;
      var outPrice = Number(state.settings.outputPrice) || 0;
      var cachedPrice = Number(state.settings.cachedPrice) || 0;
      var cached = Math.min(u.promptTokens || 0, u.cachedTokens || 0);
      var fresh = Math.max(0, (u.promptTokens || 0) - cached);
      var cost = (fresh / 1000000) * inPrice + (cached / 1000000) * (cachedPrice || inPrice) + ((u.completionTokens || 0) / 1000000) * outPrice;
      var fmtNum = function (n) {
        try { return Number(n || 0).toLocaleString(); } catch (e) { return String(n || 0); }
      };
      var bits = ['Tokens: ' + fmtNum(u.totalTokens) + ' (' + fmtNum(u.promptTokens) + ' in / ' + fmtNum(u.completionTokens) + ' out)'];
      if (u.cachedTokens) bits.push('cached ' + fmtNum(u.cachedTokens));
      if (u.calls) bits.push(u.calls + (u.calls === 1 ? ' call' : ' calls'));
      if (u.approximate || u.demo) bits.push(u.demo ? 'demo est.' : 'est.');
      if (cost > 0) bits.push('~$' + cost.toFixed(cost < 0.01 ? 4 : 3));
      usageEl.textContent = bits.join(' · ');
      card.appendChild(usageEl);
    }

    if (run.steps && run.steps.length) {
      var stepsWrap = document.createElement('div');
      stepsWrap.className = 'agent-steps';
      run.steps.forEach(function (step, idx) {
        var row = document.createElement('div');
        row.className = 'agent-step ' + (step.status || 'pending');
        var icon = document.createElement('span');
        icon.className = 'agent-step-icon';
        icon.textContent = agentStepSymbol(step.status);
        var body = document.createElement('div');
        body.className = 'agent-step-body';
        var st = document.createElement('div');
        st.className = 'agent-step-title';
        st.textContent = (idx + 1) + '. ' + step.title;
        body.appendChild(st);
        if (step.summary) {
          var sum = document.createElement('div');
          sum.className = 'agent-step-summary';
          sum.textContent = step.summary;
          body.appendChild(sum);
        } else if (step.doneWhen && step.status !== 'done' && step.status !== 'failed') {
          var dw = document.createElement('div');
          dw.className = 'agent-step-done';
          dw.textContent = 'Done when: ' + step.doneWhen;
          body.appendChild(dw);
        }
        row.appendChild(icon);
        row.appendChild(body);
        stepsWrap.appendChild(row);
      });
      card.appendChild(stepsWrap);
    }

    if (run.log && run.log.length) {
      var logWrap = document.createElement('div');
      logWrap.className = 'agent-activity';
      var logHead = document.createElement('div');
      logHead.className = 'agent-section-title';
      logHead.textContent = 'Activity';
      logWrap.appendChild(logHead);
      var logList = document.createElement('div');
      logList.className = 'agent-log';
      run.log.slice(-30).forEach(function (entry) {
        var row = document.createElement('div');
        row.className = 'agent-log-row' + (entry.ok ? '' : ' failed') + (entry.undone ? ' undone' : '');
        var ico = document.createElement('span');
        ico.className = 'agent-log-icon';
        ico.textContent = entry.undone ? '↺' : (entry.ok ? '✓' : '✕');
        var text = document.createElement('div');
        text.className = 'agent-log-text';
        var lab = document.createElement('span');
        lab.className = 'agent-log-label';
        lab.textContent = entry.label || entry.tool;
        var det = document.createElement('span');
        det.className = 'agent-log-detail';
        det.textContent = entry.detail || '';
        text.appendChild(lab);
        if (entry.detail) text.appendChild(det);
        row.appendChild(ico);
        row.appendChild(text);
        if (entry.undoable && !entry.undone) {
          var undoBtn = document.createElement('button');
          undoBtn.type = 'button';
          undoBtn.className = 'agent-undo-btn';
          undoBtn.textContent = 'Undo';
          undoBtn.addEventListener('click', function () {
            handleAgentAction('undo', msg.id, entry.id);
          });
          row.appendChild(undoBtn);
        }
        logList.appendChild(row);
      });
      logWrap.appendChild(logList);
      if (run.undoStack && run.undoStack.length) {
        logWrap.appendChild(makeAgentButton('Undo all', 'ghost agent-undo-all', function () {
          handleAgentAction('undoAll', msg.id);
        }));
      }
      card.appendChild(logWrap);
    }

    if (run.verification) {
      var v = run.verification;
      var vbox = document.createElement('div');
      var uncheckedCount = (v.criteria || []).filter(function (c) { return c.status === 'unverified'; }).length;
      var failCount = (v.criteria || []).filter(function (c) { return c.status === 'fail'; }).length;
      vbox.className = 'agent-verify ' + (v.verdict === 'pass' && !failCount ? (uncheckedCount ? 'warn' : 'ok') : (v.verdict === 'unverified' ? 'warn' : 'fail'));
      var vhead = document.createElement('div');
      vhead.className = 'agent-verify-head';
      var vlabel;
      if (v.verdict === 'pass' && !failCount) vlabel = uncheckedCount ? ('Verified · ' + uncheckedCount + ' unchecked') : 'Verified';
      else if (v.verdict === 'unverified') vlabel = 'Checked locally · unverified';
      else vlabel = 'Needs attention';
      vhead.textContent = 'Verification · ' + vlabel;
      vbox.appendChild(vhead);
      if (v.note) {
        var vnote = document.createElement('div');
        vnote.className = 'agent-verify-note';
        vnote.textContent = v.note;
        vbox.appendChild(vnote);
      }
      if (v.criteria && v.criteria.length) {
        var critWrap = document.createElement('div');
        critWrap.className = 'agent-criteria';
        v.criteria.forEach(function (c) {
          var crow = document.createElement('div');
          crow.className = 'agent-criterion ' + (c.status || 'unverified');
          var cico = document.createElement('span');
          cico.className = 'agent-criterion-icon';
          cico.textContent = c.status === 'pass' ? '✓' : (c.status === 'fail' ? '✕' : '?');
          var cbody = document.createElement('div');
          cbody.className = 'agent-criterion-body';
          var ctext = document.createElement('div');
          ctext.className = 'agent-criterion-text';
          ctext.textContent = c.text || '';
          var cev = document.createElement('div');
          cev.className = 'agent-criterion-evidence';
          cev.textContent = c.evidence || '';
          cbody.appendChild(ctext);
          if (c.evidence) cbody.appendChild(cev);
          crow.appendChild(cico);
          crow.appendChild(cbody);
          critWrap.appendChild(crow);
        });
        vbox.appendChild(critWrap);
      }
      if (v.issues && v.issues.length) {
        var issuesWrap = document.createElement('div');
        issuesWrap.className = 'agent-issues';
        var issuesTitle = document.createElement('div');
        issuesTitle.className = 'agent-issues-title';
        issuesTitle.textContent = 'Issues';
        issuesWrap.appendChild(issuesTitle);
        v.issues.forEach(function (issue) {
          var item = document.createElement('div');
          item.className = 'agent-issue';
          item.textContent = '• ' + issue;
          issuesWrap.appendChild(item);
        });
        vbox.appendChild(issuesWrap);
      }
      card.appendChild(vbox);
    }

    if (run.budgetNote) {
      var budget = document.createElement('div');
      budget.className = 'agent-budget-note';
      budget.textContent = run.budgetNote;
      card.appendChild(budget);
    }

    if (run.error) {
      var errEl = document.createElement('div');
      errEl.className = 'agent-error';
      errEl.textContent = run.error;
      card.appendChild(errEl);
    }

    if (run.pending && run.pending.type === 'approval') {
      var pApproval = document.createElement('div');
      pApproval.className = 'agent-pending';
      var pText = document.createElement('div');
      pText.className = 'agent-pending-text';
      pText.textContent = run.pending.label || 'Confirm this action?';
      pApproval.appendChild(pText);
      if (run.pending.diff && Array.isArray(run.pending.diff.lines)) {
        if (run.pending.diff.isNew) {
          var newNote = document.createElement('div');
          newNote.className = 'agent-diff-note';
          newNote.textContent = 'New file in Workspace — review the diff before it is written.';
          pApproval.appendChild(newNote);
        }
        var diffBox = document.createElement('pre');
        diffBox.className = 'agent-diff';
        diffBox.setAttribute('aria-label', 'Diff for ' + (run.pending.diff.path || 'workspace file'));
        run.pending.diff.lines.forEach(function (line) {
          var row = document.createElement('span');
          var ch = line.charAt(0);
          row.className = 'agent-diff-line' + (ch === '+' ? ' add' : ch === '-' ? ' del' : (ch === ' ' ? ' ctx' : ' meta'));
          row.textContent = line || ' ';
          diffBox.appendChild(row);
        });
        pApproval.appendChild(diffBox);
        if (run.pending.diff.truncated) {
          var truncNote = document.createElement('div');
          truncNote.className = 'agent-diff-note';
          truncNote.textContent = 'Large diff — the card shows part of it; the whole file is applied if you tap Apply.';
          pApproval.appendChild(truncNote);
        }
      }
      var pActions = document.createElement('div');
      pActions.className = 'agent-pending-actions';
      pActions.appendChild(makeAgentButton(run.pending.confirmLabel || 'Confirm', 'primary', function () {
        handleAgentAction('approve', msg.id, true);
      }));
      pActions.appendChild(makeAgentButton(run.pending.rejectLabel || 'Skip', 'ghost', function () {
        handleAgentAction('approve', msg.id, false);
      }));
      pApproval.appendChild(pActions);
      card.appendChild(pApproval);
    }

    if (run.pending && run.pending.type === 'question') {
      var pQuestion = document.createElement('div');
      pQuestion.className = 'agent-pending';
      var qText = document.createElement('div');
      qText.className = 'agent-pending-text';
      qText.textContent = run.pending.question || 'Can you clarify?';
      pQuestion.appendChild(qText);
      var ansWrap = document.createElement('div');
      ansWrap.className = 'agent-answer';
      var ansInput = document.createElement('input');
      ansInput.type = 'text';
      ansInput.className = 'agent-answer-input';
      ansInput.placeholder = 'Type your answer…';
      ansInput.setAttribute('aria-label', 'Answer Bork');
      ansInput.setAttribute('autocomplete', 'off');
      var sendAns = makeAgentButton('Send', 'primary', function () {
        var val = ansInput.value.trim();
        if (!val) {
          toast('Type an answer first');
          try { ansInput.focus(); } catch (e) {}
          return;
        }
        handleAgentAction('answer', msg.id, val);
      });
      ansInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          sendAns.click();
        }
      });
      if (run.pending.choices && run.pending.choices.length) {
        var choiceRow = document.createElement('div');
        choiceRow.className = 'agent-choices';
        run.pending.choices.forEach(function (choice) {
          choiceRow.appendChild(makeAgentButton(choice, 'ghost', function () {
            handleAgentAction('answer', msg.id, choice);
          }));
        });
        pQuestion.appendChild(choiceRow);
      }
      ansWrap.appendChild(ansInput);
      ansWrap.appendChild(sendAns);
      pQuestion.appendChild(ansWrap);
      card.appendChild(pQuestion);
    }

    var controls = document.createElement('div');
    controls.className = 'agent-controls';
    if (run.status === 'running') {
      controls.appendChild(makeAgentButton('Pause', 'ghost', function () {
        handleAgentAction('pause', msg.id);
      }));
      controls.appendChild(makeAgentButton('Stop', 'ghost', function () {
        handleAgentAction('stop', msg.id);
      }));
    }
    if (run.status === 'paused' || run.status === 'interrupted') {
      controls.appendChild(makeAgentButton(run.budgetNote ? 'Continue' : 'Resume', 'primary', function () {
        handleAgentAction('resume', msg.id);
      }));
    }
    if (run.status === 'failed' || run.status === 'partial' || run.status === 'stopped') {
      controls.appendChild(makeAgentButton('Retry', 'primary', function () {
        handleAgentAction('retry', msg.id);
      }));
    }
    if (run.artifacts && run.artifacts.length) {
      controls.appendChild(makeAgentButton('Open workspace', 'ghost', function () {
        handleAgentAction('workspace', msg.id);
      }));
    }
    if (controls.childNodes.length) card.appendChild(controls);

    return card;
  }

  function renderAgentBubble(bubble, msg, mode) {
    bubble.textContent = '';
    bubble.appendChild(buildAgentCard(msg));
    if (msg.content && msg.content.trim()) {
      var finalWrap = document.createElement('div');
      finalWrap.className = 'agent-final';
      bubble.appendChild(finalWrap);
      renderAgentFinal(finalWrap, msg, mode);
    }
  }

  function renderAgentFinal(container, msg, mode) {
    var run = msg.meta.agentRun || {};
    var path = (msg.meta && msg.meta.autoPath) || run.path || 'general';
    var finalMsg = { id: msg.id, role: 'assistant', content: msg.content || '', meta: msg.meta || {} };
    if (path === 'design') {
      renderDesignBubble(container, finalMsg, previousDesignHtmlFor(finalMsg, 'auto'), 'auto');
      return;
    }
    if (path === 'docs' || path === 'letter') {
      renderDocsBubble(container, finalMsg);
      return;
    }
    container.innerHTML = '<div class="md">' + MD.render(msg.content || '') + '</div>';
    attachCodeButtons(container);
  }

  function locateAgentMessage(msgId) {
    for (var m = 0; m < MODE_ORDER.length; m++) {
      var mode = MODE_ORDER[m];
      var box = state.chats[mode];
      if (!box || !Array.isArray(box.conversations)) continue;
      for (var c = 0; c < box.conversations.length; c++) {
        var conv = box.conversations[c];
        var list = conv && conv.messages ? conv.messages : [];
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].id === msgId) return { msg: list[i], conv: conv, mode: mode };
        }
      }
    }
    return null;
  }

  function findAgentMessage(msgId) {
    var loc = locateAgentMessage(msgId);
    return loc ? loc.msg : null;
  }

  function refreshAgentMessage(msg) {
    if (!msg) return;
    var active = getActiveConversation(state.mode);
    if (!active || !Array.isArray(active.messages)) return;
    var inActive = false;
    for (var i = 0; i < active.messages.length; i++) {
      if (active.messages[i] && active.messages[i].id === msg.id) { inActive = true; break; }
    }
    if (!inActive) return;
    var sel = '.msg[data-msg-id="' + String(msg.id).replace(/"/g, '\\"') + '"]';
    var node = messagesEl ? messagesEl.querySelector(sel) : null;
    if (!node) {
      renderMessages();
      return;
    }
    var fresh = buildMessageEl(msg, state.mode);
    node.replaceWith(fresh);
    scrollToBottom(false);
  }

  function fallbackOptionForSettings(s) {
    if (!s || !s.fallbackProvider || !PROVIDERS[s.fallbackProvider]) return null;
    return {
      provider: s.fallbackProvider,
      apiKey: s.fallbackApiKey || '',
      model: s.fallbackModel || PROVIDERS[s.fallbackProvider].defaultModel || ''
    };
  }

  function queueAutoMessage(text, attachments) {
    var t = String(text == null ? '' : text).trim();
    var atts = Array.isArray(attachments) ? attachments.slice() : [];
    if (!t && !atts.length) return false;
    state.autoQueue.push({ text: t, attachments: atts });
    updateQueueBar();
    return true;
  }

  function updateQueueBar() {
    if (!queueBar || !queueText) return;
    var count = state.autoQueue.length;
    queueBar.hidden = count === 0;
    if (count) queueText.textContent = count + (count === 1 ? ' message' : ' messages') + ' queued — press Enter while Bork runs to add more';
  }

  function flushAutoQueue() {
    if (!state.autoQueue.length || state.streaming || (state.mode !== 'auto' && state.mode !== 'code')) return;
    var next = state.autoQueue.shift();
    updateQueueBar();
    if (!next) return;
    setTimeout(function () {
      if ((state.mode === 'auto' || state.mode === 'code') && !state.streaming) sendMessage(next.text, next.attachments);
    }, 80);
  }

  function applyAgentRunUpdate(msgId, run) {
    var loc = locateAgentMessage(msgId);
    if (!loc) return;
    var conv = loc.conv;
    var msg = loc.msg;
    msg.meta = msg.meta || {};
    msg.meta.agentRun = run;
    if (run.path) {
      msg.meta.autoPath = run.path;
      if (run.path === 'docs' || run.path === 'letter') msg.meta.docsType = 'docx';
      if (loc.mode === 'auto') {
        state.autoLast = run.path;
        updateAutoBar();
      }
    }
    if (run.finalDraft) msg.content = run.finalDraft;
    conv.updatedAt = Date.now();
    saveChats();
    refreshAgentMessage(msg);
  }

  async function sendAgentMessage(text, attachments, mode) {
    if (!window.BorkAgent) {
      toast('Agent is not available');
      return;
    }
    mode = mode === 'code' ? 'code' : 'auto';
    var conv = ensureActiveConversation(mode);
    var convId = conv.id;
    var userMsg = { id: uid(), role: 'user', content: text };
    if (attachments && attachments.length) userMsg.attachments = attachments;
    if (mode === 'code') userMsg.meta = { autoPath: 'code' };
    conv.messages.push(userMsg);
    if (conv.titleAuto) {
      conv.title = deriveChatTitle(text || (attachments && attachments[0] && attachments[0].name) || '');
      conv.titleAuto = false;
    }
    var placeholder = {
      id: uid(),
      role: 'assistant',
      content: '',
      meta: {
        autoPath: mode === 'code' ? 'code' : (state.autoChoice && state.autoChoice !== 'auto' ? state.autoChoice : 'general'),
        agentRun: null
      }
    };
    conv.messages.push(placeholder);
    conv.updatedAt = Date.now();
    saveChats();

    state.streaming = true;
    state.streamMode = mode;
    state.live = { mode: mode, convId: convId, text: '', agent: true, msgId: placeholder.id };
    state.abortController = new AbortController();
    updateComposerState();
    renderMessages();

    var opts = {
      userMessageId: userMsg.id,
      convId: convId,
      convMode: mode,
      text: text,
      attachments: attachments || [],
      autoChoice: mode === 'code' ? 'code' : state.autoChoice,
      fallback: fallbackOptionForSettings(state.settings),
      signal: state.abortController.signal,
      onUpdate: function (run) { applyAgentRunUpdate(placeholder.id, run); }
    };
    try {
      await window.BorkAgent.start(opts);
    } catch (err) {
      placeholder.meta = placeholder.meta || {};
      if (!placeholder.meta.agentRun) {
        placeholder.meta.agentRun = {
          id: 'run-error', status: 'failed', phase: 'plan', horizon: 'short', kind: 'task', path: 'general',
          goal: '', acceptance: [], steps: [], stepIndex: 0, log: [], observations: [], verification: null,
          artifacts: [], undoStack: [], pending: null, error: (err && err.message) ? err.message : 'Something went wrong.',
          budgetNote: '', isDemo: false, finalDraft: ''
        };
      } else {
        placeholder.meta.agentRun.status = 'failed';
        placeholder.meta.agentRun.error = (err && err.message) ? err.message : 'Something went wrong.';
      }
      applyAgentRunUpdate(placeholder.id, placeholder.meta.agentRun);
    } finally {
      if (state.live && state.live.agent && state.live.msgId === placeholder.id) {
        state.streaming = false;
        state.live = null;
        state.streamMode = null;
        state.abortController = null;
      }
      updateComposerState();
      refreshAgentMessage(placeholder);
      if (chatsModal && !chatsModal.hidden) renderChatsList();
      var endRun = placeholder.meta && placeholder.meta.agentRun;
      var endStatus = endRun && endRun.status;
      if (endStatus === 'done' || endStatus === 'partial' || endStatus === 'failed' || endStatus === 'stopped') {
        flushAutoQueue();
      }
    }
  }

  async function resumeAgentMessage(msg) {
    if (!msg || !msg.meta || !msg.meta.agentRun) return;
    if (!window.BorkAgent) return;
    if (state.streaming) {
      toast('Wait for the current reply to finish');
      return;
    }
    var run = msg.meta.agentRun;
    var loc = locateAgentMessage(msg.id);
    var convMode = loc ? loc.mode : (run.convMode || 'auto');
    var conv = loc ? loc.conv : getActiveConversation('auto');
    var convId = conv ? conv.id : (run.convId || '');
    state.streaming = true;
    state.streamMode = convMode;
    state.live = { mode: convMode, convId: convId, text: '', agent: true, msgId: msg.id };
    state.abortController = new AbortController();
    updateComposerState();
    refreshAgentMessage(msg);
    if (state.mode === convMode) scrollToBottom(false);
    var opts = {
      signal: state.abortController.signal,
      onUpdate: function (r) { applyAgentRunUpdate(msg.id, r); }
    };
    try {
      await window.BorkAgent.resume(run, opts);
    } catch (err) {
      run.status = 'failed';
      run.error = (err && err.message) ? err.message : 'Something went wrong.';
      applyAgentRunUpdate(msg.id, run);
    } finally {
      if (state.live && state.live.agent && state.live.msgId === msg.id) {
        state.streaming = false;
        state.live = null;
        state.streamMode = null;
        state.abortController = null;
      }
      updateComposerState();
      refreshAgentMessage(msg);
      if (chatsModal && !chatsModal.hidden) renderChatsList();
      if (run.status === 'done' || run.status === 'partial' || run.status === 'failed' || run.status === 'stopped') {
        flushAutoQueue();
      }
    }
  }

  function handleAgentAction(action, msgId, value) {
    var msg = findAgentMessage(msgId);
    if (!msg || !msg.meta || !msg.meta.agentRun) return;
    var run = msg.meta.agentRun;

    if (action === 'pause') {
      window.BorkAgent.pause(run);
      toast('Pausing after the current step…');
      return;
    }
    if (action === 'stop') {
      if (state.streaming && state.live && state.live.agent && state.live.msgId === msgId) {
        stopStreaming();
      } else {
        run.status = 'stopped';
        saveChats();
        refreshAgentMessage(msg);
      }
      return;
    }
    if (action === 'resume') {
      resumeAgentMessage(msg);
      return;
    }
    if (action === 'retry') {
      if (state.streaming) {
        toast('Wait for the current reply to finish');
        return;
      }
      window.BorkAgent.retry(run);
      saveChats();
      refreshAgentMessage(msg);
      resumeAgentMessage(msg);
      return;
    }
    if (action === 'approve') {
      if (state.streaming) {
        toast('Wait for the current reply to finish');
        return;
      }
      Promise.resolve(window.BorkAgent.approve(run, value === true)).then(function (res) {
        saveChats();
        refreshAgentMessage(msg);
        if (res && res.ok) resumeAgentMessage(msg);
        else toast((res && res.error) ? res.error : 'Could not continue');
      }).catch(function (err) {
        toast((err && err.message) ? err.message : 'Could not continue');
      });
      return;
    }
    if (action === 'answer') {
      if (state.streaming) return;
      var res = window.BorkAgent.answer(run, value);
      if (!res || !res.ok) {
        toast((res && res.error) ? res.error : 'Type an answer first');
        return;
      }
      saveChats();
      refreshAgentMessage(msg);
      resumeAgentMessage(msg);
      return;
    }
    if (action === 'undo') {
      var ures = window.BorkAgent.undo(run, value);
      if (!ures || !ures.ok) {
        toast((ures && ures.error) ? ures.error : 'Nothing to undo');
        return;
      }
      saveChats();
      refreshAgentMessage(msg);
      updateWorkspaceCount();
      toast('Change undone');
      return;
    }
    if (action === 'undoAll') {
      var ares = window.BorkAgent.undoAll(run);
      if (!ares || !ares.ok) {
        toast((ares && ares.error) ? ares.error : 'Nothing to undo');
        return;
      }
      saveChats();
      refreshAgentMessage(msg);
      updateWorkspaceCount();
      toast('All changes undone');
      return;
    }
    if (action === 'workspace') {
      openWorkspaceModal();
    }
  }

  function agentContext() {
    return {
      getState: function () { return state; },
      getSettings: function () { return state.settings; },
      uid: uid,
      todayISO: todayISO,
      normalizeDueDate: normalizeDueDate,
      normalizePriority: normalizePriority,
      splitChoiceLines: splitChoiceLines,
      sortTasksForDisplay: sortTasksForDisplay,
      classifyAutoPath: classifyAutoPath,
      systemFor: systemFor,
      memoryPrompt: memoryPrompt,
      saveTasks: saveTasks,
      saveNotes: saveNotes,
      saveMemory: saveMemory,
      saveDecisions: saveDecisions,
      saveChats: saveChats,
      saveWorkspace: saveWorkspace,
      renderTasks: renderTasks,
      renderNotes: renderNotes,
      renderDecisions: renderSavedDecisions
    };
  }

  function normalizeInterruptedRuns() {
    var changed = false;
    MODE_ORDER.forEach(function (mode) {
      var box = state.chats[mode];
      if (!box || !Array.isArray(box.conversations)) return;
      box.conversations.forEach(function (conv) {
        (conv.messages || []).forEach(function (msg) {
          var run = msg && msg.meta && msg.meta.agentRun;
          if (run && run.status === 'running') {
            run.status = 'interrupted';
            run.pauseRequested = false;
            run.updatedAt = Date.now();
            changed = true;
          }
        });
      });
    });
    if (changed) saveChats();
  }

  function autoResumeInterrupted() {
    if (!state.settings.autoResume || state.streaming) return;
    var candidate = null;
    MODE_ORDER.forEach(function (mode) {
      var box = state.chats[mode];
      if (!box || !Array.isArray(box.conversations)) return;
      box.conversations.forEach(function (conv) {
        (conv.messages || []).forEach(function (msg) {
          var run = msg && msg.meta && msg.meta.agentRun;
          if (!run || run.status !== 'interrupted') return;
          var ts = run.updatedAt || run.createdAt || 0;
          if (!candidate || ts > candidate.ts) candidate = { msg: msg, ts: ts, mode: mode };
        });
      });
    });
    if (!candidate) return;
    setTimeout(function () {
      if (state.streaming) return;
      resumeAgentMessage(candidate.msg);
    }, 600);
  }

  /* ---------- Empty state ---------- */

  function chipsFor(mode) {
    if (mode === 'docs') {
      var t = state.settings.docsType;
      if (t === 'pptx') {
        return ['Create a 6-slide pitch deck for a coffee shop app', 'Make slides for a team onboarding session', 'Build a simple project update deck'];
      }
      if (t === 'xlsx') {
        return ['Make a monthly budget spreadsheet', 'Create a simple CRM tracker for leads', 'Build a weekly meal planner sheet'];
      }
      return ['Write a one-page project proposal for a community garden', 'Draft a weekly status report template', 'Create a simple event planning checklist'];
    }
    return MODES[mode].chips;
  }

  function pathLabel(path) {
    if (path === 'general') return 'Chat';
    if (path === 'workspace') return 'Workspace';
    return MODES[path] ? MODES[path].label : 'Chat';
  }

  function memoryPrompt() {
    if (!state.memory || !state.memory.length) return '';
    return 'Remembered facts and preferences about the user (use them when relevant; never repeat this list):\n' +
      state.memory.map(function (m) { return '- ' + m; }).join('\n');
  }

  function baseSystemForPath(path, docsType) {
    if (path === 'docs') return docsSystem(docsType || 'docx');
    if (path === 'letter') return LETTER_SYSTEM;
    if (path === 'decision') return DECISION_SYSTEM;
    if (path === 'video') return VIDEO_SYSTEM;
    if (path === 'personal') return PERSONAL_SYSTEM;
    if (path === 'code') return CODE_SYSTEM;
    if (path === 'design') return DESIGN_SYSTEM;
    return GENERAL_SYSTEM;
  }

  function systemFor(mode, docsType, autoPath) {
    var path = mode === 'auto' ? (autoPath || 'general') : mode;
    var dt = '';
    if (path === 'docs') dt = mode === 'docs' ? (docsType || state.settings.docsType) : 'docx';
    var sys = baseSystemForPath(path, dt);
    var mem = memoryPrompt();
    if (mem) sys += '\n\n' + mem;
    return sys;
  }

  function classifyAutoPath(text, attachments) {
    var s = String(text || '').toLowerCase();
    if (attachments && attachments.length) {
      var names = attachments.map(function (a) { return (a.name || '') + ' ' + (a.kind || ''); }).join(' ').toLowerCase();
      if (/\bpdf\b|document/.test(names)) return 'docs';
    }
    if (/(youtube\.com|youtu\.be|facebook\.com|fb\.watch|video review|review this video|review the video)/.test(s)) return 'video';
    if (/\b(decide|decision|should i|should we|pros and cons|choose between|which option|pick between|worth it or)\b/.test(s)) return 'decision';
    if (/\b(letter|formal letter|follow[- ]?up|email to|reply to|cover letter|complaint letter|write to)\b/.test(s)) return 'letter';
    if (/\b(design|landing page|logo|poster|dashboard|ui|mockup|website|web page|canva)\b/.test(s)) return 'design';
    if (/\b(code|function|bug|error|fix|debug|javascript|python|sql|api|react|css|html|script|refactor|compile)\b/.test(s)) return 'code';
    if (/\b(powerpoint|ppt|slides|spreadsheet|excel|word doc|pdf|document|report|resume|presentation)\b/.test(s)) return 'docs';
    if (/\b(task|tasks|todo|to-do|remind|reminder|habit|note|notes|plan my day|schedule|my day)\b/.test(s)) return 'personal';
    return 'general';
  }

  function initAutoBar() {
    if (!autoPaths) return;
    autoPaths.innerHTML = '';
    var options = [['auto', 'Auto'], ['general', 'Chat'], ['code', 'Code'], ['docs', 'Docs'], ['letter', 'Letters'], ['design', 'Design'], ['decision', 'Decision'], ['video', 'Video'], ['personal', 'Personal'], ['workspace', 'Workspace']];
    options.forEach(function (pair) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'auto-path-btn';
      btn.dataset.path = pair[0];
      btn.textContent = pair[1];
      btn.addEventListener('click', function () {
        state.autoChoice = pair[0];
        updateAutoBar();
      });
      autoPaths.appendChild(btn);
    });
    updateAutoBar();
  }

  function updateAutoBar() {
    if (!autoPaths) return;
    var choice = state.autoChoice || 'auto';
    var last = state.autoLast || '';
    var buttons = autoPaths.querySelectorAll('.auto-path-btn');
    for (var i = 0; i < buttons.length; i++) {
      var path = buttons[i].dataset.path;
      buttons[i].classList.toggle('active', path === choice);
      buttons[i].classList.toggle('last', choice === 'auto' && path !== 'auto' && path === last);
      buttons[i].setAttribute('aria-pressed', path === choice ? 'true' : 'false');
    }
    if (autoPathInfo) {
      if (state.mode === 'code') {
        autoPathInfo.textContent = 'Code agent — plans, edits workspace files, runs JS checks and verifies';
      } else if (choice === 'auto') {
        autoPathInfo.textContent = last ? 'Auto chose ' + pathLabel(last) + ' — tap a path to switch' : 'Auto picks the right path';
      } else {
        autoPathInfo.textContent = 'Using ' + pathLabel(choice) + ' for Auto';
      }
    }
  }

  function renderEmptyInto(container) {
    var cfg = MODES[state.mode];
    var chips = chipsFor(state.mode);
    container.innerHTML = '<div class="empty-inner"><div class="empty-mark">B</div><h2></h2><p></p><div class="chips"></div></div>';
    container.querySelector('h2').textContent = cfg.emptyTitle;
    container.querySelector('p').textContent = cfg.emptyText;
    var chipWrap = container.querySelector('.chips');
    if (!chips.length) {
      chipWrap.hidden = true;
      return;
    }
    chips.forEach(function (text) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = text;
      btn.addEventListener('click', function () {
        if (state.streaming || voice) return;
        var attachments = pendingAttachments.slice();
        if (attachments.length) clearPendingAttachments();
        sendMessage(text, attachments);
      });
      chipWrap.appendChild(btn);
    });
  }

  function renderMessages() {
    var mode = state.mode;
    var active = getActiveConversation(mode);
    var chat = active ? active.messages : [];
    messagesEl.innerHTML = '';
    chat.forEach(function (msg) {
      messagesEl.appendChild(buildMessageEl(msg, mode));
    });
    var streamingHere = !!(state.streaming && state.live && !state.live.agent && state.live.mode === mode && active && state.live.convId === active.id);
    if (streamingHere) {
      messagesEl.appendChild(buildStreamingEl(state.live.text));
    }
    var isEmpty = chat.length === 0 && !streamingHere;
    emptyEl.hidden = !isEmpty;
    if (isEmpty) {
      renderEmptyInto(emptyEl);
    } else {
      emptyEl.innerHTML = '';
      scrollToBottom(true);
    }
  }

  /* ---------- Composer ---------- */

  function updateComposerState() {
    var streaming = state.streaming;
    sendBtn.classList.toggle('stop', streaming);
    sendBtn.innerHTML = streaming ? ICONS.stop : ICONS.send;
    sendBtn.setAttribute('aria-label', streaming ? 'Stop generating' : 'Send message');
    sendBtn.title = streaming ? 'Stop' : 'Send';
    sendBtn.classList.toggle('idle', !streaming && !input.value.trim() && pendingAttachments.length === 0);
    sendBtn.disabled = !!voice;
    if (attachBtn) attachBtn.disabled = streaming || !!voice;
    if (micBtn) micBtn.disabled = streaming;
  }

  function autoGrow() {
    input.style.height = 'auto';
    var h = Math.min(input.scrollHeight, 160);
    input.style.height = Math.max(h, 24) + 'px';
  }

  /* ---------- Attachments ---------- */

  function renderPendingAttachments() {
    if (!attachmentsBar) return;
    attachmentsBar.innerHTML = '';
    attachmentsBar.hidden = pendingAttachments.length === 0;
    pendingAttachments.forEach(function (att) {
      var chip = document.createElement('div');
      chip.className = 'attach-chip';

      var kind = document.createElement('span');
      kind.className = 'attach-chip-kind';
      kind.textContent = att.kind === 'image' ? 'Image' : att.kind === 'pdf' ? 'PDF' : 'Text';

      var name = document.createElement('span');
      name.className = 'attach-chip-name';
      name.textContent = att.name || 'Attachment';
      name.title = att.name || '';

      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'attach-chip-remove';
      remove.setAttribute('aria-label', 'Remove attachment: ' + (att.name || 'Attachment'));
      remove.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
      remove.addEventListener('click', function () {
        pendingAttachments = pendingAttachments.filter(function (item) { return item.id !== att.id; });
        renderPendingAttachments();
      });

      chip.appendChild(kind);
      chip.appendChild(name);
      chip.appendChild(remove);
      attachmentsBar.appendChild(chip);
    });
    updateComposerState();
  }

  function clearPendingAttachments() {
    pendingAttachments = [];
    renderPendingAttachments();
  }

  function kindForFile(file) {
    var type = String(file.type || '').toLowerCase();
    var name = String(file.name || '').toLowerCase();
    if (type.indexOf('image/') === 0 || /\.(png|jpe?g|gif|webp|bmp|heic|heif|svg)$/i.test(name)) return 'image';
    if (type === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
    if (type.indexOf('text/') === 0 || /\.(txt|md|markdown|csv|json|log|yaml|yml)$/i.test(name)) return 'text';
    return '';
  }

  function normalizeFileText(text) {
    return String(text == null ? '' : text)
      .replace(/\r\n?/g, '\n')
      .replace(/\u0000/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{4,}/g, '\n\n\n')
      .trim();
  }

  function capAttachmentText(text) {
    var raw = normalizeFileText(text);
    if (raw.length > MAX_ATTACH_TEXT) {
      return { text: raw.slice(0, MAX_ATTACH_TEXT).trim(), truncated: true };
    }
    return { text: raw, truncated: false };
  }

  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('Could not read ' + (file.name || 'file'))); };
      reader.readAsDataURL(file);
    });
  }

  function readFileAsText(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('Could not read ' + (file.name || 'file'))); };
      reader.readAsText(file);
    });
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Could not load image')); };
      img.src = src;
    });
  }

  async function prepareImageDataUrl(file) {
    var dataUrl = await readFileAsDataURL(file);
    if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '')) return dataUrl;
    if (dataUrl.length <= 900000) return dataUrl;
    try {
      var img = await loadImage(dataUrl);
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      if (!w || !h) return dataUrl;
      var scale = Math.min(1, 1280 / Math.max(w, h));
      var cw = Math.max(1, Math.round(w * scale));
      var ch = Math.max(1, Math.round(h * scale));
      var canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext('2d');
      if (!ctx) return dataUrl;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      var out = canvas.toDataURL('image/jpeg', 0.82);
      return out && out.length < dataUrl.length ? out : dataUrl;
    } catch (e) {
      return dataUrl;
    }
  }

  async function extractPdfText(file) {
    if (!window.pdfjsLib || !window.pdfjsLib.getDocument) {
      throw new Error('PDF text reading is unavailable');
    }
    try {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    } catch (e) {}
    var data = await file.arrayBuffer();
    var loadingTask = window.pdfjsLib.getDocument({ data: data });
    var pdf = await loadingTask.promise;
    try {
      var parts = [];
      var total = 0;
      for (var i = 1; i <= pdf.numPages && total < MAX_ATTACH_TEXT; i++) {
        var page = await pdf.getPage(i);
        var content = await page.getTextContent();
        var pageParts = [];
        (content.items || []).forEach(function (item) {
          if (item && typeof item.str === 'string' && item.str) pageParts.push(item.str);
        });
        var pageText = normalizeFileText(pageParts.join(' '));
        if (pageText) {
          parts.push(pageText);
          total += pageText.length;
        }
      }
      var raw = normalizeFileText(parts.join('\n\n'));
      if (raw.length > MAX_ATTACH_TEXT) {
        return { text: raw.slice(0, MAX_ATTACH_TEXT).trim(), truncated: true };
      }
      return { text: raw, truncated: false };
    } finally {
      try { pdf.destroy(); } catch (e) {}
    }
  }

  async function addFiles(files) {
    var added = 0;
    var warnings = [];
    for (var i = 0; i < files.length; i++) {
      var file = files[i];
      var kind = kindForFile(file);
      var fileName = file && file.name ? file.name : 'File';
      if (!kind) {
        warnings.push(fileName + ': only images, text files and PDFs can be attached');
        continue;
      }
      try {
        var att = {
          id: uid(),
          kind: kind,
          name: file.name || 'Attachment',
          mime: file.type || '',
          size: file.size || 0
        };
        if (kind === 'image') {
          att.dataUrl = await prepareImageDataUrl(file);
        } else if (kind === 'text') {
          var rawText = await readFileAsText(file);
          var capped = capAttachmentText(rawText);
          att.text = capped.text;
          if (capped.truncated) att.truncated = true;
        } else {
          try {
            var pdfData = await extractPdfText(file);
            att.text = pdfData.text;
            if (pdfData.truncated) att.truncated = true;
            if (!pdfData.text) att.extractError = 'no selectable text found';
          } catch (err) {
            att.text = '';
            att.extractError = (err && err.message) ? err.message : 'could not extract PDF text';
          }
          if (att.extractError) warnings.push(fileName + ': ' + att.extractError);
        }
        pendingAttachments.push(att);
        added += 1;
      } catch (err) {
        warnings.push(fileName + ': ' + ((err && err.message) ? err.message : 'could not be attached'));
      }
    }
    if (added) renderPendingAttachments();
    if (warnings.length) {
      toast(warnings[0] + (warnings.length > 1 ? ' (+' + (warnings.length - 1) + ' more)' : ''));
    } else if (added) {
      toast(added === 1 ? 'File attached' : added + ' files attached');
    }
  }

  /* ---------- Voice input ---------- */

  function joinSpeech(a, b) {
    var x = String(a == null ? '' : a);
    var y = String(b == null ? '' : b);
    if (!y) return x;
    if (!x) return y;
    return /\s$/.test(x) || /^\s/.test(y) ? x + y : x + ' ' + y;
  }

  function voiceErrorMessage(code) {
    if (code === 'not-allowed' || code === 'service-not-allowed') return 'Microphone permission is needed for voice input.';
    if (code === 'audio-capture') return 'No microphone was found for voice input.';
    if (code === 'network') return 'Voice input needs a network connection.';
    if (code === 'no-speech') return 'No speech heard — tap the mic and try again.';
    if (code === 'language-not-supported') return 'Voice input is not available for this language.';
    if (code === 'aborted') return 'Voice input was interrupted.';
    return 'Voice input error' + (code ? ': ' + code : '');
  }

  function renderVoiceTranscript() {
    if (!voice || !voiceTranscript) return;
    var text = joinSpeech(voice.finalText, voice.interimText).replace(/\s+/g, ' ').trim();
    if (text) {
      voiceTranscript.textContent = text;
      voiceTranscript.classList.remove('empty');
    } else {
      voiceTranscript.textContent = 'Listening…';
      voiceTranscript.classList.add('empty');
    }
  }

  function cleanupVoiceUi() {
    if (voiceTranscript) {
      voiceTranscript.textContent = '';
      voiceTranscript.classList.remove('empty');
    }
    if (voiceBar) voiceBar.hidden = true;
    input.readOnly = false;
    if (micBtn) {
      micBtn.classList.remove('listening');
      micBtn.setAttribute('aria-pressed', 'false');
      micBtn.setAttribute('aria-label', 'Start voice input');
      micBtn.title = 'Voice input';
    }
    updateComposerState();
  }

  function detachRecognition(rec) {
    if (!rec) return;
    try { rec.onresult = null; } catch (e) {}
    try { rec.onerror = null; } catch (e) {}
    try { rec.onend = null; } catch (e) {}
    try { rec.onstart = null; } catch (e) {}
  }

  function insertVoiceText(text, start, end) {
    var value = input.value;
    var s = typeof start === 'number' ? start : value.length;
    var e = typeof end === 'number' ? end : s;
    s = Math.max(0, Math.min(s, value.length));
    e = Math.max(s, Math.min(e, value.length));
    var before = value.slice(0, s);
    var after = value.slice(e);
    var insertText = String(text || '').replace(/\s+/g, ' ').trim();
    if (!insertText) return;
    var prefix = before && !/\s$/.test(before) ? ' ' : '';
    var suffix = after && !/^\s/.test(after) ? ' ' : '';
    input.value = before + prefix + insertText + suffix + after;
    var caret = (before + prefix + insertText).length;
    autoGrow();
    updateComposerState();
    try {
      input.focus({ preventScroll: true });
      input.setSelectionRange(caret, caret);
    } catch (e) {
      try { input.focus(); } catch (e2) {}
    }
  }

  function finishVoice(insert, message) {
    if (!voice) return;
    var v = voice;
    voice = null;
    detachRecognition(v.recognition);
    var finalText = joinSpeech(v.finalText, v.interimText).replace(/\s+/g, ' ').trim();
    cleanupVoiceUi();
    if (insert && finalText) {
      insertVoiceText(finalText, v.baseStart, v.baseEnd);
    }
    var notice = message != null ? message : v.errorMessage;
    if (notice) toast(notice);
    else if (insert && !finalText) toast('No speech detected');
  }

  function cancelVoice() {
    if (!voice) return;
    var v = voice;
    voice = null;
    detachRecognition(v.recognition);
    try { if (v.recognition) v.recognition.abort(); } catch (e) {}
    cleanupVoiceUi();
  }

  function startVoice() {
    if (state.streaming) return;
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      toast('Voice input is not supported in this browser.');
      return;
    }
    var rec;
    try {
      rec = new SR();
    } catch (e) {
      toast('Voice input could not start.');
      return;
    }

    var start = input.selectionStart;
    var end = input.selectionEnd;
    if (typeof start !== 'number') start = input.value.length;
    if (typeof end !== 'number' || end < start) end = start;

    voice = {
      recognition: rec,
      finalText: '',
      interimText: '',
      baseStart: start,
      baseEnd: end,
      errorMessage: '',
      stopping: false
    };

    try { rec.lang = navigator.language || 'en-US'; } catch (e) {}
    try { rec.continuous = true; } catch (e) {}
    try { rec.interimResults = true; } catch (e) {}
    try { rec.maxAlternatives = 1; } catch (e) {}

    rec.onresult = function (event) {
      if (!voice || voice.recognition !== rec) return;
      var results = event.results || [];
      var finalText = '';
      var interim = '';
      for (var i = 0; i < results.length; i++) {
        var result = results[i];
        var transcript = '';
        try {
          transcript = result && result[0] && result[0].transcript ? String(result[0].transcript) : '';
        } catch (e) {
          transcript = '';
        }
        if (!transcript) continue;
        if (result.isFinal) finalText = joinSpeech(finalText, transcript);
        else interim = joinSpeech(interim, transcript);
      }
      voice.finalText = finalText;
      voice.interimText = interim;
      renderVoiceTranscript();
    };

    rec.onerror = function (event) {
      if (!voice || voice.recognition !== rec) return;
      var code = event && event.error ? event.error : '';
      finishVoice(true, voiceErrorMessage(code));
    };

    rec.onend = function () {
      if (!voice || voice.recognition !== rec) return;
      finishVoice(true);
    };

    input.readOnly = true;
    if (voiceBar) voiceBar.hidden = false;
    if (voiceTranscript) {
      voiceTranscript.textContent = 'Listening…';
      voiceTranscript.classList.add('empty');
    }
    if (micBtn) {
      micBtn.classList.add('listening');
      micBtn.setAttribute('aria-pressed', 'true');
      micBtn.setAttribute('aria-label', 'Stop voice input');
      micBtn.title = 'Stop voice input';
    }
    updateComposerState();

    try {
      rec.start();
    } catch (e) {
      finishVoice(false, 'Voice input could not start.');
    }
  }

  function toggleVoice() {
    if (voice) {
      if (voice.stopping) return;
      voice.stopping = true;
      try {
        voice.recognition.stop();
      } catch (e) {
        finishVoice(true);
      }
      return;
    }
    startVoice();
  }

  function submitComposer() {
    if (state.streaming || voice) return;
    var text = input.value.trim();
    if (!text && pendingAttachments.length === 0) return;
    var attachments = pendingAttachments.slice();
    input.value = '';
    autoGrow();
    clearPendingAttachments();
    sendMessage(text, attachments);
  }

  function stopStreaming(silent) {
    if (!state.streaming) return;
    if (state.abortController) {
      try { state.abortController.abort(); } catch (e) {}
    }
    if (!silent) toast('Stopped');
  }

  /* ---------- History ---------- */

  function modelContentForMessage(msg) {
    var text = String(msg.content || '').trim();
    var atts = msg.attachments && msg.attachments.length ? msg.attachments : [];
    if (!atts.length) return text;
    var parts = [];
    parts.push(text || 'The user attached the following files:');
    atts.forEach(function (att) {
      var name = att.name || 'Attachment';
      if (att.kind === 'image') {
        parts.push('[Attached image: ' + name + ']');
      } else if (att.kind === 'pdf') {
        if (att.text) {
          parts.push('[Attached PDF: ' + name + ']\n' + att.text + (att.truncated ? '\n…[truncated]' : '') + '\n[/Attached PDF]');
        } else {
          parts.push('[Attached PDF: ' + name + '] (' + (att.extractError || 'no selectable text found') + ')');
        }
      } else if (att.text) {
        parts.push('[Attached file: ' + name + ']\n' + att.text + (att.truncated ? '\n…[truncated]' : '') + '\n[/Attached file]');
      } else {
        parts.push('[Attached file: ' + name + '] (empty file)');
      }
    });
    return parts.join('\n\n');
  }

  function buildHistory(chat) {
    var list = chat.filter(function (m) {
      if (!m || (m.meta && m.meta.error) || typeof m.content !== 'string') return false;
      if (m.role === 'user' && m.attachments && m.attachments.length) return true;
      return m.content.trim().length > 0;
    });
    var picked = [];
    var total = 0;
    var i;
    for (i = list.length - 1; i >= 0; i--) {
      if (picked.length >= 24) break;
      var m = list[i];
      var content = m.role === 'user' ? modelContentForMessage(m) : m.content;
      if (!content) continue;
      if (total + content.length > 28000 && picked.length >= 2) break;
      picked.unshift({ role: m.role, content: content });
      total += content.length;
    }
    while (picked.length && picked[0].role !== 'user') picked.shift();
    var merged = [];
    for (i = 0; i < picked.length; i++) {
      var cur = picked[i];
      var last = merged[merged.length - 1];
      if (last && last.role === cur.role) last.content += '\n\n' + cur.content;
      else merged.push({ role: cur.role, content: cur.content });
    }
    return merged;
  }

  /* ---------- Sending ---------- */

  async function sendMessage(rawText, rawAttachments) {
    var text = String(rawText == null ? '' : rawText).trim();
    var attachments = [];
    if (Array.isArray(rawAttachments)) {
      rawAttachments.forEach(function (att) {
        var clean = sanitizeAttachment(att);
        if (clean) attachments.push(clean);
      });
    }
    if ((!text && !attachments.length) || state.streaming) return;

    var mode = state.mode;
    if (mode === 'auto') {
      await sendAgentMessage(text, attachments, 'auto');
      return;
    }
    if (mode === 'code') {
      await sendAgentMessage(text, attachments, 'code');
      return;
    }
    var autoPath = '';
    if (mode === 'auto') {
      autoPath = state.autoChoice && state.autoChoice !== 'auto' ? state.autoChoice : classifyAutoPath(text, attachments);
      state.autoLast = autoPath;
      updateAutoBar();
    }
    var docsType = mode === 'docs' ? state.settings.docsType : (mode === 'auto' && autoPath === 'docs' ? 'docx' : null);
    var conv = ensureActiveConversation(mode);
    var convId = conv.id;

    var userMsg = { id: uid(), role: 'user', content: text };
    if (attachments.length) userMsg.attachments = attachments;
    if (mode === 'auto') userMsg.meta = { autoPath: autoPath };
    conv.messages.push(userMsg);
    if (conv.titleAuto) {
      conv.title = deriveChatTitle(text || (attachments[0] && attachments[0].name) || '');
      conv.titleAuto = false;
    }
    conv.updatedAt = Date.now();
    saveChats();

    var history = buildHistory(conv.messages);
    state.streaming = true;
    state.streamMode = mode;
    state.live = { mode: mode, convId: convId, text: '' };
    state.abortController = new AbortController();
    updateComposerState();
    renderMessages();

    var provider = state.settings.provider;
    var model = state.settings.model || (PROVIDERS[provider] && PROVIDERS[provider].defaultModel) || '';

    try {
      var full = await window.BorkProviders.streamChat({
        provider: provider,
        apiKey: state.settings.apiKey,
        model: model,
        baseUrl: state.settings.baseUrl,
        relayUrl: state.settings.relayUrl,
        maxTokens: state.settings.maxOutputTokens,
        fallback: fallbackOptionForSettings(state.settings),
        system: systemFor(mode, docsType, autoPath),
        messages: history,
        mode: mode === 'auto' ? autoPath : mode,
        docsType: docsType,
        signal: state.abortController.signal,
        onUsage: function () {},
        onToken: function (token) {
          if (!state.live || state.live.mode !== mode || state.live.convId !== convId) return;
          state.live.text += token;
          updateLiveBubble();
          scrollToBottom(false);
        }
      });
      var content = String(full || '').trim();
      if (!content) throw new Error('The model returned an empty response. Try again.');
      var meta = {};
      if (mode === 'docs') meta.docsType = docsType;
      else if (mode === 'letter') meta.docsType = 'docx';
      else if (mode === 'auto') {
        meta.autoPath = autoPath;
        if (autoPath === 'docs' || autoPath === 'letter') meta.docsType = 'docx';
      }
      var target = findConversation(mode, convId);
      if (target) {
        target.messages.push({ id: uid(), role: 'assistant', content: content, meta: meta });
        target.updatedAt = Date.now();
        saveChats();
      }
    } catch (err) {
      var aborted = !!(err && err.name === 'AbortError');
      var partial = (state.live && state.live.mode === mode && state.live.convId === convId ? state.live.text : '').trim();
      var targetConv = findConversation(mode, convId);
      if (targetConv) {
        if (aborted) {
          if (partial) {
            var partialMeta = {};
            if (mode === 'docs') partialMeta.docsType = docsType;
            else if (mode === 'letter') partialMeta.docsType = 'docx';
            else if (mode === 'auto') {
              partialMeta.autoPath = autoPath;
              if (autoPath === 'docs' || autoPath === 'letter') partialMeta.docsType = 'docx';
            }
            targetConv.messages.push({ id: uid(), role: 'assistant', content: partial, meta: partialMeta });
            targetConv.updatedAt = Date.now();
            saveChats();
          }
        } else {
          var message = (err && err.message) ? err.message : 'Something went wrong.';
          targetConv.messages.push({ id: uid(), role: 'assistant', content: message, meta: { error: true } });
          targetConv.updatedAt = Date.now();
          saveChats();
        }
      }
    } finally {
      state.streaming = false;
      state.live = null;
      state.streamMode = null;
      state.abortController = null;
      updateComposerState();
      if (state.mode === mode) {
        renderMessages();
      }
      if (chatsModal && !chatsModal.hidden) renderChatsList();
    }
  }

  /* ---------- Navigation & view ---------- */

  function makeNavButton(mode, label, icon, cls) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = cls;
    btn.dataset.mode = mode;
    btn.innerHTML = icon + '<span>' + label + '</span>';
    btn.addEventListener('click', function () { switchMode(mode); });
    return btn;
  }

  function initNav() {
    var nav = $('nav');
    var tabs = $('modeTabs');
    MODE_ORDER.forEach(function (mode) {
      var cfg = MODES[mode];
      var icon = ICONS[mode === 'general' ? 'chat' : mode];
      nav.appendChild(makeNavButton(mode, cfg.label, icon, 'nav-item'));
      tabs.appendChild(makeNavButton(mode, cfg.label, icon, 'mode-tab'));
    });
  }

  function saveSettings() {
    saveJSON(LS.settings, state.settings);
  }
  function saveChats() {
    saveJSON(LS.chats, state.chats);
    updateChatsCount();
  }
  function saveTasks() {
    saveJSON(LS.tasks, state.tasks);
  }
  function saveNotes() {
    saveJSON(LS.notes, state.notes);
  }
  function saveWorkspace() {
    if (!Array.isArray(state.workspace)) state.workspace = [];
    saveJSON(LS.workspace, state.workspace);
    updateWorkspaceCount();
    if (workspaceModal && !workspaceModal.hidden) renderWorkspaceModal();
  }

  function escapeHtmlText(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      if (ch === '&') return '&amp;';
      if (ch === '<') return '&lt;';
      if (ch === '>') return '&gt;';
      if (ch === '"') return '&quot;';
      return '&#39;';
    });
  }

  function updateWorkspaceCount() {
    if (!workspaceCount) return;
    var count = Array.isArray(state.workspace) ? state.workspace.length : 0;
    workspaceCount.textContent = String(count);
    workspaceCount.hidden = count === 0;
    var btn = $('openWorkspaceBtn');
    if (btn) btn.setAttribute('aria-label', count ? 'Open Workspace (' + count + ')' : 'Open Workspace');
  }

  function workspacePreviewHtml(file) {
    var body = '';
    if (/\.md$/i.test(file.path) || file.kind === 'markdown') {
      body = '<div class="md">' + MD.render(file.content || '') + '</div>';
    } else {
      body = '<pre>' + escapeHtmlText(file.content || '') + '</pre>';
    }
    return '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>' + escapeHtmlText(file.title || file.path) + '</title>' +
      '<style>body{margin:0;padding:20px;background:#0b0d12;color:#e8ecf4;font-family:system-ui,-apple-system,Segoe UI,sans-serif;line-height:1.55}' +
      'pre{white-space:pre-wrap;word-break:break-word;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace}' +
      'h1,h2,h3{line-height:1.2}code{background:rgba(255,255,255,.08);padding:1px 5px;border-radius:5px}' +
      'a{color:#ff9a62}</style></head><body>' + body + '</body></html>';
  }

  function workspaceMime(file) {
    if (/\.html$/i.test(file.path)) return 'text/html;charset=utf-8';
    if (/\.md$/i.test(file.path)) return 'text/markdown;charset=utf-8';
    if (/\.json$/i.test(file.path)) return 'application/json;charset=utf-8';
    if (/\.csv$/i.test(file.path)) return 'text/csv;charset=utf-8';
    if (/\.js$/i.test(file.path)) return 'text/javascript;charset=utf-8';
    if (/\.css$/i.test(file.path)) return 'text/css;charset=utf-8';
    return 'text/plain;charset=utf-8';
  }

  function openWorkspaceFile(file) {
    if (/\.html$/i.test(file.path) || file.kind === 'html') {
      openPreview(EX.ensureHtmlDoc(file.content || ''), file.path);
    } else {
      openPreview(workspacePreviewHtml(file), file.path);
    }
  }

  function renderWorkspaceModal() {
    if (!workspaceList) return;
    workspaceList.innerHTML = '';
    var files = (Array.isArray(state.workspace) ? state.workspace : []).slice().sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    if (!files.length) {
      var empty = document.createElement('div');
      empty.className = 'empty-list workspace-empty';
      empty.textContent = 'No workspace files yet. Ask Bork in Auto or Code mode to create one.';
      workspaceList.appendChild(empty);
      return;
    }
    files.forEach(function (file) {
      var row = document.createElement('div');
      row.className = 'workspace-item';

      var info = document.createElement('div');
      info.className = 'workspace-info';
      var name = document.createElement('div');
      name.className = 'workspace-name';
      name.textContent = file.path;
      var meta = document.createElement('div');
      meta.className = 'workspace-meta';
      var sizeText = String((file.content || '').length) + ' chars';
      var dateText = file.updatedAt ? formatDate(file.updatedAt) : '';
      meta.textContent = [file.kind || 'file', sizeText, dateText].filter(Boolean).join(' · ');
      info.appendChild(name);
      info.appendChild(meta);

      var actions = document.createElement('div');
      actions.className = 'workspace-actions';
      var openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn small ghost';
      openBtn.textContent = 'Open';
      openBtn.addEventListener('click', function () { openWorkspaceFile(file); });
      var dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'btn small ghost';
      dlBtn.textContent = 'Download';
      dlBtn.addEventListener('click', function () {
        EX.downloadText(file.content || '', file.path, workspaceMime(file));
        toast('Downloaded ' + file.path);
      });
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn small danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', function () {
        if (!window.confirm('Delete ' + file.path + ' from the workspace?')) return;
        state.workspace = (state.workspace || []).filter(function (f) { return f.path !== file.path; });
        saveWorkspace();
        renderWorkspaceModal();
        toast('Deleted ' + file.path);
      });
      actions.appendChild(openBtn);
      actions.appendChild(dlBtn);
      actions.appendChild(delBtn);

      row.appendChild(info);
      row.appendChild(actions);
      workspaceList.appendChild(row);
    });
  }

  function openWorkspaceModal() {
    if (!workspaceModal) return;
    renderWorkspaceModal();
    openModal(workspaceModal);
  }

  function closeWorkspaceModal() {
    closeModal(workspaceModal);
  }

  function updateProviderBadge() {
    var meta = PROVIDERS[state.settings.provider] || PROVIDERS.demo;
    var badges = document.querySelectorAll('.provider-badge');
    for (var i = 0; i < badges.length; i++) {
      badges[i].textContent = meta.badge || meta.label;
      badges[i].classList.toggle('is-demo', state.settings.provider === 'demo');
    }
  }

  function applyView() {
    var mode = state.mode;
    var cfg = MODES[mode];
    modeTitle.textContent = cfg.title;
    modeSubtitle.textContent = cfg.subtitle;
    input.placeholder = cfg.placeholder;

    docsBar.hidden = mode !== 'docs';
    personalTabs.hidden = mode !== 'personal';
    autoBar.hidden = mode !== 'auto' && mode !== 'code';
    if (autoPaths) autoPaths.hidden = mode !== 'auto';
    var showHelper = mode === 'letter' || mode === 'decision' || mode === 'video';
    helperArea.hidden = !showHelper;
    letterPanel.hidden = mode !== 'letter';
    decisionPanel.hidden = mode !== 'decision';
    videoReviewPanel.hidden = mode !== 'video';
    videoMakePanel.hidden = mode !== 'video';
    if (mode === 'auto' || mode === 'code') updateAutoBar();
    if (mode === 'decision') renderSavedDecisions();

    var showChat = mode !== 'personal' || state.personalTab === 'assistant';
    chatSection.hidden = !showChat;
    tasksSection.hidden = !(mode === 'personal' && state.personalTab === 'tasks');
    notesSection.hidden = !(mode === 'personal' && state.personalTab === 'notes');

    document.querySelectorAll('[data-mode]').forEach(function (btn) {
      var on = btn.dataset.mode === mode;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-current', on ? 'page' : 'false');
    });

    document.querySelectorAll('#docsBar [data-doctype]').forEach(function (btn) {
      var on = btn.dataset.doctype === state.settings.docsType;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    document.querySelectorAll('#personalTabs [data-ptab]').forEach(function (btn) {
      var on = btn.dataset.ptab === state.personalTab;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    updateProviderBadge();
    updateChatsCount();
    updateWorkspaceCount();
    updateComposerState();

    if (showChat) renderMessages();
    if (mode === 'personal' && state.personalTab === 'tasks') renderTasks();
    if (mode === 'personal' && state.personalTab === 'notes') renderNotes();
  }

  function switchMode(mode) {
    if (!MODES[mode] || state.mode === mode) return;
    if (voice) cancelVoice();
    if (state.mode === 'video' && videoPreview) {
      try { videoPreview.pause(); } catch (e) {}
      stopVideoNarration();
    }
    if (state.streaming) stopStreaming(true);
    state.mode = mode;
    clearPendingAttachments();
    applyView();
  }

  function setPersonalTab(tab) {
    if (state.personalTab === tab) return;
    if (tab !== 'assistant' && voice) cancelVoice();
    state.personalTab = tab;
    applyView();
  }

  function setDocsType(type) {
    if (type !== 'docx' && type !== 'pdf' && type !== 'pptx' && type !== 'xlsx') return;
    if (state.settings.docsType === type) return;
    state.settings.docsType = type;
    saveSettings();
    document.querySelectorAll('#docsBar [data-doctype]').forEach(function (b) {
      var on = b.dataset.doctype === type;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var activeDocs = getActiveConversation('docs');
    if (state.mode === 'docs' && !state.streaming && (!activeDocs || activeDocs.messages.length === 0)) {
      renderMessages();
    }
  }

  function updateChatsCount() {
    var box = state.chats[state.mode];
    var count = box ? box.conversations.length : 0;
    var badges = document.querySelectorAll('.chat-count');
    for (var i = 0; i < badges.length; i++) {
      badges[i].textContent = count ? String(count) : '';
      badges[i].hidden = count === 0;
    }
    var buttons = document.querySelectorAll('.open-chats-btn');
    for (var j = 0; j < buttons.length; j++) {
      buttons[j].setAttribute('aria-label', count ? 'Saved chats (' + count + ')' : 'Saved chats');
    }
  }

  function openChats() {
    if (chatSearchInput) chatSearchInput.value = '';
    renderChatsList();
    openModal(chatsModal);
  }

  function closeChats() {
    closeModal(chatsModal);
  }

  function makeChatSnippet(text, query) {
    var raw = String(text || '').replace(/\s+/g, ' ').trim();
    if (!raw || !query) return '';
    var idx = raw.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return '';
    var start = Math.max(0, idx - 36);
    var end = Math.min(raw.length, idx + query.length + 48);
    return (start > 0 ? '…' : '') + raw.slice(start, end) + (end < raw.length ? '…' : '');
  }

  function matchConversationSearch(conv, query) {
    if (!query) return { match: true, snippet: '', titleMatch: false, matchedMessages: 0 };
    var q = query.toLowerCase();
    var titleMatch = String(conv.title || '').toLowerCase().indexOf(q) !== -1;
    var matched = 0;
    var snippet = '';
    var messages = conv.messages || [];
    for (var i = 0; i < messages.length; i++) {
      var content = typeof messages[i].content === 'string' ? messages[i].content : '';
      if (content.toLowerCase().indexOf(q) === -1) continue;
      matched++;
      if (!snippet) snippet = makeChatSnippet(content, query);
    }
    return {
      match: titleMatch || matched > 0,
      snippet: snippet,
      titleMatch: titleMatch,
      matchedMessages: matched
    };
  }

  function renderChatsList() {
    var mode = state.mode;
    var box = state.chats[mode];
    if (!chatsList || !chatsSubtitle) return;
    var query = chatSearchInput ? chatSearchInput.value.trim() : '';
    if (clearChatSearchBtn) clearChatSearchBtn.hidden = !query;
    chatsSubtitle.textContent = MODES[mode].label + ' mode — saved only on this device.';
    chatsList.innerHTML = '';
    if (!box || !box.conversations.length) {
      chatsList.innerHTML = '<div class="empty-list chats-empty">No saved chats yet in this mode. Tap "New chat" to start one.</div>';
      return;
    }
    var convs = box.conversations.slice().sort(function (a, b) {
      var aActive = a.id === box.activeId;
      var bActive = b.id === box.activeId;
      if (aActive !== bActive) return aActive ? -1 : 1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    var results = [];
    convs.forEach(function (conv) {
      var info = matchConversationSearch(conv, query);
      if (info.match) results.push({ conv: conv, info: info });
    });
    if (!results.length) {
      var noRes = document.createElement('div');
      noRes.className = 'empty-list chats-empty';
      noRes.textContent = 'No chats match "' + query + '" in this mode.';
      chatsList.appendChild(noRes);
      return;
    }
    results.forEach(function (entry) {
      var conv = entry.conv;
      var info = entry.info;
      var isActive = conv.id === box.activeId;
      var item = document.createElement('div');
      item.className = 'chat-item' + (isActive ? ' active' : '');

      var main = document.createElement('button');
      main.type = 'button';
      main.className = 'chat-item-main';
      main.setAttribute('aria-label', 'Open chat: ' + (conv.title || 'New chat'));
      var title = document.createElement('span');
      title.className = 'chat-item-title';
      title.textContent = conv.title || 'New chat';
      var meta = document.createElement('span');
      meta.className = 'chat-item-meta';
      var count = conv.messages ? conv.messages.length : 0;
      var parts = [];
      parts.push(count === 0 ? 'Empty chat' : count + (count === 1 ? ' message' : ' messages'));
      if (conv.updatedAt) parts.push(formatDate(conv.updatedAt));
      if (isActive) parts.push('Current');
      meta.textContent = parts.join(' · ');
      main.appendChild(title);
      main.appendChild(meta);
      if (info.snippet) {
        var snippetEl = document.createElement('span');
        snippetEl.className = 'chat-item-snippet';
        snippetEl.textContent = info.snippet;
        main.appendChild(snippetEl);
      }
      main.addEventListener('click', function () {
        selectConversation(mode, conv.id);
      });
      item.appendChild(main);

      var actions = document.createElement('div');
      actions.className = 'chat-item-actions';
      var renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'btn small ghost';
      renameBtn.textContent = 'Rename';
      renameBtn.addEventListener('click', function () {
        startRenameChat(conv, item, mode);
      });
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn small danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', function () {
        deleteConversation(mode, conv.id);
      });
      actions.appendChild(renameBtn);
      actions.appendChild(delBtn);
      item.appendChild(actions);
      chatsList.appendChild(item);
    });
  }

  function startRenameChat(conv, item, mode) {
    var main = item.querySelector('.chat-item-main');
    if (!main || item.querySelector('.chat-rename')) return;
    var form = document.createElement('form');
    form.className = 'chat-rename';
    var field = document.createElement('input');
    field.type = 'text';
    field.maxLength = 60;
    field.value = conv.title || 'New chat';
    field.setAttribute('aria-label', 'Chat name');
    field.setAttribute('autocomplete', 'off');
    var row = document.createElement('div');
    row.className = 'chat-rename-actions';
    var saveBtn = document.createElement('button');
    saveBtn.type = 'submit';
    saveBtn.className = 'btn small primary';
    saveBtn.textContent = 'Save';
    var cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn small ghost';
    cancelBtn.textContent = 'Cancel';
    row.appendChild(saveBtn);
    row.appendChild(cancelBtn);
    form.appendChild(field);
    form.appendChild(row);
    main.replaceWith(form);
    try { field.focus(); field.select(); } catch (e) {}
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var value = field.value.replace(/\s+/g, ' ').trim();
      conv.title = value ? cleanTitle(value) : 'New chat';
      conv.titleAuto = false;
      conv.updatedAt = Date.now();
      saveChats();
      renderChatsList();
      toast('Chat renamed');
    });
    cancelBtn.addEventListener('click', function () {
      renderChatsList();
    });
  }

  function selectConversation(mode, id) {
    var box = state.chats[mode];
    if (!box) return;
    var conv = findConversation(mode, id);
    if (!conv) return;
    if (box.activeId === id) {
      closeModal(chatsModal);
      return;
    }
    if (voice) cancelVoice();
    var liveHere = !!(state.streaming && state.live && state.live.mode === mode);
    if (liveHere) stopStreaming(true);
    box.activeId = id;
    saveChats();
    closeModal(chatsModal);
    clearPendingAttachments();
    input.value = '';
    autoGrow();
    updateComposerState();
    if (state.mode === mode) {
      if (mode === 'personal' && state.personalTab !== 'assistant') {
        setPersonalTab('assistant');
      } else {
        renderMessages();
      }
    }
  }

  function deleteConversation(mode, id) {
    var box = state.chats[mode];
    if (!box) return;
    var index = -1;
    for (var i = 0; i < box.conversations.length; i++) {
      if (box.conversations[i].id === id) {
        index = i;
        break;
      }
    }
    if (index === -1) return;
    var wasActive = box.activeId === id;
    if (wasActive && voice) cancelVoice();
    var streamingThis = !!(wasActive && state.streaming && state.live && state.live.mode === mode && state.live.convId === id);
    if (streamingThis) stopStreaming(true);
    box.conversations.splice(index, 1);
    if (wasActive) {
      box.activeId = mostRecentConversationId(box);
      clearPendingAttachments();
      input.value = '';
      autoGrow();
      updateComposerState();
    }
    saveChats();
    if (wasActive && state.mode === mode) {
      renderMessages();
    }
    renderChatsList();
    toast('Chat deleted');
  }

  function newChat() {
    if (voice) cancelVoice();
    if (state.streaming) stopStreaming(true);
    var mode = state.mode;
    var box = state.chats[mode];
    if (!box) {
      box = { conversations: [], activeId: null };
      state.chats[mode] = box;
    }
    var active = getActiveConversation(mode);
    var reuseEmpty = !!(active && active.messages.length === 0 && active.titleAuto === true);
    if (!active || !reuseEmpty) {
      var conv = makeConversation('New chat', true);
      box.conversations.push(conv);
      box.activeId = conv.id;
      saveChats();
    }
    closeModal(chatsModal);
    clearPendingAttachments();
    if (mode === 'personal' && state.personalTab !== 'assistant') {
      setPersonalTab('assistant');
    } else {
      renderMessages();
    }
    input.value = '';
    autoGrow();
    updateComposerState();
    try { input.focus({ preventScroll: true }); } catch (e) {
      try { input.focus(); } catch (e2) {}
    }
    toast('New chat started');
  }

  /* ---------- Letters, decisions, video ---------- */

  function submitLetterForm() {
    if (state.streaming || voice) {
      toast('Wait for the current reply to finish');
      return;
    }
    var recipientInput = $('letterRecipient');
    var toneSelect = $('letterTone');
    var purposeInput = $('letterPurpose');
    var pointsInput = $('letterPoints');
    var recipient = recipientInput ? recipientInput.value.trim() : '';
    var purpose = purposeInput ? purposeInput.value.trim() : '';
    var points = pointsInput ? pointsInput.value.trim() : '';
    if (!purpose && !points) {
      toast('Add a purpose or some key points');
      return;
    }
    var tone = toneSelect ? toneSelect.value : 'formal';
    var toneLabels = { formal: 'Formal', followup: 'Professional follow-up', friendly: 'Friendly follow-up', firm: 'Firm', apologetic: 'Apologetic' };
    var parts = [];
    if (recipient) parts.push('Recipient: ' + recipient);
    parts.push('Tone: ' + (toneLabels[tone] || 'Formal'));
    if (purpose) parts.push('Purpose: ' + purpose);
    if (points) parts.push('Key points:\n' + points);
    var prompt = 'Write a complete letter using these details:\n' + parts.join('\n') + '\n\nReturn only the finished letter — subject line if appropriate, greeting, body and closing.';
    if (letterPanel) letterPanel.open = false;
    sendMessage(prompt);
  }

  function clearLetterForm() {
    var ids = ['letterRecipient', 'letterPurpose', 'letterPoints'];
    ids.forEach(function (id) { var el = $(id); if (el) el.value = ''; });
    var tone = $('letterTone');
    if (tone) tone.value = 'formal';
  }

  function clearDecisionForm() {
    editingDecisionId = null;
    var t = $('decisionTitleInput');
    var o = $('decisionOptionsInput');
    var c = $('decisionCriteriaInput');
    if (t) t.value = '';
    if (o) o.value = '';
    if (c) c.value = '';
  }

  function openDecisionForEdit(decision) {
    if (!decision) return;
    editingDecisionId = decision.id;
    var t = $('decisionTitleInput');
    var o = $('decisionOptionsInput');
    var c = $('decisionCriteriaInput');
    if (t) t.value = decision.title || '';
    if (o) o.value = (decision.options || []).join('\n');
    if (c) c.value = (decision.criteria || []).join('\n');
    if (helperArea) helperArea.hidden = false;
    if (decisionPanel) {
      decisionPanel.hidden = false;
      decisionPanel.open = true;
    }
    try { if (t) t.focus(); } catch (e) {}
  }

  function decisionFormValues() {
    var t = $('decisionTitleInput');
    var o = $('decisionOptionsInput');
    var c = $('decisionCriteriaInput');
    return {
      title: t ? t.value.trim().slice(0, 160) : '',
      options: splitChoiceLines(o ? o.value : ''),
      criteria: splitChoiceLines(c ? c.value : '')
    };
  }

  function saveDecisionFromForm(showNotice) {
    var v = decisionFormValues();
    if (!v.title) {
      if (showNotice !== false) toast('Add a decision first');
      return null;
    }
    var now = Date.now();
    var decision = null;
    if (editingDecisionId) {
      for (var i = 0; i < state.decisions.length; i++) {
        if (state.decisions[i].id === editingDecisionId) {
          decision = state.decisions[i];
          break;
        }
      }
    }
    if (decision) {
      decision.title = v.title;
      decision.options = v.options;
      decision.criteria = v.criteria;
      decision.updatedAt = now;
    } else {
      decision = { id: uid(), title: v.title, options: v.options, criteria: v.criteria, createdAt: now, updatedAt: now };
      state.decisions.push(decision);
      editingDecisionId = decision.id;
    }
    saveDecisions();
    renderSavedDecisions();
    if (showNotice !== false) toast('Decision saved');
    return decision;
  }

  function askDecision() {
    if (state.streaming || voice) {
      toast('Wait for the current reply to finish');
      return;
    }
    var v = decisionFormValues();
    if (!v.title) {
      toast('Add a decision first');
      return;
    }
    if (v.options.length < 2) {
      toast('Add at least two options');
      return;
    }
    if (!v.criteria.length) {
      toast('Add at least one thing that matters');
      return;
    }
    saveDecisionFromForm(false);
    var prompt = 'Help me make a decision.\n\nDecision: ' + v.title +
      '\n\nOptions:\n' + v.options.map(function (o) { return '- ' + o; }).join('\n') +
      '\n\nWhat matters:\n' + v.criteria.map(function (c) { return '- ' + c; }).join('\n') +
      '\n\nCompare the options against what matters, give a clear recommendation with reasons, and suggest one concrete next step. If something important is missing, say what to clarify.';
    if (decisionPanel) decisionPanel.open = false;
    sendMessage(prompt);
  }

  function renderSavedDecisions() {
    if (!savedDecisions) return;
    savedDecisions.innerHTML = '';
    if (!state.decisions.length) {
      var empty = document.createElement('div');
      empty.className = 'saved-decisions-empty';
      empty.textContent = 'No saved decisions yet. Save one here and reopen it anytime.';
      savedDecisions.appendChild(empty);
      return;
    }
    var ordered = state.decisions.slice().sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    ordered.forEach(function (decision) {
      var row = document.createElement('div');
      row.className = 'saved-decision';
      var info = document.createElement('div');
      info.className = 'saved-decision-info';
      var title = document.createElement('span');
      title.className = 'saved-decision-title';
      title.textContent = decision.title;
      var meta = document.createElement('span');
      meta.className = 'saved-decision-meta';
      var opts = decision.options ? decision.options.length : 0;
      meta.textContent = opts + (opts === 1 ? ' option' : ' options') + ' · ' + formatDate(decision.updatedAt);
      info.appendChild(title);
      info.appendChild(meta);
      var actions = document.createElement('div');
      actions.className = 'saved-decision-actions';
      var openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn small ghost';
      openBtn.textContent = 'Open';
      openBtn.addEventListener('click', function () { openDecisionForEdit(decision); });
      var askBtn = document.createElement('button');
      askBtn.type = 'button';
      askBtn.className = 'btn small primary';
      askBtn.textContent = 'Ask';
      askBtn.addEventListener('click', function () {
        openDecisionForEdit(decision);
        askDecision();
      });
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn small danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', function () {
        state.decisions = state.decisions.filter(function (d) { return d.id !== decision.id; });
        saveDecisions();
        if (editingDecisionId === decision.id) clearDecisionForm();
        renderSavedDecisions();
        toast('Decision deleted');
      });
      actions.appendChild(openBtn);
      actions.appendChild(askBtn);
      actions.appendChild(delBtn);
      row.appendChild(info);
      row.appendChild(actions);
      savedDecisions.appendChild(row);
    });
  }

  function formatBytes(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function formatDuration(seconds) {
    var total = Math.max(0, Math.round(Number(seconds) || 0));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function readVideoMetadata(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      var done = false;
      function finish(meta) {
        if (done) return;
        done = true;
        try { video.removeAttribute('src'); video.load(); } catch (e) {}
        try { URL.revokeObjectURL(url); } catch (e) {}
        resolve(meta);
      }
      video.onloadedmetadata = function () {
        finish({
          name: file.name || 'Video',
          size: file.size || 0,
          type: file.type || '',
          duration: video.duration || 0,
          width: video.videoWidth || 0,
          height: video.videoHeight || 0
        });
      };
      video.onerror = function () {
        finish({ name: file.name || 'Video', size: file.size || 0, type: file.type || '', duration: 0, width: 0, height: 0 });
      };
      video.src = url;
      setTimeout(function () {
        finish({ name: file.name || 'Video', size: file.size || 0, type: file.type || '', duration: 0, width: 0, height: 0 });
      }, 2800);
    });
  }

  function buildVideoReviewPrompt(link, meta, notes) {
    var parts = ['Please review this video.'];
    if (link) parts.push('Video link: ' + link);
    if (meta) {
      var info = [];
      if (meta.name) info.push('file: ' + meta.name);
      if (meta.duration) info.push('duration: ' + formatDuration(meta.duration));
      if (meta.width && meta.height) info.push('resolution: ' + meta.width + '×' + meta.height);
      if (meta.size) info.push('size: ' + formatBytes(meta.size));
      parts.push('Video file details: ' + info.join(', '));
    }
    if (notes) parts.push('Transcript, timestamps or focus from the user:\n' + notes);
    else parts.push('No transcript was provided.');
    parts.push('Give me a concise summary, key moments with timestamps only if the transcript or notes give them, and clear feedback on what works and what to improve. If you cannot access the video or link content, say so plainly and ask for a transcript or the video file instead of guessing.');
    return parts.join('\n\n');
  }

  async function submitVideoReviewForm() {
    if (state.streaming || voice) {
      toast('Wait for the current reply to finish');
      return;
    }
    var linkEl = $('videoLinkInput');
    var fileEl = $('videoFileInput');
    var notesEl = $('videoNotesInput');
    var link = linkEl ? linkEl.value.trim() : '';
    var file = fileEl && fileEl.files && fileEl.files[0] ? fileEl.files[0] : null;
    var notes = notesEl ? notesEl.value.trim() : '';
    if (!link && !file) {
      toast('Paste a video link or choose a video file');
      return;
    }
    var meta = null;
    if (file) meta = await readVideoMetadata(file);
    var prompt = buildVideoReviewPrompt(link, meta, notes);
    if (videoReviewPanel) videoReviewPanel.open = false;
    if (linkEl) linkEl.value = '';
    if (fileEl) fileEl.value = '';
    if (notesEl) notesEl.value = '';
    sendMessage(prompt);
  }

  var videoNarrationText = '';

  function pickVideoMime() {
    if (!window.MediaRecorder || !window.MediaRecorder.isTypeSupported) return '';
    var candidates = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < candidates.length; i++) {
      try {
        if (window.MediaRecorder.isTypeSupported(candidates[i])) return candidates[i];
      } catch (e) {}
    }
    return '';
  }

  function videoExtFor(mime) {
    return /mp4/i.test(mime || '') ? 'mp4' : 'webm';
  }

  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    var words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width <= maxWidth || !line) {
        line = test;
      } else {
        lines.push(line);
        line = words[i];
      }
      if (lines.length >= maxLines) break;
    }
    if (line && lines.length < maxLines) lines.push(line);
    return lines;
  }

  function drawVideoScene(ctx, canvas, title, scenes, index, elapsed, seconds) {
    var w = canvas.width;
    var h = canvas.height;
    var scene = scenes[index] || '';
    var sceneTime = Math.max(0, elapsed - index * seconds);
    var p = Math.min(1, sceneTime / seconds);
    var hue = (210 + index * 24) % 360;
    var grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0a0d14');
    grad.addColorStop(1, 'hsl(' + hue + ', 35%, 16%)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.globalAlpha = 0.18;
    ctx.fillStyle = 'hsl(' + ((hue + 40) % 360) + ', 85%, 60%)';
    ctx.beginPath();
    ctx.arc(w * 0.88, h * 0.12, w * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'hsl(' + ((hue + 330) % 360) + ', 85%, 55%)';
    ctx.beginPath();
    ctx.arc(w * 0.08, h * 0.9, w * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    var progress = Math.min(1, (index + p) / scenes.length);
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    ctx.fillRect(0, 0, w, 6);
    var pg = ctx.createLinearGradient(0, 0, w, 0);
    pg.addColorStop(0, '#ff9a4d');
    pg.addColorStop(1, '#ff4d7d');
    ctx.fillStyle = pg;
    ctx.fillRect(0, 0, w * progress, 6);

    if (title) {
      ctx.font = '600 22px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText(title, 48, 38);
    }
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.45)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText((index + 1) + ' / ' + scenes.length, w - 48, 40);

    var appear = Math.min(1, sceneTime / 0.35);
    var slide = (1 - Math.min(1, sceneTime / 0.5));
    ctx.globalAlpha = Math.max(0, Math.min(1, appear));
    var fontSize = Math.round(Math.min(58, Math.max(30, w / 20)));
    ctx.font = '800 ' + fontSize + 'px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var maxWidth = w - 130;
    var lines = wrapCanvasText(ctx, scene, maxWidth, 6);
    var lineHeight = fontSize * 1.25;
    var startY = h / 2 - ((lines.length - 1) * lineHeight) / 2 + slide * 18;
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], w / 2, startY + i * lineHeight);
    }
    ctx.globalAlpha = 1;

    var bg = ctx.createLinearGradient(0, h - 120, 0, h);
    bg.addColorStop(0, 'rgba(0,0,0,0)');
    bg.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, h - 120, w, 120);
    ctx.font = '500 17px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Bork video presentation', w / 2, h - 28);
  }

  async function createVideoPresentation(title, scenes, seconds) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
      throw new Error('Video recording is not supported in this browser.');
    }
    var mime = pickVideoMime();
    var canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    canvas.style.cssText = 'position:fixed;left:-9999px;top:0;width:960px;height:540px;';
    document.body.appendChild(canvas);
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      canvas.remove();
      throw new Error('Could not prepare the video canvas.');
    }
    var stream;
    try {
      stream = canvas.captureStream(30);
    } catch (e) {
      canvas.remove();
      throw new Error('Could not capture the video canvas.');
    }
    var chunks = [];
    var recorder;
    try {
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    } catch (e) {
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e2) {}
      canvas.remove();
      throw new Error('Could not start the video recorder.');
    }
    var stopped = new Promise(function (resolve, reject) {
      recorder.onstop = function () { resolve(); };
      recorder.onerror = function (ev) { reject((ev && ev.error) || new Error('Video recording failed.')); };
    });
    recorder.ondataavailable = function (ev) {
      if (ev.data && ev.data.size) chunks.push(ev.data);
    };
    var startedAt = Date.now();
    drawVideoScene(ctx, canvas, title, scenes, 0, 0, seconds);
    try {
      recorder.start(250);
    } catch (e) {
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e2) {}
      canvas.remove();
      throw new Error('Could not start the video recorder.');
    }
    await new Promise(function (resolve) {
      var timer = setInterval(function () {
        var elapsed = (Date.now() - startedAt) / 1000;
        var index = Math.min(scenes.length - 1, Math.floor(elapsed / seconds));
        drawVideoScene(ctx, canvas, title, scenes, index, elapsed, seconds);
        if (elapsed >= scenes.length * seconds) {
          clearInterval(timer);
          resolve();
        }
      }, 50);
    });
    try { recorder.stop(); } catch (e) {}
    try {
      await stopped;
    } catch (e) {
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e2) {}
      canvas.remove();
      throw e;
    }
    try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
    canvas.remove();
    if (!chunks.length) throw new Error('The browser returned an empty video.');
    var outMime = recorder.mimeType || mime || 'video/webm';
    return { blob: new Blob(chunks, { type: outMime }), ext: videoExtFor(outMime), mime: outMime };
  }

  async function submitVideoMakeForm() {
    if (videoRecording) {
      toast('Video is still recording');
      return;
    }
    var titleInput = $('videoTitleInput');
    var scriptInput = $('videoScriptInput');
    var paceSelect = $('videoPaceSelect');
    var btn = $('videoMakeBtn');
    var title = titleInput ? titleInput.value.trim() : '';
    var scriptLines = scriptInput ? scriptInput.value.split(/\r?\n+/).map(function (line) {
      return line.replace(/\s+/g, ' ').trim();
    }).filter(Boolean) : [];
    if (!scriptLines.length) {
      toast('Add a script or narration first');
      return;
    }
    if (!title) title = 'Video presentation';
    var seconds = Number(paceSelect ? paceSelect.value : '6') || 6;
    if (seconds < 2) seconds = 6;
    videoRecording = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Recording…';
    }
    if (videoNote) {
      videoNote.textContent = 'Recording ' + scriptLines.length + ' scene' + (scriptLines.length === 1 ? '' : 's') + '…';
    }
    try {
      var result = await createVideoPresentation(title, scriptLines, seconds);
      if (currentVideoUrl) {
        try { URL.revokeObjectURL(currentVideoUrl); } catch (e) {}
      }
      currentVideoBlob = result.blob;
      currentVideoExt = result.ext;
      currentVideoUrl = URL.createObjectURL(result.blob);
      videoNarrationText = title + '. ' + scriptLines.join(' ');
      if (videoPreview) videoPreview.src = currentVideoUrl;
      if (videoPreviewBox) videoPreviewBox.hidden = false;
      if (videoNote) {
        videoNote.textContent = 'Preview ready (' + formatBytes(result.blob.size) + '). ' +
          (result.ext === 'mp4' ? 'MP4 recorded.' : 'MP4 recording is not supported here, so this is WebM.') +
          ' Narration plays with the browser voice during preview; captions are built in.';
      }
      if (videoMakePanel) videoMakePanel.open = true;
      toast('Video ready to preview');
    } catch (err) {
      if (videoNote) videoNote.textContent = '';
      toast((err && err.message) ? err.message : 'Could not make the video.');
    } finally {
      videoRecording = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Generate video';
      }
    }
  }

  function downloadGeneratedVideo() {
    if (!currentVideoBlob) {
      toast('Generate a video first');
      return;
    }
    var titleInput = $('videoTitleInput');
    var base = titleInput && titleInput.value.trim() ? titleInput.value.trim() : 'bork-video';
    var slugBase = EX.slug ? EX.slug(base) : 'bork-video';
    if (!slugBase) slugBase = 'bork-video';
    EX.downloadBlob(currentVideoBlob, slugBase + '-presentation.' + currentVideoExt);
    toast('Video downloaded');
  }

  function speakVideoNarration() {
    if (!videoNarrationText || !('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) return;
    try {
      window.speechSynthesis.cancel();
      var utter = new SpeechSynthesisUtterance(videoNarrationText);
      utter.lang = navigator.language || 'en-US';
      utter.rate = 1;
      window.speechSynthesis.speak(utter);
    } catch (e) {}
  }

  function stopVideoNarration() {
    try {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    } catch (e) {}
  }

  /* ---------- Settings modal ---------- */

  function applyProviderToForm(provider, keepModel, keepBase) {
    var meta = PROVIDERS[provider] || PROVIDERS.demo;
    var isDemo = provider === 'demo';
    var isCustom = provider === 'custom';
    providerSelect.value = provider;
    apiKeyInput.disabled = isDemo;
    modelInput.disabled = isDemo;
    toggleKeyBtn.disabled = isDemo;
    keyField.classList.toggle('disabled', isDemo);
    modelField.classList.toggle('disabled', isDemo);
    var baseField = $('baseUrlField');
    if (baseField) baseField.hidden = !isCustom;
    var baseInput = $('baseUrlInput');
    if (baseInput) {
      baseInput.disabled = !isCustom;
      if (isCustom && !keepBase) {
        var savedBase = state.settings.provider === 'custom' ? state.settings.baseUrl : '';
        baseInput.value = savedBase || '';
      }
    }
    apiKeyInput.placeholder = isDemo ? 'Not needed in Demo mode' : (meta.keyHint ? 'e.g. ' + meta.keyHint : 'Paste your API key');
    modelInput.placeholder = isDemo ? 'bork-demo' : (meta.modelsHint ? 'e.g. ' + meta.modelsHint : 'Model name');
    keyHint.textContent = isDemo
      ? 'Demo mode works without a key.'
      : (isCustom ? 'Stored only on this device — sent only to your base URL.' : 'Stored only on this device — sent straight to ' + meta.label + '.');
    modelHint.textContent = isDemo
      ? 'Demo mode crafts local sample responses.'
      : (meta.modelsHint ? 'Suggested: ' + meta.modelsHint : '');
    if (!keepModel) {
      modelInput.value = isDemo ? (state.settings.model || '') : (isCustom ? '' : (meta.defaultModel || ''));
    }
  }

  function openSettings() {
    if (!settingsModal) return;
    var s = state.settings;
    settingsError.hidden = true;
    settingsError.textContent = '';
    apiKeyInput.value = s.apiKey || '';
    apiKeyInput.type = 'password';
    toggleKeyBtn.textContent = 'Show';
    if ($('baseUrlInput')) $('baseUrlInput').value = s.baseUrl || '';
    applyProviderToForm(s.provider, true, true);
    if (s.provider !== 'demo') {
      modelInput.value = s.model || (PROVIDERS[s.provider] && PROVIDERS[s.provider].defaultModel) || '';
    } else {
      modelInput.value = s.model || '';
    }
    if (memoryInput) memoryInput.value = (state.memory || []).join('\n');
    if ($('relayUrlInput')) $('relayUrlInput').value = s.relayUrl || '';
    if ($('maxOutputTokensInput')) $('maxOutputTokensInput').value = s.maxOutputTokens ? String(s.maxOutputTokens) : '';
    if ($('agentTokenBudgetInput')) $('agentTokenBudgetInput').value = s.agentTokenBudget ? String(s.agentTokenBudget) : '';
    if ($('inputPriceInput')) $('inputPriceInput').value = s.inputPrice ? String(s.inputPrice) : '';
    if ($('outputPriceInput')) $('outputPriceInput').value = s.outputPrice ? String(s.outputPrice) : '';
    if ($('cachedPriceInput')) $('cachedPriceInput').value = s.cachedPrice ? String(s.cachedPrice) : '';
    if ($('fallbackProviderSelect')) $('fallbackProviderSelect').value = s.fallbackProvider || '';
    if ($('fallbackModelInput')) $('fallbackModelInput').value = s.fallbackModel || '';
    if ($('fallbackApiKeyInput')) $('fallbackApiKeyInput').value = s.fallbackApiKey || '';
    if ($('githubRepoInput')) $('githubRepoInput').value = s.githubRepo || '';
    if ($('githubBranchInput')) $('githubBranchInput').value = s.githubBranch || 'main';
    if ($('githubWorkflowInput')) $('githubWorkflowInput').value = s.githubWorkflow || '';
    if ($('githubTokenInput')) $('githubTokenInput').value = s.githubToken || '';
    if ($('autoResumeCheckbox')) $('autoResumeCheckbox').checked = s.autoResume !== false;
    if ($('runnerUrlInput')) $('runnerUrlInput').value = s.runnerUrl || '';
    if ($('backupIncludeKeysCheckbox')) $('backupIncludeKeysCheckbox').checked = true;
    if ($('backupPassphraseInput')) $('backupPassphraseInput').value = '';
    openModal(settingsModal);
  }

  function closeSettings() {
    closeModal(settingsModal);
  }

  function saveSettingsFromForm() {
    var provider = providerSelect.value;
    if (!PROVIDERS[provider]) provider = 'demo';
    var meta = PROVIDERS[provider];
    var apiKey = apiKeyInput.value.trim();
    var model = modelInput.value.trim();
    var error = '';
    if (provider !== 'demo') {
      if (provider !== 'custom' && !apiKey) {
        error = 'Add your API key, or switch to Demo mode.';
      } else if (!model) {
        model = meta.defaultModel || '';
        if (!model) error = 'Add a model name.';
      }
    }
    var baseUrl = $('baseUrlInput') ? $('baseUrlInput').value.trim() : '';
    if (provider === 'custom') {
      if (!/^https?:\/\/[^\s]+$/i.test(baseUrl)) error = 'Add a valid base URL starting with https:// (for example https://api.deepseek.com/v1).';
    }
    var relayUrl = $('relayUrlInput') ? $('relayUrlInput').value.trim() : '';
    if (relayUrl && !/^https?:\/\/[^\s]+$/i.test(relayUrl)) error = 'The relay URL must start with https://.';
    var fallbackProvider = $('fallbackProviderSelect') ? $('fallbackProviderSelect').value : '';
    var fallbackApiKey = $('fallbackApiKeyInput') ? $('fallbackApiKeyInput').value.trim() : '';
    var fallbackModel = $('fallbackModelInput') ? $('fallbackModelInput').value.trim() : '';
    if (fallbackProvider) {
      if (!PROVIDERS[fallbackProvider]) error = 'Unknown fallback provider.';
      else if (!fallbackApiKey) error = 'Add the fallback provider API key, or set Fallback provider to None.';
      else if (!fallbackModel) {
        fallbackModel = PROVIDERS[fallbackProvider].defaultModel || '';
        if (!fallbackModel) error = 'Add a fallback model name.';
      }
    }
    var githubRepo = $('githubRepoInput') ? $('githubRepoInput').value.trim() : '';
    if (githubRepo && !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(githubRepo)) error = 'GitHub repo must look like owner/repo.';
    var githubBranch = $('githubBranchInput') ? $('githubBranchInput').value.trim() : '';
    githubBranch = githubBranch || 'main';
    var githubWorkflow = $('githubWorkflowInput') ? $('githubWorkflowInput').value.trim() : '';
    var githubToken = $('githubTokenInput') ? $('githubTokenInput').value.trim() : '';
    var autoResume = $('autoResumeCheckbox') ? $('autoResumeCheckbox').checked : true;
    var runnerUrl = $('runnerUrlInput') ? $('runnerUrlInput').value.trim() : '';
    if (runnerUrl && !/^https?:\/\/[^\s]+$/i.test(runnerUrl)) error = 'The code runner URL must start with https:// or http://.';
    if (githubRepo && !githubToken) error = 'Add a GitHub token for the configured repo, or clear the repo.';
    function readNum(id) {
      var el = $(id);
      if (!el) return 0;
      var n = Number(el.value);
      return isFinite(n) && n > 0 ? n : 0;
    }
    if (error) {
      settingsError.textContent = error;
      settingsError.hidden = false;
      return;
    }
    state.settings = {
      provider: provider,
      apiKey: apiKey,
      model: model || (meta.defaultModel || ''),
      docsType: state.settings.docsType,
      baseUrl: baseUrl.replace(/\/+$/, ''),
      relayUrl: relayUrl.replace(/\/+$/, ''),
      maxOutputTokens: Math.floor(readNum('maxOutputTokensInput')),
      agentTokenBudget: Math.floor(readNum('agentTokenBudgetInput')),
      inputPrice: readNum('inputPriceInput'),
      outputPrice: readNum('outputPriceInput'),
      cachedPrice: readNum('cachedPriceInput'),
      fallbackProvider: fallbackProvider,
      fallbackApiKey: fallbackApiKey,
      fallbackModel: fallbackModel,
      githubRepo: githubRepo,
      githubBranch: githubBranch,
      githubWorkflow: githubWorkflow,
      githubToken: githubToken,
      autoResume: autoResume,
      runnerUrl: runnerUrl.replace(/\/+$/, '')
    };
    if (memoryInput) {
      state.memory = memoryInput.value.split(/\r?\n+/).map(function (line) {
        return line.replace(/\s+/g, ' ').trim();
      }).filter(Boolean).slice(0, 40).map(function (line) {
        return line.slice(0, 240);
      });
      saveMemory();
    }
    saveSettings();
    updateProviderBadge();
    closeSettings();
    toast('Settings saved');
  }

  function clearAllData() {
    if (!window.confirm('Clear all chats, tasks, notes, decisions, memory, workspace files and settings on this device? This cannot be undone.')) return;
    if (voice) cancelVoice();
    if (state.streaming) stopStreaming(true);
    state.settings = defaultSettings();
    state.chats = {};
    MODE_ORDER.forEach(function (mode) {
      state.chats[mode] = { conversations: [], activeId: null };
    });
    state.tasks = [];
    state.notes = [];
    state.decisions = [];
    state.memory = [];
    state.workspace = [];
    state.autoChoice = 'auto';
    state.autoLast = '';
    state.autoQueue = [];
    editingDecisionId = null;
    editingTaskId = null;
    taskViewMode = 'list';
    calendarMonth = startOfMonth(new Date());
    selectedCalendarDate = todayISO();
    if (chatSearchInput) chatSearchInput.value = '';
    try {
      localStorage.removeItem(LS.settings);
      localStorage.removeItem(LS.chats);
      localStorage.removeItem(LS.tasks);
      localStorage.removeItem(LS.notes);
      localStorage.removeItem(LS.decisions);
      localStorage.removeItem(LS.memory);
      localStorage.removeItem(LS.workspace);
    } catch (e) {}
    closeNoteEditor();
    closeSettings();
    closeModal(chatsModal);
    if (workspaceModal) closeModal(workspaceModal);
    updateWorkspaceCount();
    updateQueueBar();
    clearPendingAttachments();
    applyView();
    toast('All data cleared');
  }

  function exportBackup() {
    var includeKeys = $('backupIncludeKeysCheckbox') ? !!$('backupIncludeKeysCheckbox').checked : true;
    var passphrase = $('backupPassphraseInput') ? $('backupPassphraseInput').value : '';
    var s = state.settings;
    var exportedSettings = {
      provider: s.provider,
      apiKey: s.apiKey,
      model: s.model,
      docsType: s.docsType,
      baseUrl: s.baseUrl,
      relayUrl: s.relayUrl,
      maxOutputTokens: s.maxOutputTokens,
      agentTokenBudget: s.agentTokenBudget,
      inputPrice: s.inputPrice,
      outputPrice: s.outputPrice,
      cachedPrice: s.cachedPrice,
      fallbackProvider: s.fallbackProvider,
      fallbackApiKey: s.fallbackApiKey,
      fallbackModel: s.fallbackModel,
      githubRepo: s.githubRepo,
      githubBranch: s.githubBranch,
      githubWorkflow: s.githubWorkflow,
      githubToken: s.githubToken
    };
    if (!includeKeys) {
      delete exportedSettings.apiKey;
      delete exportedSettings.fallbackApiKey;
      delete exportedSettings.githubToken;
    }
    var payload = {
      app: 'Bork',
      kind: 'bork-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        settings: exportedSettings,
        chats: state.chats,
        tasks: state.tasks,
        notes: state.notes,
        decisions: state.decisions,
        memory: state.memory,
        workspace: state.workspace
      }
    };
    var text = JSON.stringify(payload, null, 2);
    if (passphrase) {
      encryptBackupText(text, passphrase).then(function (encrypted) {
        EX.downloadText(encrypted, 'bork-backup-' + todayISO() + '.enc.json', 'application/json;charset=utf-8');
        toast('Encrypted backup exported');
      }).catch(function (err) {
        toast((err && err.message) ? err.message : 'Could not encrypt backup');
      });
      return;
    }
    EX.downloadText(text, 'bork-backup-' + todayISO() + '.json', 'application/json;charset=utf-8');
    toast('Backup exported');
  }

  function bytesToBase64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToBytes(text) {
    var bin = atob(text);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function backupCryptoKey(passphrase, salt) {
    var enc = new TextEncoder();
    var baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({
      name: 'PBKDF2',
      salt: salt,
      iterations: 100000,
      hash: 'SHA-256'
    }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  async function encryptBackupText(text, passphrase) {
    if (!window.crypto || !crypto.subtle) throw new Error('Encryption is not available in this browser.');
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var key = await backupCryptoKey(passphrase, salt);
    var cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(text));
    return JSON.stringify({
      app: 'Bork',
      kind: 'bork-backup-encrypted',
      version: 1,
      exportedAt: new Date().toISOString(),
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      data: bytesToBase64(new Uint8Array(cipher))
    }, null, 2);
  }

  async function decryptBackupText(text, passphrase) {
    if (!window.crypto || !crypto.subtle) throw new Error('Decryption is not available in this browser.');
    var obj = JSON.parse(text);
    var salt = base64ToBytes(obj.salt || '');
    var iv = base64ToBytes(obj.iv || '');
    var data = base64ToBytes(obj.data || '');
    var key = await backupCryptoKey(passphrase, salt);
    var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, data);
    return JSON.parse(new TextDecoder().decode(plain));
  }

  function normalizeBackup(parsed) {
    if (!parsed || typeof parsed !== 'object') throw new Error('That file isn\'t a valid Bork backup.');
    if (parsed.kind !== 'bork-backup' || parsed.version !== 1) throw new Error('That file isn\'t a supported Bork backup.');
    var data = parsed.data;
    if (!data || typeof data !== 'object') throw new Error('The backup is missing its data.');
    if (!data.settings || typeof data.settings !== 'object' ||
        !data.chats || typeof data.chats !== 'object' ||
        !Array.isArray(data.tasks) || !Array.isArray(data.notes) ||
        !Array.isArray(data.decisions) || !Array.isArray(data.memory)) {
      throw new Error('The backup is incomplete or damaged.');
    }
    return {
      settings: sanitizeBackupSettings(data.settings, state.settings),
      chats: sanitizeChatStore(data.chats),
      tasks: sanitizeBackupTasks(data.tasks),
      notes: sanitizeBackupNotes(data.notes),
      decisions: sanitizeBackupDecisions(data.decisions),
      memory: sanitizeBackupMemory(data.memory),
      workspace: sanitizeBackupWorkspace(data.workspace)
    };
  }

  async function importBackupFile(file) {
    if (!file) return;
    try {
      var text = await readFileAsText(file);
      var parsed;
      try {
        parsed = JSON.parse(text);
      } catch (e) {
        throw new Error('That file isn\'t valid JSON.');
      }
      if (parsed && parsed.kind === 'bork-backup-encrypted') {
        var plain = null;
        var lastError = '';
        for (var tryCount = 0; tryCount < 3; tryCount++) {
          var phrase = window.prompt(lastError ? 'Wrong passphrase — try again:' : 'Enter the backup passphrase:');
          if (phrase === null) return;
          if (!phrase) {
            lastError = 'Passphrase is required.';
            continue;
          }
          try {
            plain = await decryptBackupText(text, phrase);
            break;
          } catch (err) {
            lastError = 'Wrong passphrase or damaged backup.';
          }
        }
        if (!plain) throw new Error(lastError || 'Could not decrypt this backup.');
        parsed = plain;
      }
      var data = normalizeBackup(parsed);
      var confirmMsg = 'Replace all chats, tasks, notes, decisions, memory, workspace and settings on this device with this backup? This cannot be undone.';
      if (data.settings.apiKey && state.settings.apiKey && data.settings.apiKey !== state.settings.apiKey) {
        confirmMsg += ' It will also replace your current API key.';
      }
      if (!window.confirm(confirmMsg)) return;
      state.settings = data.settings;
      state.chats = data.chats;
      state.tasks = data.tasks;
      state.notes = data.notes;
      state.decisions = data.decisions;
      state.memory = data.memory;
      state.workspace = data.workspace;
      editingDecisionId = null;
      editingTaskId = null;
      taskViewMode = 'list';
      calendarMonth = startOfMonth(new Date());
      selectedCalendarDate = todayISO();
      saveSettings();
      saveChats();
      saveTasks();
      saveNotes();
      saveDecisions();
      saveMemory();
      saveWorkspace();
      clearPendingAttachments();
      closeNoteEditor();
      closeModal(chatsModal);
      closeSettings();
      toast('Backup restored — reloading…');
      setTimeout(function () { window.location.reload(); }, 400);
    } catch (err) {
      toast((err && err.message) ? err.message : 'Could not import this backup.');
    }
  }

  /* ---------- Tasks ---------- */

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function calendarDateStamp(year, month, day) {
    return year + '-' + pad2(month + 1) + '-' + pad2(day);
  }

  function parseCalendarDate(iso) {
    var parts = String(iso || '').split('-');
    if (parts.length !== 3) return null;
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return isNaN(d.getTime()) ? null : d;
  }

  function startOfMonth(date) {
    var d = date || new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  }

  function setTaskView(view) {
    if (view !== 'list' && view !== 'calendar') return;
    if (taskViewMode === view) return;
    editingTaskId = null;
    taskViewMode = view;
    renderTasks();
  }

  function changeCalendarMonth(delta) {
    editingTaskId = null;
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + delta, 1);
    var today = todayISO();
    var todayDate = parseCalendarDate(today);
    if (todayDate && todayDate.getFullYear() === calendarMonth.getFullYear() && todayDate.getMonth() === calendarMonth.getMonth()) {
      selectedCalendarDate = today;
    } else {
      selectedCalendarDate = calendarDateStamp(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    }
    renderTasks();
  }

  function focusTaskEditInput() {
    var container = taskViewMode === 'calendar' ? calendarDay : $('taskList');
    if (!container) return;
    var input = container.querySelector('.task-edit-input');
    if (!input) return;
    try {
      input.focus();
      input.select();
    } catch (e) {}
  }

  function makeTaskEditRow(task) {
    var li = document.createElement('li');
    li.className = 'task-item editing';
    li.innerHTML =
      '<form class="task-edit-form">' +
      '<input class="task-edit-input" type="text" maxlength="200" aria-label="Task name" autocomplete="off">' +
      '<div class="task-edit-grid">' +
      '<label class="task-field"><span class="task-field-label">Due date (optional)</span><input class="task-edit-due" type="date"></label>' +
      '<label class="task-field"><span class="task-field-label">Priority</span><select class="task-edit-priority"><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>' +
      '<label class="task-field task-field-note"><span class="task-field-label">Note (optional)</span><input class="task-edit-note" type="text" maxlength="300" placeholder="Details, context…" autocomplete="off"></label>' +
      '</div>' +
      '<div class="task-edit-actions"><button type="submit" class="btn small primary">Save</button><button type="button" class="btn small ghost task-edit-cancel">Cancel</button></div>' +
      '</form>';
    var form = li.querySelector('form');
    var textEl = li.querySelector('.task-edit-input');
    var dueEl = li.querySelector('.task-edit-due');
    var priEl = li.querySelector('.task-edit-priority');
    var noteEl = li.querySelector('.task-edit-note');
    textEl.value = task.text || '';
    dueEl.value = task.dueDate || '';
    priEl.value = normalizePriority(task.priority);
    noteEl.value = task.note || '';

    function cancel() {
      editingTaskId = null;
      renderTasks();
    }

    li.querySelector('.task-edit-cancel').addEventListener('click', cancel);
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancel();
      }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var value = textEl.value.trim();
      if (!value) {
        toast('Add a task name');
        try { textEl.focus(); } catch (err) {}
        return;
      }
      task.text = value.slice(0, 200);
      task.dueDate = normalizeDueDate(dueEl.value);
      task.priority = normalizePriority(priEl.value);
      task.note = noteEl.value.trim().slice(0, 300);
      editingTaskId = null;
      saveTasks();
      renderTasks();
      toast('Task updated');
    });
    return li;
  }

  function makeTaskItemElement(task, today) {
    if (editingTaskId === task.id) return makeTaskEditRow(task);
    var priority = normalizePriority(task.priority);
    var dueState = task.done ? '' : taskDueState(task, today);
    var li = document.createElement('li');
    li.className = 'task-item priority-' + priority
      + (task.done ? ' done' : '')
      + (dueState === 'overdue' ? ' overdue' : '');

    var cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!task.done;
    cb.setAttribute('aria-label', (task.done ? 'Mark as not done: ' : 'Mark as done: ') + task.text);
    cb.addEventListener('change', function () {
      task.done = cb.checked;
      saveTasks();
      renderTasks();
    });

    var body = document.createElement('div');
    body.className = 'task-body';

    var textEl = document.createElement('span');
    textEl.className = 'task-text';
    textEl.textContent = task.text;
    body.appendChild(textEl);

    var meta = document.createElement('div');
    meta.className = 'task-meta';

    var pChip = document.createElement('span');
    pChip.className = 'task-chip task-chip-priority priority-' + priority;
    pChip.textContent = priorityLabel(priority) + ' priority';
    meta.appendChild(pChip);

    if (task.dueDate) {
      var dueChip = document.createElement('span');
      dueChip.className = 'task-chip task-chip-due'
        + (!task.done && dueState === 'overdue' ? ' overdue' : '')
        + (!task.done && dueState === 'today' ? ' today' : '');
      if (!task.done && dueState === 'overdue') {
        dueChip.textContent = 'Overdue · ' + formatTaskDue(task.dueDate);
      } else if (!task.done && dueState === 'today') {
        dueChip.textContent = 'Due today';
      } else {
        dueChip.textContent = 'Due ' + formatTaskDue(task.dueDate);
      }
      meta.appendChild(dueChip);
    }

    body.appendChild(meta);

    if (task.note) {
      var noteEl = document.createElement('p');
      noteEl.className = 'task-note';
      noteEl.textContent = task.note;
      body.appendChild(noteEl);
    }

    var actions = document.createElement('div');
    actions.className = 'task-row-actions';

    var edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'task-edit';
    edit.setAttribute('aria-label', 'Edit task: ' + task.text);
    edit.innerHTML = ICONS.edit;
    edit.addEventListener('click', function () {
      editingTaskId = task.id;
      renderTasks();
    });

    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'task-del';
    del.setAttribute('aria-label', 'Delete task: ' + task.text);
    del.innerHTML = ICONS.trash;
    del.addEventListener('click', function () {
      state.tasks = state.tasks.filter(function (t) { return t.id !== task.id; });
      if (editingTaskId === task.id) editingTaskId = null;
      saveTasks();
      renderTasks();
    });

    actions.appendChild(edit);
    actions.appendChild(del);
    li.appendChild(cb);
    li.appendChild(body);
    li.appendChild(actions);
    return li;
  }

  function renderTaskCalendar(today) {
    if (!calendarGrid || !calendarDay || !calendarMonthLabel) return;
    var year = calendarMonth.getFullYear();
    var month = calendarMonth.getMonth();
    calendarMonthLabel.textContent = calendarMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

    var byDate = {};
    state.tasks.forEach(function (task) {
      if (!task.dueDate) return;
      if (!byDate[task.dueDate]) byDate[task.dueDate] = [];
      byDate[task.dueDate].push(task);
    });

    calendarGrid.innerHTML = '';
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(function (name) {
      var wd = document.createElement('div');
      wd.className = 'calendar-weekday';
      wd.textContent = name;
      calendarGrid.appendChild(wd);
    });

    var firstDay = new Date(year, month, 1).getDay();
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    var totalSlots = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    var i;
    for (i = 0; i < firstDay; i++) {
      var blank = document.createElement('div');
      blank.className = 'calendar-cell empty';
      blank.setAttribute('aria-hidden', 'true');
      calendarGrid.appendChild(blank);
    }
    for (var day = 1; day <= daysInMonth; day++) {
      (function (dayNum) {
        var dateKey = calendarDateStamp(year, month, dayNum);
        var dayTasks = byDate[dateKey] || [];
        var openOnDay = dayTasks.filter(function (t) { return !t.done; });
        var overdueTasks = openOnDay.filter(function (t) { return dateKey < today; });
        var cell = document.createElement('button');
        cell.type = 'button';
        var cls = 'calendar-cell';
        if (dateKey === today) cls += ' today';
        if (overdueTasks.length) cls += ' overdue';
        if (dateKey === selectedCalendarDate) cls += ' selected';
        if (dayTasks.length) cls += ' has-tasks';
        cell.className = cls;
        cell.dataset.date = dateKey;
        var num = document.createElement('span');
        num.className = 'calendar-day-num';
        num.textContent = String(dayNum);
        cell.appendChild(num);
        if (dayTasks.length) {
          var dots = document.createElement('span');
          dots.className = 'calendar-dots';
          var dotCount = Math.min(3, dayTasks.length);
          for (var d = 0; d < dotCount; d++) dots.appendChild(document.createElement('i'));
          cell.appendChild(dots);
        }
        var labelBits = [calendarMonth.toLocaleDateString(undefined, { month: 'long' }) + ' ' + dayNum];
        if (dayTasks.length) labelBits.push(dayTasks.length + (dayTasks.length === 1 ? ' task' : ' tasks'));
        if (dateKey === today) labelBits.push('today');
        if (overdueTasks.length) labelBits.push(overdueTasks.length + ' overdue');
        cell.setAttribute('aria-label', labelBits.join(', '));
        cell.addEventListener('click', function () {
          editingTaskId = null;
          selectedCalendarDate = dateKey;
          renderTaskCalendar(today);
        });
        calendarGrid.appendChild(cell);
      })(day);
    }
    var remaining = totalSlots - firstDay - daysInMonth;
    for (i = 0; i < remaining; i++) {
      var endBlank = document.createElement('div');
      endBlank.className = 'calendar-cell empty';
      endBlank.setAttribute('aria-hidden', 'true');
      calendarGrid.appendChild(endBlank);
    }

    calendarDay.innerHTML = '';
    var selectedDate = parseCalendarDate(selectedCalendarDate) || new Date(year, month, 1);
    var dayTitle = document.createElement('div');
    dayTitle.className = 'calendar-day-title';
    dayTitle.textContent = selectedDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
    calendarDay.appendChild(dayTitle);
    var selectedTasks = sortTasksForDisplay(byDate[selectedCalendarDate] || [], today);
    if (!selectedTasks.length) {
      var emptyDay = document.createElement('div');
      emptyDay.className = 'calendar-day-empty';
      emptyDay.textContent = state.tasks.length ? 'No tasks due this day.' : 'No tasks yet — switch to List to add one.';
      calendarDay.appendChild(emptyDay);
    } else {
      var dayList = document.createElement('ul');
      dayList.className = 'task-list';
      selectedTasks.forEach(function (task) {
        dayList.appendChild(makeTaskItemElement(task, today));
      });
      calendarDay.appendChild(dayList);
    }
    focusTaskEditInput();
  }

  function renderTasks() {
    var list = $('taskList');
    var summary = $('tasksSummary');
    var taskForm = $('taskForm');
    var taskCalendar = $('taskCalendar');
    var today = todayISO();
    var doneCount = 0;
    var overdueCount = 0;
    var hasOpen = false;
    state.tasks.forEach(function (t) {
      if (t.done) {
        doneCount++;
      } else {
        hasOpen = true;
        if (t.dueDate && t.dueDate < today) overdueCount++;
      }
    });

    if (summary) {
      if (!state.tasks.length) summary.textContent = 'Nothing here yet.';
      else summary.textContent = doneCount + ' of ' + state.tasks.length + ' done' + (overdueCount ? ' · ' + overdueCount + ' overdue' : '');
    }

    var showCalendar = taskViewMode === 'calendar';
    if (taskForm) taskForm.hidden = showCalendar;
    if (list) list.hidden = showCalendar;
    if (taskCalendar) taskCalendar.hidden = !showCalendar;

    var clearBtn = $('clearDoneBtn');
    var planBtn = $('planDayBtn');
    if (clearBtn) {
      clearBtn.hidden = showCalendar;
      clearBtn.disabled = doneCount === 0;
    }
    if (planBtn) {
      planBtn.hidden = showCalendar;
      planBtn.disabled = !hasOpen;
    }
    document.querySelectorAll('#taskViewToggle [data-task-view]').forEach(function (btn) {
      var on = btn.dataset.taskView === taskViewMode;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    if (showCalendar) {
      renderTaskCalendar(today);
      return;
    }
    if (!state.tasks.length) {
      list.innerHTML = '<li class="empty-list">No tasks yet. Add one above and I\'ll help you plan around it.</li>';
    } else {
      list.innerHTML = '';
      var ordered = sortTasksForDisplay(state.tasks, today);
      ordered.forEach(function (task) {
        list.appendChild(makeTaskItemElement(task, today));
      });
    }
    focusTaskEditInput();
  }

  function planMyDay() {
    if (state.streaming) {
      toast('Wait for the current reply to finish');
      return;
    }
    var today = todayISO();
    var open = sortTasksForDisplay(state.tasks, today).filter(function (t) { return !t.done; });
    if (!open.length) {
      toast('Add a task first');
      return;
    }
    setPersonalTab('assistant');
    var lines = open.map(function (t) {
      var bits = ['priority: ' + priorityLabel(t.priority)];
      if (t.dueDate) {
        var dueState = taskDueState(t, today);
        bits.push('due: ' + t.dueDate + (dueState === 'overdue' ? ' (overdue)' : dueState === 'today' ? ' (due today)' : ''));
      }
      if (t.note) bits.push('note: ' + t.note);
      return '- ' + t.text + ' — ' + bits.join('; ');
    }).join('\n');
    sendMessage('Help me plan my day. Here are my tasks, with priority and due date where set:\n' + lines + '\n\nPlease suggest a simple, realistic plan with priorities and time blocks.');
  }

  /* ---------- Notes ---------- */

  function formatDate(ts) {
    try {
      return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch (e) {
      return '';
    }
  }

  function renderNotes() {
    var list = $('notesList');
    if (!list) return;
    if (!state.notes.length) {
      list.innerHTML = '<div class="empty-list">No notes yet. Tap "New note" to jot something down.</div>';
      return;
    }
    list.innerHTML = '';
    var sorted = state.notes.slice().sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
    sorted.forEach(function (note) {
      var card = document.createElement('div');
      card.className = 'note-card';
      card.innerHTML =
        '<div class="note-head"><div class="note-title"></div><div class="note-date"></div></div>' +
        '<p class="note-preview"></p>' +
        '<div class="note-actions">' +
        '<button type="button" class="btn small ghost" data-act="edit">Edit</button>' +
        '<button type="button" class="btn small danger" data-act="delete">Delete</button>' +
        '</div>';

      card.querySelector('.note-title').textContent = note.title || 'Untitled note';
      card.querySelector('.note-date').textContent = formatDate(note.updatedAt);
      var body = note.body || '';
      card.querySelector('.note-preview').textContent = body.length > 180 ? body.slice(0, 180) + '…' : body;

      card.querySelector('[data-act="edit"]').addEventListener('click', function () {
        openNoteEditor(note.id);
      });
      card.querySelector('[data-act="delete"]').addEventListener('click', function () {
        if (!window.confirm('Delete this note?')) return;
        state.notes = state.notes.filter(function (n) { return n.id !== note.id; });
        saveNotes();
        if (editingNoteId === note.id) closeNoteEditor();
        renderNotes();
      });

      list.appendChild(card);
    });
  }

  function openNoteEditor(noteId) {
    editingNoteId = noteId || null;
    var note = null;
    if (noteId) {
      for (var i = 0; i < state.notes.length; i++) {
        if (state.notes[i].id === noteId) {
          note = state.notes[i];
          break;
        }
      }
    }
    var editor = $('noteEditor');
    var titleInput = $('noteTitle');
    var bodyInput = $('noteBody');
    editor.hidden = false;
    titleInput.value = note ? (note.title || '') : '';
    bodyInput.value = note ? (note.body || '') : '';
    try { titleInput.focus(); } catch (e) {}
  }

  function closeNoteEditor() {
    editingNoteId = null;
    var editor = $('noteEditor');
    if (editor) editor.hidden = true;
    var titleInput = $('noteTitle');
    var bodyInput = $('noteBody');
    if (titleInput) titleInput.value = '';
    if (bodyInput) bodyInput.value = '';
  }

  function saveNoteFromEditor() {
    var titleInput = $('noteTitle');
    var bodyInput = $('noteBody');
    var title = titleInput.value.trim();
    var body = bodyInput.value.trim();
    if (!title && !body) {
      toast('Add a title or some text');
      return;
    }
    var now = Date.now();
    if (editingNoteId) {
      var note = null;
      for (var i = 0; i < state.notes.length; i++) {
        if (state.notes[i].id === editingNoteId) {
          note = state.notes[i];
          break;
        }
      }
      if (note) {
        note.title = title || 'Untitled note';
        note.body = body;
        note.updatedAt = now;
      }
    } else {
      state.notes.push({ id: uid(), title: title || 'Untitled note', body: body, updatedAt: now });
    }
    saveNotes();
    closeNoteEditor();
    renderNotes();
    toast('Note saved');
  }

  /* ---------- Events ---------- */

  function bindEvents() {
    document.querySelectorAll('.open-chats-btn').forEach(function (btn) {
      btn.addEventListener('click', openChats);
    });
    document.querySelectorAll('.new-chat-btn').forEach(function (btn) {
      btn.addEventListener('click', newChat);
    });
    document.querySelectorAll('.open-settings-btn').forEach(function (btn) {
      btn.addEventListener('click', openSettings);
    });
    document.querySelectorAll('.provider-badge').forEach(function (btn) {
      btn.addEventListener('click', openSettings);
    });
    if ($('openWorkspaceBtn')) $('openWorkspaceBtn').addEventListener('click', openWorkspaceModal);
    if ($('closeWorkspaceBtn')) $('closeWorkspaceBtn').addEventListener('click', closeWorkspaceModal);

    document.querySelectorAll('#docsBar [data-doctype]').forEach(function (btn) {
      btn.addEventListener('click', function () { setDocsType(btn.dataset.doctype); });
    });

    document.querySelectorAll('#personalTabs [data-ptab]').forEach(function (btn) {
      btn.addEventListener('click', function () { setPersonalTab(btn.dataset.ptab); });
    });

    document.querySelectorAll('#taskViewToggle [data-task-view]').forEach(function (btn) {
      btn.addEventListener('click', function () { setTaskView(btn.dataset.taskView); });
    });
    if ($('calendarPrevBtn')) {
      $('calendarPrevBtn').addEventListener('click', function () { changeCalendarMonth(-1); });
    }
    if ($('calendarNextBtn')) {
      $('calendarNextBtn').addEventListener('click', function () { changeCalendarMonth(1); });
    }
    if (chatSearchInput) chatSearchInput.addEventListener('input', renderChatsList);
    if (clearChatSearchBtn) {
      clearChatSearchBtn.addEventListener('click', function () {
        if (chatSearchInput) {
          chatSearchInput.value = '';
          try { chatSearchInput.focus(); } catch (e) {}
        }
        renderChatsList();
      });
    }

    attachBtn.addEventListener('click', function () {
      if (state.streaming) return;
      fileInput.click();
    });

    micBtn.addEventListener('click', toggleVoice);

    fileInput.addEventListener('change', function () {
      var files = fileInput.files ? Array.prototype.slice.call(fileInput.files) : [];
      fileInput.value = '';
      if (!files.length) return;
      addFiles(files);
    });

    composer.addEventListener('submit', function (e) {
      e.preventDefault();
      if (state.streaming) stopStreaming();
      else submitComposer();
    });

    sendBtn.addEventListener('click', function () {
      if (state.streaming) stopStreaming();
      else submitComposer();
    });

    input.addEventListener('input', function () {
      autoGrow();
      sendBtn.classList.toggle('idle', !state.streaming && !input.value.trim() && pendingAttachments.length === 0);
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (state.streaming) {
          if ((state.mode === 'auto' || state.mode === 'code') && state.live && state.live.agent && !voice) {
            var qText = input.value.trim();
            var qAtts = pendingAttachments.slice();
            if (qText || qAtts.length) {
              queueAutoMessage(qText, qAtts);
              input.value = '';
              autoGrow();
              clearPendingAttachments();
              toast('Queued for the next run');
            }
          }
          return;
        }
        submitComposer();
      }
    });

    if (clearQueueBtn) {
      clearQueueBtn.addEventListener('click', function () {
        state.autoQueue = [];
        updateQueueBar();
        toast('Queue cleared');
      });
    }

    $('taskForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var ti = $('taskInput');
      var text = ti.value.trim();
      if (!text) return;
      var dueInput = $('taskDueInput');
      var prioritySelect = $('taskPrioritySelect');
      var noteInput = $('taskNoteInput');
      var dueDate = normalizeDueDate(dueInput ? dueInput.value : '');
      var priority = normalizePriority(prioritySelect ? prioritySelect.value : 'medium');
      var note = noteInput ? noteInput.value.trim().slice(0, 300) : '';
      state.tasks.push({
        id: uid(),
        text: text,
        done: false,
        createdAt: Date.now(),
        dueDate: dueDate,
        priority: priority,
        note: note
      });
      saveTasks();
      ti.value = '';
      if (dueInput) dueInput.value = '';
      if (prioritySelect) prioritySelect.value = 'medium';
      if (noteInput) noteInput.value = '';
      renderTasks();
      try { ti.focus(); } catch (err) {}
    });

    $('clearDoneBtn').addEventListener('click', function () {
      state.tasks = state.tasks.filter(function (t) { return !t.done; });
      if (editingTaskId && !state.tasks.some(function (t) { return t.id === editingTaskId; })) editingTaskId = null;
      saveTasks();
      renderTasks();
    });

    $('planDayBtn').addEventListener('click', planMyDay);

    $('newNoteBtn').addEventListener('click', function () { openNoteEditor(null); });
    $('saveNoteBtn').addEventListener('click', saveNoteFromEditor);
    $('cancelNoteBtn').addEventListener('click', closeNoteEditor);

    $('letterForm').addEventListener('submit', function (e) {
      e.preventDefault();
      submitLetterForm();
    });
    $('letterClearBtn').addEventListener('click', clearLetterForm);

    $('decisionForm').addEventListener('submit', function (e) {
      e.preventDefault();
      askDecision();
    });
    $('decisionAskBtn').addEventListener('click', askDecision);
    $('decisionSaveBtn').addEventListener('click', function () { saveDecisionFromForm(true); });
    $('decisionNewBtn').addEventListener('click', function () {
      clearDecisionForm();
      if (decisionPanel) decisionPanel.open = true;
    });

    $('videoReviewForm').addEventListener('submit', function (e) {
      e.preventDefault();
      submitVideoReviewForm();
    });
    $('videoMakeForm').addEventListener('submit', function (e) {
      e.preventDefault();
      submitVideoMakeForm();
    });
    $('videoDownloadBtn').addEventListener('click', downloadGeneratedVideo);
    if (videoPreview) {
      videoPreview.addEventListener('play', speakVideoNarration);
      videoPreview.addEventListener('pause', stopVideoNarration);
      videoPreview.addEventListener('ended', stopVideoNarration);
    }

    if (clearMemoryBtn) {
      clearMemoryBtn.addEventListener('click', function () {
        if (memoryInput) memoryInput.value = '';
      });
    }

    providerSelect.addEventListener('change', function () {
      settingsError.hidden = true;
      settingsError.textContent = '';
      applyProviderToForm(providerSelect.value, false);
    });

    toggleKeyBtn.addEventListener('click', function () {
      var show = apiKeyInput.type === 'password';
      apiKeyInput.type = show ? 'text' : 'password';
      toggleKeyBtn.textContent = show ? 'Hide' : 'Show';
    });

    var githubImportBtn = $('githubImportBtn');
    if (githubImportBtn) {
      githubImportBtn.addEventListener('click', async function () {
        if (!window.BorkAgent || !window.BorkAgent.TOOLS || !window.BorkAgent.TOOLS.github_import_repo) return;
        var original = githubImportBtn.textContent;
        githubImportBtn.disabled = true;
        githubImportBtn.textContent = 'Importing…';
        try {
          var res = await window.BorkAgent.TOOLS.github_import_repo.run({});
          if (res && res.ok) {
            toast(res.summary ? String(res.summary).split('\n')[0] : 'Repo imported into Workspace');
          } else {
            toast((res && res.error) ? res.error : 'Import failed');
          }
        } catch (err) {
          toast((err && err.message) ? err.message : 'Import failed');
        }
        githubImportBtn.disabled = false;
        githubImportBtn.textContent = original;
      });
    }

    if ($('exportBackupBtn')) $('exportBackupBtn').addEventListener('click', exportBackup);
    if ($('importBackupBtn')) {
      $('importBackupBtn').addEventListener('click', function () {
        if (backupFileInput) backupFileInput.click();
      });
    }
    if (backupFileInput) {
      backupFileInput.addEventListener('change', function () {
        var files = backupFileInput.files ? Array.prototype.slice.call(backupFileInput.files) : [];
        backupFileInput.value = '';
        if (!files.length) return;
        importBackupFile(files[0]);
      });
    }

    $('saveSettingsBtn').addEventListener('click', saveSettingsFromForm);
    $('cancelSettingsBtn').addEventListener('click', closeSettings);
    $('closeSettingsBtn').addEventListener('click', closeSettings);
    $('clearDataBtn').addEventListener('click', clearAllData);

    $('closePreviewBtn').addEventListener('click', function () {
      closeModal(previewModal);
    });
    $('closeChatsBtn').addEventListener('click', closeChats);

    [settingsModal, previewModal, chatsModal, workspaceModal].forEach(function (modal) {
      if (!modal) return;
      modal.addEventListener('click', function (e) {
        if (e.target !== modal) return;
        if (modal === settingsModal) closeSettings();
        else if (modal === workspaceModal) closeWorkspaceModal();
        else closeModal(modal);
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (workspaceModal && !workspaceModal.hidden) {
        closeWorkspaceModal();
      } else if (previewModal && !previewModal.hidden) {
        closeModal(previewModal);
      } else if (settingsModal && !settingsModal.hidden) {
        closeSettings();
      } else if (chatsModal && !chatsModal.hidden) {
        closeChats();
      }
    });
  }

  function init() {
    if (window.BorkAgent && typeof window.BorkAgent.init === 'function') {
      window.BorkAgent.init(agentContext());
    }
    normalizeInterruptedRuns();
    initNav();
    initAutoBar();
    bindEvents();
    updateProviderBadge();
    updateWorkspaceCount();
    applyView();
    autoResumeInterrupted();
  }

  init();
})();
