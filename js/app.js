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
    notes: 'bork.notes.v1'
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
    } catch (e) {}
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
    send: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
    stop: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
    trash: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>'
  };

  /* ---------- System prompts ---------- */

  var GENERAL_SYSTEM = `You are Bork, a warm, sharp, all-around AI assistant. You help with anything: questions, research, writing, planning, everyday problems, coding, documents and design. Be direct and practical. Use Markdown only when it helps readability. When you're unsure, say so and give your best recommendation. Reply in the same language the user writes in, including Taglish or Filipino.`;

  var CODE_SYSTEM = `You are Bork in Code mode — a senior software engineer. Write clean, correct, production-quality code. Always wrap code in fenced code blocks with the correct language tag. Briefly explain what the code does and how to use it. Point out edge cases and pitfalls when relevant. If the user shares an error, explain the likely cause and give a concrete fix. Prefer standard libraries and simple solutions. Reply in the user's language (including Taglish or Filipino).`;

  var DESIGN_SYSTEM = `You are Bork in Design mode — a product designer and front-end developer with great taste. The user describes a page, poster, logo or app screen. Return ONE complete, self-contained HTML document inside a single \`\`\`html code block. Use inline CSS and inline SVG (or CSS art) only — no external images, fonts, scripts or CDN links. Make it visually polished: strong typographic hierarchy, balanced spacing, a clear color palette, and a responsive layout. Use real content where the user gives it; otherwise use tasteful placeholder copy. If asked for a logo, create a clean inline SVG logo and present it elegantly. Keep everything inside that one HTML file. Do not add commentary outside the code block.`;

  var PERSONAL_SYSTEM = `You are Bork in Personal mode — a warm, practical daily assistant. Help with to-do lists, planning, habits, reminders, notes, decisions and everyday life admin. Be encouraging but realistic. Keep answers short and actionable: prefer checklists, timelines and clear next steps. If the user shares tasks, help them prioritise. Reply in the user's language (including Taglish or Filipino).`;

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

  var MODE_ORDER = ['general', 'code', 'docs', 'design', 'personal'];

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
    code: {
      label: 'Code',
      title: 'Code',
      subtitle: 'Write, debug, explain and refactor code in any language.',
      placeholder: 'Describe what you want to build or paste code to fix…',
      emptyTitle: 'Let\'s build something.',
      emptyText: 'Ask for a function, paste an error, or get code explained line by line. I can work in any language.',
      chips: ['Write a debounce function in JavaScript', 'Write a Python script to rename files in bulk', 'Explain what a REST API is with an example', 'Review this SQL query for a slow join'],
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

  function loadSettings() {
    var raw = loadJSON(LS.settings, null);
    var out = { provider: 'demo', apiKey: '', model: '', docsType: 'docx' };
    if (raw && typeof raw === 'object') {
      if (raw.provider && PROVIDERS[raw.provider]) out.provider = raw.provider;
      if (typeof raw.apiKey === 'string') out.apiKey = raw.apiKey;
      if (typeof raw.model === 'string') out.model = raw.model;
      if (raw.docsType === 'docx' || raw.docsType === 'pdf' || raw.docsType === 'pptx' || raw.docsType === 'xlsx') out.docsType = raw.docsType;
    }
    if (out.provider !== 'demo' && !out.model) out.model = PROVIDERS[out.provider].defaultModel || '';
    return out;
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

  function loadChats() {
    var raw = loadJSON(LS.chats, null);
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

  function loadTasks() {
    var raw = loadJSON(LS.tasks, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (t) {
      return t && typeof t.text === 'string' && t.text.trim();
    }).map(function (t) {
      return {
        id: t.id || uid(),
        text: t.text,
        done: !!t.done,
        createdAt: t.createdAt || Date.now()
      };
    });
  }

  function loadNotes() {
    var raw = loadJSON(LS.notes, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (n) {
      return n && (typeof n.body === 'string' || typeof n.title === 'string');
    }).map(function (n) {
      return {
        id: n.id || uid(),
        title: typeof n.title === 'string' ? n.title : '',
        body: typeof n.body === 'string' ? n.body : '',
        updatedAt: n.updatedAt || Date.now()
      };
    });
  }

  var state = {
    mode: 'general',
    personalTab: 'assistant',
    settings: loadSettings(),
    chats: loadChats(),
    tasks: loadTasks(),
    notes: loadNotes(),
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

  var editingNoteId = null;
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
        actions1.appendChild(makeActionButton('Download PowerPoint', 'primary', function () {
          downloadResult(EX.exportPptx(content, base));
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

  function renderDesignBubble(bubble, msg) {
    var content = msg.content || '';
    var html = EX.extractDesignHtml(content);
    if (!html) {
      bubble.innerHTML = '<div class="md">' + MD.render(content) + '</div>';
      attachCodeButtons(bubble);
      return;
    }
    var doc = EX.ensureHtmlDoc(html);
    var base = EX.baseFromHtml(html, 'bork-design');
    bubble.innerHTML =
      '<div class="design-card">' +
      '<div class="design-preview"><iframe sandbox="allow-scripts allow-modals allow-popups allow-forms" title="Design preview"></iframe></div>' +
      '<div class="actions">' +
      '<button type="button" class="btn small primary" data-act="open">Open full preview</button>' +
      '<button type="button" class="btn small ghost" data-act="download">Download HTML</button>' +
      '<button type="button" class="btn small ghost" data-act="copy">Copy HTML</button>' +
      '</div>' +
      '<details class="design-code"><summary>View code</summary><pre><code></code></pre></details>' +
      '<p class="design-note">Live preview — generated by Bork.</p>' +
      '</div>';

    var frame = bubble.querySelector('iframe');
    if (frame) frame.srcdoc = doc;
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
  }

  /* ---------- Message elements ---------- */

  function renderUserBubble(bubble, msg) {
    bubble.textContent = '';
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

    var avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = msg.role === 'user' ? 'Y' : 'B';

    var bubble = document.createElement('div');
    bubble.className = 'bubble';

    el.appendChild(avatar);
    el.appendChild(bubble);

    if (msg.role === 'user') {
      renderUserBubble(bubble, msg);
    } else if (isError) {
      bubble.innerHTML = '<div class="err-title">Couldn\'t get a reply</div><div class="err-text"></div>';
      bubble.querySelector('.err-text').textContent = msg.content || '';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small ghost';
      btn.textContent = 'Open settings';
      btn.addEventListener('click', openSettings);
      bubble.appendChild(btn);
    } else if (mode === 'docs') {
      renderDocsBubble(bubble, msg);
    } else if (mode === 'design') {
      renderDesignBubble(bubble, msg);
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

  function systemFor(mode, docsType) {
    if (mode === 'docs') return docsSystem(docsType || state.settings.docsType);
    return MODES[mode].system;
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
    var streamingHere = !!(state.streaming && state.live && state.live.mode === mode && active && state.live.convId === active.id);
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
    var docsType = mode === 'docs' ? state.settings.docsType : null;
    var conv = ensureActiveConversation(mode);
    var convId = conv.id;

    var userMsg = { id: uid(), role: 'user', content: text };
    if (attachments.length) userMsg.attachments = attachments;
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
        system: systemFor(mode, docsType),
        messages: history,
        mode: mode,
        docsType: docsType,
        signal: state.abortController.signal,
        onToken: function (token) {
          if (!state.live || state.live.mode !== mode || state.live.convId !== convId) return;
          state.live.text += token;
          updateLiveBubble();
          scrollToBottom(false);
        }
      });
      var content = String(full || '').trim();
      if (!content) throw new Error('The model returned an empty response. Try again.');
      var meta = mode === 'docs' ? { docsType: docsType } : {};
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
            var partialMeta = mode === 'docs' ? { docsType: docsType } : {};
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
    updateComposerState();

    if (showChat) renderMessages();
    if (mode === 'personal' && state.personalTab === 'tasks') renderTasks();
    if (mode === 'personal' && state.personalTab === 'notes') renderNotes();
  }

  function switchMode(mode) {
    if (!MODES[mode] || state.mode === mode) return;
    if (voice) cancelVoice();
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
    renderChatsList();
    openModal(chatsModal);
  }

  function closeChats() {
    closeModal(chatsModal);
  }

  function renderChatsList() {
    var mode = state.mode;
    var box = state.chats[mode];
    if (!chatsList || !chatsSubtitle) return;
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
    convs.forEach(function (conv) {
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

  /* ---------- Settings modal ---------- */

  function applyProviderToForm(provider, keepModel) {
    var meta = PROVIDERS[provider] || PROVIDERS.demo;
    var isDemo = provider === 'demo';
    providerSelect.value = provider;
    apiKeyInput.disabled = isDemo;
    modelInput.disabled = isDemo;
    toggleKeyBtn.disabled = isDemo;
    keyField.classList.toggle('disabled', isDemo);
    modelField.classList.toggle('disabled', isDemo);
    apiKeyInput.placeholder = isDemo ? 'Not needed in Demo mode' : (meta.keyHint ? 'e.g. ' + meta.keyHint : 'Paste your API key');
    modelInput.placeholder = isDemo ? 'bork-demo' : (meta.modelsHint ? 'e.g. ' + meta.modelsHint : 'Model name');
    keyHint.textContent = isDemo
      ? 'Demo mode works without a key.'
      : 'Stored only on this device — sent straight to ' + meta.label + '.';
    modelHint.textContent = isDemo
      ? 'Demo mode crafts local sample responses.'
      : (meta.modelsHint ? 'Suggested: ' + meta.modelsHint : '');
    if (!keepModel) {
      modelInput.value = isDemo ? (state.settings.model || '') : (meta.defaultModel || '');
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
    applyProviderToForm(s.provider, true);
    if (s.provider !== 'demo') {
      modelInput.value = s.model || (PROVIDERS[s.provider] && PROVIDERS[s.provider].defaultModel) || '';
    } else {
      modelInput.value = s.model || '';
    }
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
      if (!apiKey) {
        error = 'Add your API key, or switch to Demo mode.';
      } else if (!model) {
        model = meta.defaultModel || '';
        if (!model) error = 'Add a model name.';
      }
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
      docsType: state.settings.docsType
    };
    saveSettings();
    updateProviderBadge();
    closeSettings();
    toast('Settings saved');
  }

  function clearAllData() {
    if (!window.confirm('Clear all chats, tasks, notes and settings on this device? This cannot be undone.')) return;
    if (voice) cancelVoice();
    if (state.streaming) stopStreaming(true);
    state.settings = { provider: 'demo', apiKey: '', model: '', docsType: 'docx' };
    state.chats = {};
    MODE_ORDER.forEach(function (mode) {
      state.chats[mode] = { conversations: [], activeId: null };
    });
    state.tasks = [];
    state.notes = [];
    try {
      localStorage.removeItem(LS.settings);
      localStorage.removeItem(LS.chats);
      localStorage.removeItem(LS.tasks);
      localStorage.removeItem(LS.notes);
    } catch (e) {}
    closeNoteEditor();
    closeSettings();
    closeModal(chatsModal);
    clearPendingAttachments();
    applyView();
    toast('All data cleared');
  }

  /* ---------- Tasks ---------- */

  function renderTasks() {
    var list = $('taskList');
    var summary = $('tasksSummary');
    var doneCount = 0;
    var hasOpen = false;
    state.tasks.forEach(function (t) {
      if (t.done) doneCount++;
      else hasOpen = true;
    });

    if (!state.tasks.length) {
      list.innerHTML = '<li class="empty-list">No tasks yet. Add one above and I\'ll help you plan around it.</li>';
      summary.textContent = 'Nothing here yet.';
    } else {
      summary.textContent = doneCount + ' of ' + state.tasks.length + ' done';
      list.innerHTML = '';
      state.tasks.forEach(function (task) {
        var li = document.createElement('li');
        li.className = 'task-item' + (task.done ? ' done' : '');

        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !!task.done;
        cb.setAttribute('aria-label', (task.done ? 'Mark as not done: ' : 'Mark as done: ') + task.text);
        cb.addEventListener('change', function () {
          task.done = cb.checked;
          saveTasks();
          renderTasks();
        });

        var span = document.createElement('span');
        span.className = 'task-text';
        span.textContent = task.text;

        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'task-del';
        del.setAttribute('aria-label', 'Delete task: ' + task.text);
        del.innerHTML = ICONS.trash;
        del.addEventListener('click', function () {
          state.tasks = state.tasks.filter(function (t) { return t.id !== task.id; });
          saveTasks();
          renderTasks();
        });

        li.appendChild(cb);
        li.appendChild(span);
        li.appendChild(del);
        list.appendChild(li);
      });
    }

    var clearBtn = $('clearDoneBtn');
    var planBtn = $('planDayBtn');
    if (clearBtn) clearBtn.disabled = doneCount === 0;
    if (planBtn) planBtn.disabled = !hasOpen;
  }

  function planMyDay() {
    if (state.streaming) {
      toast('Wait for the current reply to finish');
      return;
    }
    var open = state.tasks.filter(function (t) { return !t.done; });
    if (!open.length) {
      toast('Add a task first');
      return;
    }
    setPersonalTab('assistant');
    var lines = open.map(function (t) { return '- ' + t.text; }).join('\n');
    sendMessage('Help me plan my day. Here are my tasks:\n' + lines + '\n\nPlease suggest a simple, realistic plan with priorities and time blocks.');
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

    document.querySelectorAll('#docsBar [data-doctype]').forEach(function (btn) {
      btn.addEventListener('click', function () { setDocsType(btn.dataset.doctype); });
    });

    document.querySelectorAll('#personalTabs [data-ptab]').forEach(function (btn) {
      btn.addEventListener('click', function () { setPersonalTab(btn.dataset.ptab); });
    });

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
        if (state.streaming) return;
        submitComposer();
      }
    });

    $('taskForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var ti = $('taskInput');
      var text = ti.value.trim();
      if (!text) return;
      state.tasks.push({ id: uid(), text: text, done: false, createdAt: Date.now() });
      saveTasks();
      ti.value = '';
      renderTasks();
    });

    $('clearDoneBtn').addEventListener('click', function () {
      state.tasks = state.tasks.filter(function (t) { return !t.done; });
      saveTasks();
      renderTasks();
    });

    $('planDayBtn').addEventListener('click', planMyDay);

    $('newNoteBtn').addEventListener('click', function () { openNoteEditor(null); });
    $('saveNoteBtn').addEventListener('click', saveNoteFromEditor);
    $('cancelNoteBtn').addEventListener('click', closeNoteEditor);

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

    $('saveSettingsBtn').addEventListener('click', saveSettingsFromForm);
    $('cancelSettingsBtn').addEventListener('click', closeSettings);
    $('closeSettingsBtn').addEventListener('click', closeSettings);
    $('clearDataBtn').addEventListener('click', clearAllData);

    $('closePreviewBtn').addEventListener('click', function () {
      closeModal(previewModal);
    });
    $('closeChatsBtn').addEventListener('click', closeChats);

    [settingsModal, previewModal, chatsModal].forEach(function (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target !== modal) return;
        if (modal === settingsModal) closeSettings();
        else closeModal(modal);
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (previewModal && !previewModal.hidden) {
        closeModal(previewModal);
      } else if (settingsModal && !settingsModal.hidden) {
        closeSettings();
      } else if (chatsModal && !chatsModal.hidden) {
        closeChats();
      }
    });
  }

  function init() {
    initNav();
    bindEvents();
    updateProviderBadge();
    applyView();
  }

  init();
})();
