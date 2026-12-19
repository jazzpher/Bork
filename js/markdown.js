/* Bork — lightweight Markdown renderer (no dependencies) */
(function () {
  'use strict';

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      if (ch === '&') return '&amp;';
      if (ch === '<') return '&lt;';
      if (ch === '>') return '&gt;';
      if (ch === '"') return '&quot;';
      return '&#39;';
    });
  }

  function renderInline(text) {
    var s = escapeHtml(text);
    var codes = [];
    s = s.replace(/`([^`\n]+)`/g, function (m, code) {
      codes.push(code);
      return '\u0000C' + (codes.length - 1) + '\u0000';
    });
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (m, label, url) {
      return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/\u0000C(\d+)\u0000/g, function (m, i) {
      return '<code>' + codes[Number(i)] + '</code>';
    });
    return s;
  }

  function looksLikePreview(lang, code) {
    var l = String(lang || '').toLowerCase();
    if (l === 'html' || l === 'htm' || l === 'svg' || l === 'xhtml') return true;
    return /<!doctype html|<html[\s>]|<body[\s>]/i.test(code || '');
  }

  function codeBlockHtml(block, interactive) {
    var code = escapeHtml(block.code || '');
    if (interactive === false) {
      return '<pre><code>' + code + '</code></pre>';
    }
    var lang = escapeHtml(block.lang || 'code');
    var previewBtn = looksLikePreview(block.lang, block.code)
      ? '<button type="button" class="code-btn preview-btn">Preview</button>'
      : '';
    return (
      '<div class="codeblock">' +
      '<div class="codebar"><span class="codelang">' + lang + '</span>' +
      '<div class="codebar-actions">' +
      '<button type="button" class="code-btn copy-btn">Copy</button>' +
      previewBtn +
      '</div></div>' +
      '<pre><code>' + code + '</code></pre>' +
      '</div>'
    );
  }

  function isTableSeparator(line) {
    var s = line.trim();
    if (s.indexOf('-') === -1) return false;
    return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(s);
  }

  function splitRow(line) {
    var s = line.trim();
    if (s.charAt(0) === '|') s = s.slice(1);
    if (s.charAt(s.length - 1) === '|') s = s.slice(0, -1);
    return s.split('|').map(function (c) { return c.trim(); });
  }

  function render(markdown, opts) {
    var interactive = !(opts && opts.interactive === false);
    var md = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n');
    if (!md.trim()) return '';

    var blocks = [];
    var text = md.replace(/```([\w+#.-]*)[ \t]*\n?([\s\S]*?)```/g, function (m, lang, code) {
      var idx = blocks.length;
      blocks.push({ lang: lang || '', code: code.replace(/\n$/, '') });
      return '\n\u0000CB' + idx + '\u0000\n';
    });
    var open = text.match(/```([\w+#.-]*)[ \t]*\n?([\s\S]*)$/);
    if (open) {
      var idx2 = blocks.length;
      blocks.push({ lang: open[1] || '', code: open[2] });
      text = text.slice(0, open.index) + '\n\u0000CB' + idx2 + '\u0000\n';
    }

    var lines = text.split('\n');
    var out = [];
    var para = [];

    function flushPara() {
      if (!para.length) return;
      out.push('<p>' + para.map(renderInline).join('<br>') + '</p>');
      para = [];
    }

    var i = 0;
    while (i < lines.length) {
      var trimmed = lines[i].trim();
      if (!trimmed) {
        flushPara();
        i++;
        continue;
      }

      var cbMatch = trimmed.match(/^\u0000CB(\d+)\u0000$/);
      if (cbMatch) {
        flushPara();
        out.push(codeBlockHtml(blocks[Number(cbMatch[1])], interactive));
        i++;
        continue;
      }

      var hm = trimmed.match(/^(#{1,6})\s+(.*)$/);
      if (hm) {
        flushPara();
        var lvl = Math.min(hm[1].length, 3);
        out.push('<h' + lvl + '>' + renderInline(hm[2]) + '</h' + lvl + '>');
        i++;
        continue;
      }

      if (/^([-*_])(?:\s*\1){2,}\s*$/.test(trimmed)) {
        flushPara();
        out.push('<hr>');
        i++;
        continue;
      }

      if (/^>\s?/.test(trimmed)) {
        flushPara();
        var quote = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          quote.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        out.push('<blockquote>' + quote.map(renderInline).join('<br>') + '</blockquote>');
        continue;
      }

      if (trimmed.indexOf('|') !== -1 && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
        flushPara();
        var header = splitRow(trimmed);
        i += 2;
        var rows = [];
        while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') !== -1) {
          rows.push(splitRow(lines[i].trim()));
          i++;
        }
        var t = '<div class="table-scroll"><table><thead><tr>' +
          header.map(function (c) { return '<th>' + renderInline(c) + '</th>'; }).join('') +
          '</tr></thead><tbody>';
        rows.forEach(function (r) {
          t += '<tr>' + r.map(function (c) { return '<td>' + renderInline(c) + '</td>'; }).join('') + '</tr>';
        });
        t += '</tbody></table></div>';
        out.push(t);
        continue;
      }

      if (/^[-*+]\s+/.test(trimmed)) {
        flushPara();
        var items = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
          i++;
        }
        out.push('<ul>' + items.map(function (it) { return '<li>' + renderInline(it) + '</li>'; }).join('') + '</ul>');
        continue;
      }

      if (/^\d+[.)]\s+/.test(trimmed)) {
        flushPara();
        var oitems = [];
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          oitems.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
          i++;
        }
        out.push('<ol>' + oitems.map(function (it) { return '<li>' + renderInline(it) + '</li>'; }).join('') + '</ol>');
        continue;
      }

      para.push(trimmed);
      i++;
    }
    flushPara();
    return out.join('\n');
  }

  function stripInline(text) {
    return String(text == null ? '' : text)
      .replace(/`([^`]*)`/g, '$1')
      .replace(/\*\*([^*]*)\*\*/g, '$1')
      .replace(/__([^_]*)__/g, '$1')
      .replace(/\*([^*]*)\*/g, '$1')
      .replace(/~~([^~]*)~~/g, '$1')
      .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)');
  }

  function extractCodeBlocks(markdown) {
    var md = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n');
    var blocks = [];
    var re = /```([\w+#.-]*)[ \t]*\n?([\s\S]*?)```/g;
    var m;
    while ((m = re.exec(md))) {
      blocks.push({ lang: m[1] || '', code: m[2].replace(/\n$/, '') });
    }
    if (!blocks.length) {
      var open = md.match(/```([\w+#.-]*)[ \t]*\n?([\s\S]*)$/);
      if (open) blocks.push({ lang: open[1] || '', code: open[2] });
    }
    return blocks;
  }

  window.BorkMD = {
    escapeHtml: escapeHtml,
    render: render,
    renderInline: renderInline,
    stripInline: stripInline,
    extractCodeBlocks: extractCodeBlocks
  };
})();
