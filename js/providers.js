/* Bork — AI provider connections (OpenAI, Anthropic, Gemini) + local Demo mode */
(function () {
  'use strict';

  var PROVIDERS = {
    demo: {
      label: 'Demo mode',
      badge: 'Demo mode',
      defaultModel: 'bork-demo'
    },
    openai: {
      label: 'OpenAI',
      badge: 'OpenAI',
      defaultModel: 'gpt-4o-mini',
      keyHint: 'sk-…',
      modelsHint: 'gpt-4o-mini, gpt-4o, gpt-4.1-mini'
    },
    anthropic: {
      label: 'Anthropic (Claude)',
      badge: 'Anthropic',
      defaultModel: 'claude-sonnet-4-5',
      keyHint: 'sk-ant-…',
      modelsHint: 'claude-sonnet-4-5'
    },
    gemini: {
      label: 'Google Gemini',
      badge: 'Gemini',
      defaultModel: 'gemini-2.5-flash',
      keyHint: 'AIza…',
      modelsHint: 'gemini-2.5-flash, gemini-2.5-pro'
    },
    custom: {
      label: 'Custom (OpenAI-compatible)',
      badge: 'Custom',
      defaultModel: '',
      keyHint: 'sk-… (optional for local endpoints)',
      modelsHint: 'e.g. deepseek-chat, llama-3.3-70b, openai/gpt-4o-mini'
    }
  };

  function makeAbortError() {
    try {
      return new DOMException('Aborted', 'AbortError');
    } catch (e) {
      var err = new Error('Aborted');
      err.name = 'AbortError';
      return err;
    }
  }

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  async function httpError(res) {
    var err = new Error(await errorText(res));
    err.status = res.status;
    try {
      var retryAfter = res.headers && res.headers.get('retry-after');
      if (retryAfter) err.retryAfter = Number(retryAfter) || 0;
    } catch (e) {}
    return err;
  }

  async function errorText(res) {
    var detail = '';
    try {
      var txt = await res.text();
      try {
        var j = JSON.parse(txt);
        detail = (j && j.error && j.error.message) || (j && j.message) || txt;
      } catch (e) {
        detail = txt;
      }
    } catch (e) {}
    if (detail) detail = String(detail).slice(0, 320);
    return String(res.status) + ' ' + (res.statusText || 'Error') + (detail ? ' — ' + detail : '');
  }

  /* ---------- SSE reader ---------- */

  async function readSSE(res, onEvent) {
    if (!res.body || !res.body.getReader) {
      var text = await res.text();
      text.split(/\r?\n/).forEach(function (line) {
        if (line.trim()) onEvent(line);
      });
      return;
    }
    var reader = res.body.getReader();
    var decoder = new TextDecoder('utf-8');
    var buffer = '';
    while (true) {
      var chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      var idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        var line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        if (line.charAt(line.length - 1) === '\r') line = line.slice(0, -1);
        if (line.trim()) onEvent(line);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) onEvent(buffer.trim());
  }

  /* ---------- Usage & CORS relay ---------- */

  function isAbortError(err) {
    return !!(err && err.name === 'AbortError');
  }

  function normalizeCustomBase(baseUrl) {
    var base = String(baseUrl || '').trim().replace(/\/+$/, '');
    if (!base) return '';
    if (/\/chat\/completions$/i.test(base)) return base;
    return base + '/chat/completions';
  }

  async function apiFetch(targetUrl, init, relayUrl) {
    try {
      return await fetch(targetUrl, init);
    } catch (err) {
      if (isAbortError(err)) throw err;
      var relay = String(relayUrl || '').trim();
      if (!relay || relay === targetUrl) throw err;
      var payload = {
        url: targetUrl,
        method: init && init.method ? init.method : 'GET',
        headers: {}
      };
      var h = (init && init.headers) || {};
      Object.keys(h).forEach(function (k) { payload.headers[k] = h[k]; });
      if (init && init.body != null) payload.body = init.body;
      return await fetch(relay, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: init && init.signal ? init.signal : undefined
      });
    }
  }

  function estimateTokens(text) {
    var s = String(text || '');
    if (!s) return 0;
    return Math.max(1, Math.ceil(s.length / 4));
  }

  function estimateUsage(opts, result) {
    var promptText = String(opts.system || '');
    var msgs = opts.messages || [];
    for (var i = 0; i < msgs.length; i++) promptText += '\n' + String((msgs[i] && msgs[i].content) || '');
    var promptTokens = estimateTokens(promptText);
    var completionTokens = estimateTokens(result);
    return {
      promptTokens: promptTokens,
      completionTokens: completionTokens,
      cachedTokens: 0,
      totalTokens: promptTokens + completionTokens,
      approximate: true
    };
  }

  function safeReportUsage(opts, usage) {
    if (!opts || typeof opts.reportUsage !== 'function' || !usage) return;
    try { opts.reportUsage(usage); } catch (e) {}
  }

  /* ---------- OpenAI / OpenAI-compatible ---------- */

  async function openaiStream(opts) {
    var isCustom = opts.provider === 'custom';
    var endpoint = isCustom
      ? normalizeCustomBase(opts.baseUrl)
      : 'https://api.openai.com/v1/chat/completions';
    if (!endpoint) throw new Error('No base URL set. Open Settings and add your OpenAI-compatible base URL.');

    async function request(includeUsage, includeMax) {
      var body = {
        model: opts.model,
        stream: true,
        messages: [{ role: 'system', content: opts.system }].concat(opts.messages)
      };
      if (includeUsage) body.stream_options = { include_usage: true };
      if (includeMax && opts.maxTokens && opts.maxTokens > 0) body.max_tokens = opts.maxTokens;
      var headers = { 'Content-Type': 'application/json' };
      if (opts.apiKey) headers.Authorization = 'Bearer ' + opts.apiKey;
      return await apiFetch(endpoint, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(body),
        signal: opts.signal
      }, opts.relayUrl);
    }

    var useUsage = true;
    var useMax = true;
    var res = null;
    for (var attempt = 0; attempt < 3; attempt++) {
      res = await request(useUsage, useMax);
      if (res.ok) break;
      if (res.status !== 400) break;
      var detail = await res.text();
      var lowerDetail = detail.toLowerCase();
      var changed = false;
      if (useUsage && /stream_options|include_usage/.test(lowerDetail)) { useUsage = false; changed = true; }
      if (useMax && /max_tokens|max_completion_tokens/.test(lowerDetail)) { useMax = false; changed = true; }
      if (!changed) {
        var msg = detail;
        try {
          var j = JSON.parse(detail);
          msg = (j && j.error && j.error.message) || (j && j.message) || detail;
        } catch (e) {}
        msg = String(msg || '').slice(0, 320);
        var badReq = new Error('400 Bad Request' + (msg ? ' — ' + msg : ''));
        badReq.status = 400;
        throw badReq;
      }
    }
    if (!res.ok) throw await httpError(res);

    var full = '';
    var usageSeen = null;
    await readSSE(res, function (line) {
      if (line.indexOf('data:') !== 0) return;
      var data = line.slice(5).trim();
      if (!data || data === '[DONE]') return;
      var json;
      try { json = JSON.parse(data); } catch (e) { return; }
      if (json && json.error) throw new Error(json.error.message || 'OpenAI error');
      if (json && json.usage) {
        var u = json.usage;
        var cached = 0;
        if (u.prompt_tokens_details && typeof u.prompt_tokens_details.cached_tokens === 'number') cached = u.prompt_tokens_details.cached_tokens;
        else if (typeof u.prompt_cache_hit_tokens === 'number') cached = u.prompt_cache_hit_tokens;
        var prompt = typeof u.prompt_tokens === 'number' ? u.prompt_tokens : 0;
        var completion = typeof u.completion_tokens === 'number' ? u.completion_tokens : 0;
        usageSeen = {
          promptTokens: prompt,
          completionTokens: completion,
          cachedTokens: cached,
          totalTokens: typeof u.total_tokens === 'number' ? u.total_tokens : prompt + completion,
          approximate: false
        };
      }
      var choice = json && json.choices && json.choices[0];
      var delta = choice && choice.delta;
      if (!delta) return;
      var text = '';
      if (typeof delta.content === 'string') {
        text = delta.content;
      } else if (Array.isArray(delta.content)) {
        for (var i = 0; i < delta.content.length; i++) {
          var part = delta.content[i];
          if (typeof part === 'string') text += part;
          else if (part && typeof part.text === 'string') text += part.text;
        }
      }
      if (text) {
        full += text;
        if (opts.onToken) opts.onToken(text);
      }
    });
    if (usageSeen) safeReportUsage(opts, usageSeen);
    return full;
  }

  /* ---------- Anthropic ---------- */

  function mergeRoles(messages) {
    var out = [];
    for (var i = 0; i < messages.length; i++) {
      var m = messages[i];
      if (!m || !m.content) continue;
      var last = out[out.length - 1];
      if (last && last.role === m.role) last.content += '\n\n' + m.content;
      else out.push({ role: m.role, content: m.content });
    }
    while (out.length && out[0].role !== 'user') out.shift();
    if (!out.length) throw new Error('No messages to send.');
    return out;
  }

  async function anthropicStream(opts) {
    var messages = mergeRoles(opts.messages);
    var res = await apiFetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': opts.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: opts.model,
        max_tokens: (opts.maxTokens && opts.maxTokens > 0) ? opts.maxTokens : 4096,
        stream: true,
        system: opts.system,
        messages: messages
      }),
      signal: opts.signal
    }, opts.relayUrl);
    if (!res.ok) throw await httpError(res);

    var full = '';
    var usagePrompt = 0;
    var usageCached = 0;
    var usageCompletion = 0;
    var usageSeen = false;
    await readSSE(res, function (line) {
      if (line.indexOf('data:') !== 0) return;
      var data = line.slice(5).trim();
      if (!data || data === '[DONE]') return;
      var json;
      try { json = JSON.parse(data); } catch (e) { return; }
      if (json.type === 'error' && json.error) {
        throw new Error(json.error.message || 'Anthropic error');
      }
      if (json.type === 'message_start' && json.message && json.message.usage) {
        var u = json.message.usage;
        var input = typeof u.input_tokens === 'number' ? u.input_tokens : 0;
        var cacheRead = typeof u.cache_read_input_tokens === 'number' ? u.cache_read_input_tokens : 0;
        var cacheCreate = typeof u.cache_creation_input_tokens === 'number' ? u.cache_creation_input_tokens : 0;
        usagePrompt += input + cacheRead + cacheCreate;
        usageCached += cacheRead;
        usageSeen = true;
      }
      if (json.type === 'message_delta' && json.usage) {
        if (typeof json.usage.output_tokens === 'number') {
          usageCompletion = json.usage.output_tokens;
          usageSeen = true;
        }
      }
      if (json.type === 'content_block_delta' && json.delta) {
        var text = '';
        if (json.delta.type === 'text_delta' && typeof json.delta.text === 'string') text = json.delta.text;
        else if (typeof json.delta.text === 'string') text = json.delta.text;
        if (text) {
          full += text;
          if (opts.onToken) opts.onToken(text);
        }
      }
    });
    if (usageSeen) {
      safeReportUsage(opts, {
        promptTokens: usagePrompt,
        completionTokens: usageCompletion,
        cachedTokens: usageCached,
        totalTokens: usagePrompt + usageCompletion,
        approximate: false
      });
    }
    return full;
  }

  /* ---------- Google Gemini ---------- */

  async function geminiStream(opts) {
    var model = String(opts.model || 'gemini-2.5-flash').replace(/^models\//, '');
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) + ':streamGenerateContent?alt=sse&key=' +
      encodeURIComponent(opts.apiKey);

    var contents = [];
    for (var i = 0; i < opts.messages.length; i++) {
      var m = opts.messages[i];
      if (!m || !m.content) continue;
      contents.push({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      });
    }
    while (contents.length && contents[0].role !== 'user') contents.shift();
    if (!contents.length) throw new Error('No messages to send.');

    var contentBody = {
      system_instruction: { parts: [{ text: opts.system }] },
      contents: contents
    };
    if (opts.maxTokens && opts.maxTokens > 0) {
      contentBody.generationConfig = { maxOutputTokens: opts.maxTokens };
    }
    var res = await apiFetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(contentBody),
      signal: opts.signal
    }, opts.relayUrl);
    if (!res.ok) throw await httpError(res);

    var full = '';
    var usageSeen = null;
    await readSSE(res, function (line) {
      if (line.indexOf('data:') !== 0) return;
      var data = line.slice(5).trim();
      if (!data || data === '[DONE]') return;
      var json;
      try { json = JSON.parse(data); } catch (e) { return; }
      if (json && json.error) throw new Error(json.error.message || 'Gemini error');
      if (json && json.usageMetadata) {
        var u = json.usageMetadata;
        var prompt = typeof u.promptTokenCount === 'number' ? u.promptTokenCount : 0;
        var completion = typeof u.candidatesTokenCount === 'number' ? u.candidatesTokenCount : 0;
        var cached = typeof u.cachedContentTokenCount === 'number' ? u.cachedContentTokenCount : 0;
        usageSeen = {
          promptTokens: prompt,
          completionTokens: completion,
          cachedTokens: cached,
          totalTokens: typeof u.totalTokenCount === 'number' ? u.totalTokenCount : prompt + completion,
          approximate: false
        };
      }
      var cand = json && json.candidates && json.candidates[0];
      var parts = cand && cand.content && cand.content.parts;
      if (Array.isArray(parts)) {
        var text = '';
        for (var j = 0; j < parts.length; j++) {
          var p = parts[j];
          if (p && typeof p.text === 'string' && !p.thought) text += p.text;
        }
        if (text) {
          full += text;
          if (opts.onToken) opts.onToken(text);
        }
      }
    });
    if (usageSeen) safeReportUsage(opts, usageSeen);
    return full;
  }

  /* ---------- Demo mode ---------- */

  function titleFromPrompt(prompt, fallback) {
    var raw = String(prompt == null ? '' : prompt);
    var cleaned = raw.replace(/[#*`>\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    cleaned = cleaned.replace(
      /^(please\s+|can you\s+|could you\s+|help me\s+|write\s+|create\s+|make\s+|design\s+|generate\s+|draft\s+|build\s+|i need\s+|i want\s+)+/i,
      ''
    );
    if (!cleaned) return fallback || 'Untitled';
    var words = cleaned.split(' ');
    var shortTitle = words.slice(0, 7).join(' ');
    if (words.length > 7) shortTitle += '…';
    return shortTitle.charAt(0).toUpperCase() + shortTitle.slice(1);
  }

  function pickAccent(seed) {
    var colors = ['#e85d3d', '#2563eb', '#7c3aed', '#0d9488', '#d97706', '#db2777'];
    var h = 0;
    var s = String(seed || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return colors[h % colors.length];
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      if (ch === '&') return '&amp;';
      if (ch === '<') return '&lt;';
      if (ch === '>') return '&gt;';
      if (ch === '"') return '&quot;';
      return '&#39;';
    });
  }

  function demoGeneral(prompt) {
    var snippet = String(prompt || '').replace(/\s+/g, ' ').trim();
    var tail = snippet
      ? ' ( "' + snippet.slice(0, 140) + (snippet.length > 140 ? '…' : '') + '" )'
      : '';
    return [
      'I\'m running in **Demo mode**, so this is a preview of how Bork replies — not a real model answer yet.',
      '',
      'To unlock the full agent, open **Settings** and add an API key for OpenAI, Anthropic or Gemini. The key stays on this device and goes straight to the provider.',
      '',
      'Here\'s a quick way to approach what you asked' + tail + ':',
      '',
      '1. **Clarify the goal** — finish this sentence: "This is done when…"',
      '2. **Break it down** — list three steps small enough to start today.',
      '3. **Do the first step** — pick the smallest useful action and begin.',
      '',
      'Connect a model in Settings and ask me again — I\'ll give you a real, tailored answer.'
    ].join('\n');
  }

  function demoCode(prompt) {
    var lower = String(prompt || '').toLowerCase();
    if (lower.indexOf('python') !== -1) {
      return [
        'Here\'s a quick **Code mode** demo in Python. Connect a model in Settings and I\'ll write code for your exact request.',
        '',
        '**What this does**',
        '',
        '- Counts how often each word appears in a file',
        '- Ignores case and punctuation',
        '- Prints the five most common words',
        '',
        '```python',
        'import re',
        'from collections import Counter',
        'from pathlib import Path',
        '',
        'def top_words(path: str, limit: int = 5) -> list[tuple[str, int]]:',
        '    text = Path(path).read_text(encoding="utf-8").lower()',
        '    words = re.findall(r"[a-z0-9\']+", text)',
        '    return Counter(words).most_common(limit)',
        '',
        'if __name__ == "__main__":',
        '    for word, count in top_words("notes.txt"):',
        '        print(f"{word}: {count}")',
        '```',
        '',
        'Ask me to adapt it, debug an error, or explain a line — and add a model in **Settings** for real answers.'
      ].join('\n');
    }
    return [
      'Here\'s a quick **Code mode** demo. Connect a model in Settings and I\'ll write code for your exact case.',
      '',
      '**What this does**',
      '',
      '- Waits until calls stop for a moment before running',
      '- Keeps the latest arguments and `this` context',
      '- Returns a cancel function so you can clean up',
      '',
      '```js',
      'export function debounce(fn, wait = 300) {',
      '  let timer = null;',
      '  function debounced(...args) {',
      '    clearTimeout(timer);',
      '    timer = setTimeout(() => fn.apply(this, args), wait);',
      '  }',
      '  debounced.cancel = () => clearTimeout(timer);',
      '  return debounced;',
      '}',
      '',
      '// Usage: search as the user types',
      'const onSearch = debounce((query) => {',
      '  console.log("Searching for", query);',
      '}, 250);',
      '```',
      '',
      'Tell me the language, the input and the output you expect — and add an API key in **Settings** so I can do it for real.'
    ].join('\n');
  }

  function demoDocs(docsType, prompt) {
    var title = titleFromPrompt(prompt, 'Untitled Document');

    if (docsType === 'pptx') {
      return [
        '## ' + title,
        '- A demo presentation made with Bork',
        '- Connect a model in Settings for a custom deck',
        '---',
        '## The goal',
        '- What we want to achieve',
        '- Why it matters now',
        '- How we will measure success',
        '---',
        '## Why now',
        '- The problem is clear and worth solving',
        '- A small step today saves time later',
        '- We have enough to get started',
        '---',
        '## Our plan',
        '- Start with the most important outcome',
        '- Keep the first step small',
        '- Review progress every week',
        '---',
        '## What we need',
        '- A clear owner for each task',
        '- A simple timeline',
        '- Permission to adjust as we learn',
        '---',
        '## Next steps',
        '- Agree on the first action today',
        '- Share this deck with the team',
        '- Check in again next week'
      ].join('\n');
    }

    if (docsType === 'xlsx') {
      return [
        'Task,Owner,Status,Due,Notes',
        '"Define the goal","Me","In progress","Week 1","Write one sentence describing success"',
        '"List the steps","Me","Not started","Week 1","Keep it to 5 items or fewer"',
        '"Pick the first step","Me","Not started","Week 2","Smallest useful action"',
        '"Review progress","Me","Not started","Week 3","Adjust the plan if needed"',
        '"Share the result","Me","Not started","Week 4","Get feedback from one person"'
      ].join('\n');
    }

    return [
      '# ' + title,
      '',
      '*Prepared by Bork — Demo mode*',
      '',
      '## Overview',
      '',
      'This is a sample document generated locally in Demo mode. Connect an AI provider in Settings to get a fully tailored version for your prompt.',
      '',
      '## Goals',
      '',
      '- Define what success looks like',
      '- Keep the scope small and practical',
      '- Agree on a clear timeline',
      '',
      '## Plan',
      '',
      '1. **Start** — agree on the objective and the people involved.',
      '2. **Build** — work through the key steps in small chunks.',
      '3. **Review** — check the result, gather feedback and improve.',
      '',
      '## Notes',
      '',
      '- Replace this sample text with your real details.',
      '- Ask Bork to rewrite any section in a different tone or length.',
      '',
      '## Next steps',
      '',
      '- Set a deadline',
      '- Share the document with your team',
      '- Track progress in a simple checklist'
    ].join('\n');
  }

  function demoDesign(prompt) {
    var title = titleFromPrompt(prompt, 'Something Great');
    var safeTitle = escapeHtml(title);
    var accent = pickAccent(prompt);
    return [
      'Here\'s a live demo design, built right in your browser. Connect a model in Settings and I\'ll design exactly what you ask for.',
      '',
      '```html',
      '<!DOCTYPE html>',
      '<html lang="en">',
      '<head>',
      '<meta charset="UTF-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<title>' + safeTitle + '</title>',
      '<style>',
      '  :root { --accent: ' + accent + '; --ink: #0f172a; --muted: #64748b; --soft: #f8fafc; --line: #e2e8f0; }',
      '  * { box-sizing: border-box; }',
      '  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: var(--ink); background: #ffffff; line-height: 1.6; }',
      '  .wrap { max-width: 960px; margin: 0 auto; padding: 0 24px; }',
      '  header { padding: 22px 0; display: flex; justify-content: space-between; align-items: center; gap: 16px; }',
      '  .logo { font-weight: 800; letter-spacing: -0.02em; font-size: 20px; }',
      '  .btn { display: inline-block; background: var(--accent); color: #ffffff; padding: 12px 22px; border-radius: 999px; text-decoration: none; font-weight: 700; font-size: 15px; }',
      '  .btn.ghost { background: #ffffff; color: var(--ink); border: 1px solid var(--line); }',
      '  .hero { padding: 60px 0 44px; text-align: center; }',
      '  .eyebrow { display: inline-block; background: ' + accent + '1a; color: var(--accent); font-weight: 700; font-size: 12px; letter-spacing: 0.04em; text-transform: uppercase; padding: 7px 14px; border-radius: 999px; }',
      '  h1 { font-size: clamp(34px, 6vw, 58px); line-height: 1.05; letter-spacing: -0.03em; margin: 20px 0 16px; }',
      '  .lead { color: var(--muted); font-size: 18px; max-width: 560px; margin: 0 auto 28px; }',
      '  .cta { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }',
      '  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; padding: 36px 0 64px; }',
      '  .card { background: var(--soft); border: 1px solid var(--line); border-radius: 18px; padding: 24px; }',
      '  .card h3 { margin: 12px 0 6px; font-size: 18px; }',
      '  .card p { margin: 0; color: var(--muted); font-size: 15px; }',
      '  .dot { width: 38px; height: 38px; border-radius: 12px; background: var(--accent); display: grid; place-items: center; color: #ffffff; font-weight: 800; }',
      '  footer { border-top: 1px solid var(--line); padding: 24px 0; color: var(--muted); font-size: 14px; text-align: center; }',
      '</style>',
      '</head>',
      '<body>',
      '  <div class="wrap">',
      '    <header>',
      '      <div class="logo">' + safeTitle + '</div>',
      '      <a class="btn ghost" href="#learn">Learn more</a>',
      '    </header>',
      '    <section class="hero">',
      '      <span class="eyebrow">Demo design by Bork</span>',
      '      <h1>' + safeTitle + '</h1>',
      '      <p class="lead">A clean, friendly landing page generated locally in Demo mode. Connect an AI model in Settings for a design made just for your idea.</p>',
      '      <div class="cta">',
      '        <a class="btn" href="#learn">Get started</a>',
      '        <a class="btn ghost" href="#learn">See how it works</a>',
      '      </div>',
      '    </section>',
      '    <section class="cards" id="learn">',
      '      <div class="card"><div class="dot">1</div><h3>Simple by default</h3><p>Everything important is easy to find and easy to understand.</p></div>',
      '      <div class="card"><div class="dot">2</div><h3>Fast where it counts</h3><p>Clear actions and short paths help people get things done.</p></div>',
      '      <div class="card"><div class="dot">3</div><h3>Made to grow</h3><p>A tidy structure that is ready when your idea gets bigger.</p></div>',
      '    </section>',
      '  </div>',
      '  <footer>Made with Bork — Demo mode</footer>',
      '</body>',
      '</html>',
      '```'
    ].join('\n');
  }

  function demoPersonal() {
    return [
      'I\'m in **Demo mode** right now — connect a model in Settings for a real personal assistant.',
      '',
      'Here\'s a simple way to start:',
      '',
      '- **Pick one thing** that would make today feel good.',
      '- **Give it a time** — even 15 minutes.',
      '- **Remove one blocker** before you begin.',
      '',
      'Add tasks in the **Tasks** tab and tap "Plan my day with Bork" — I\'ll help you shape a realistic plan once a model is connected.'
    ].join('\n');
  }

  function demoReply(opts) {
    var mode = opts.mode;
    var docsType = opts.docsType || 'docx';
    var lastUser = '';
    var msgs = opts.messages || [];
    for (var i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        lastUser = msgs[i].content || '';
        break;
      }
    }
    if (mode === 'code') return demoCode(lastUser);
    if (mode === 'docs') return demoDocs(docsType, lastUser);
    if (mode === 'design') return demoDesign(lastUser);
    if (mode === 'personal') return demoPersonal();
    return demoGeneral(lastUser);
  }

  async function demoStream(opts) {
    var text = demoReply(opts);
    var chunkSize = 90;
    for (var i = 0; i < text.length; i += chunkSize) {
      if (opts.signal && opts.signal.aborted) throw makeAbortError();
      var chunk = text.slice(i, i + chunkSize);
      if (opts.onToken) opts.onToken(chunk);
      await sleep(16);
    }
    if (opts.signal && opts.signal.aborted) throw makeAbortError();
    return text;
  }

  /* ---------- Dispatcher ---------- */

  async function streamChat(opts) {
    var meta = PROVIDERS[opts.provider];
    if (!meta) throw new Error('Unknown provider. Open Settings to choose one.');
    var usageReported = false;
    var emitted = false;
    var wrapped = {};
    Object.keys(opts).forEach(function (k) { wrapped[k] = opts[k]; });
    wrapped.onToken = function (token) {
      if (token) emitted = true;
      if (opts.onToken) opts.onToken(token);
    };
    wrapped.reportUsage = function (usage) {
      if (usageReported || typeof opts.onUsage !== 'function') return;
      usageReported = true;
      try { opts.onUsage(usage); } catch (e) {}
    };

    async function attempt(runOpts) {
      if (runOpts.provider === 'demo') return await demoStream(wrapped);
      var pMeta = PROVIDERS[runOpts.provider] || meta;
      if (!runOpts.apiKey && runOpts.provider !== 'custom') {
        throw new Error('No API key yet. Open Settings and paste your ' + pMeta.label + ' key, or switch to Demo mode.');
      }
      if (runOpts.provider === 'custom' && !normalizeCustomBase(runOpts.baseUrl)) {
        throw new Error('No base URL yet. Open Settings and add your OpenAI-compatible base URL.');
      }
      if (!runOpts.model) throw new Error('No model set. Open Settings and add a model name.');
      if (runOpts.provider === 'openai' || runOpts.provider === 'custom') return await openaiStream(wrapped);
      if (runOpts.provider === 'anthropic') return await anthropicStream(wrapped);
      if (runOpts.provider === 'gemini') return await geminiStream(wrapped);
      throw new Error('Unknown provider: ' + runOpts.provider);
    }

    function retryable(err) {
      if (!err || isAbortError(err)) return false;
      if (err instanceof TypeError) return true;
      var status = Number(err.status) || 0;
      return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
    }

    function buildOpts(p, k, m, b) {
      var o = {};
      Object.keys(opts).forEach(function (key) { o[key] = opts[key]; });
      o.provider = p;
      o.apiKey = k;
      o.model = m;
      o.baseUrl = b || '';
      return o;
    }

    function rebuildWrapped(runOpts) {
      wrapped = {};
      Object.keys(opts).forEach(function (key) { wrapped[key] = opts[key]; });
      wrapped.provider = runOpts.provider;
      wrapped.apiKey = runOpts.apiKey;
      wrapped.model = runOpts.model;
      wrapped.baseUrl = runOpts.baseUrl || '';
      wrapped.onToken = function (token) {
        if (token) emitted = true;
        if (opts.onToken) opts.onToken(token);
      };
      wrapped.reportUsage = function (usage) {
        if (usageReported || typeof opts.onUsage !== 'function') return;
        usageReported = true;
        try { opts.onUsage(usage); } catch (e) {}
      };
    }

    async function callWithRetries(runOpts) {
      var lastErr = null;
      for (var i = 0; i < 3; i++) {
        emitted = false;
        rebuildWrapped(runOpts);
        if (i > 0) {
          var wait = lastErr && lastErr.retryAfter ? Math.min(10, lastErr.retryAfter) * 1000 : 600 * i;
          await sleep(wait);
        }
        try {
          if (runOpts.provider === 'demo') return await demoStream(wrapped);
          var pMeta = PROVIDERS[runOpts.provider] || meta;
          if (!runOpts.apiKey && runOpts.provider !== 'custom') {
            throw new Error('No API key yet. Open Settings and paste your ' + pMeta.label + ' key, or switch to Demo mode.');
          }
          if (runOpts.provider === 'custom' && !normalizeCustomBase(runOpts.baseUrl)) {
            throw new Error('No base URL yet. Open Settings and add your OpenAI-compatible base URL.');
          }
          if (!runOpts.model) throw new Error('No model set. Open Settings and add a model name.');
          if (runOpts.provider === 'openai' || runOpts.provider === 'custom') return await openaiStream(wrapped);
          if (runOpts.provider === 'anthropic') return await anthropicStream(wrapped);
          if (runOpts.provider === 'gemini') return await geminiStream(wrapped);
          throw new Error('Unknown provider: ' + runOpts.provider);
        } catch (err) {
          lastErr = err;
          if (emitted || !retryable(err) || i >= 2) throw err;
        }
      }
      throw lastErr;
    }

    try {
      var optsForPrimary = buildOpts(opts.provider, opts.apiKey, opts.model, opts.baseUrl);
      var result;
      try {
        result = await callWithRetries(optsForPrimary);
      } catch (err) {
        if (isAbortError(err) || emitted || !opts.fallback || !opts.fallback.provider || opts.fallback.provider === 'demo') throw err;
        var fb = opts.fallback;
        if (!PROVIDERS[fb.provider]) throw err;
        var fbOpts = buildOpts(fb.provider, fb.apiKey || '', fb.model || PROVIDERS[fb.provider].defaultModel || '', '');
        try {
          result = await callWithRetries(fbOpts);
        } catch (fberr) {
          var combined = new Error('Primary provider failed (' + ((err && err.message) || err) + ') and fallback failed (' + ((fberr && fberr.message) || fberr) + ').');
          combined.status = fberr.status || err.status;
          throw combined;
        }
      }
      if (!usageReported && typeof opts.onUsage === 'function') {
        var est = estimateUsage(opts, result);
        if (opts.provider === 'demo') est.demo = true;
        wrapped.reportUsage(est);
      }
      return result;
    } catch (err) {
      if (err && err.name === 'AbortError') throw err;
      if (err instanceof TypeError) {
        throw new Error('Could not reach ' + meta.label + '. Check your internet connection' + (opts.provider === 'custom' ? ', base URL' : '') + ' and that your API key is correct. (' + err.message + ')');
      }
      throw err;
    }
  }

  window.BorkProviders = {
    PROVIDERS: PROVIDERS,
    streamChat: streamChat,
    apiFetch: apiFetch
  };
})();
