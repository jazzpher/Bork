/* Bork — document, presentation, spreadsheet, print and design exports */
(function () {
  'use strict';

  var MD = window.BorkMD;

  function escapeHtml(value) {
    return MD.escapeHtml(value);
  }

  function slug(value) {
    var s = String(value == null ? '' : value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    return s;
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      try { URL.revokeObjectURL(url); } catch (e) {}
    }, 5000);
  }

  function downloadText(text, filename, mime) {
    downloadBlob(new Blob([text], { type: mime || 'text/plain;charset=utf-8' }), filename);
  }

  /* ---------- HTML helpers ---------- */

  function ensureHtmlDoc(html) {
    var code = String(html == null ? '' : html).trim();
    if (/<html[\s>]/i.test(code) || /<!doctype\s+html/i.test(code)) return code;
    var head = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Bork design</title></head>';
    if (/<body[\s>]/i.test(code)) return head + code + '</html>';
    if (/^<svg[\s>]/i.test(code)) {
      return head + '<style>html,body{height:100%;margin:0}body{display:flex;align-items:center;justify-content:center;background:#ffffff;padding:24px;box-sizing:border-box}svg{max-width:100%;height:auto}</style><body>' + code + '</body></html>';
    }
    return head + '<body>' + code + '</body></html>';
  }

  function extractDesignHtml(text) {
    var raw = String(text == null ? '' : text);
    var blocks = MD.extractCodeBlocks(raw);
    var i;
    for (i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (/html|htm|svg|xhtml/i.test(b.lang) || /<html[\s>]/i.test(b.code) || /<!doctype\s+html/i.test(b.code)) {
        return b.code.trim();
      }
    }
    for (i = 0; i < blocks.length; i++) {
      if (/<[a-z][\s\S]*>/i.test(blocks[i].code)) return blocks[i].code.trim();
    }
    if (/^\s*(<!doctype\s+html|<html[\s>]|<svg[\s>])/i.test(raw)) return raw.trim();
    return '';
  }

  function baseFromHtml(html, fallback) {
    var m = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    var s = m ? slug(m[1].replace(/\s+/g, ' ')) : '';
    return s || fallback || 'bork-design';
  }

  /* ---------- CSV ---------- */

  function extractCsv(text) {
    var raw = String(text == null ? '' : text).trim();
    var blocks = MD.extractCodeBlocks(raw);
    if (blocks.length) return blocks[0].code.trim();
    return raw.replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/i, '').trim();
  }

  function parseCsv(text) {
    var src = String(text == null ? '' : text).replace(/\r\n?/g, '\n').trim();
    if (!src) return [];
    var rows = [];
    var row = [];
    var cur = '';
    var inQuotes = false;
    var i;
    for (i = 0; i < src.length; i++) {
      var ch = src.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (src.charAt(i + 1) === '"') {
            cur += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cur += ch;
        }
      } else if (ch === '"' && cur.trim() === '') {
        cur = '';
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cur);
        cur = '';
      } else if (ch === '\n') {
        row.push(cur);
        rows.push(row);
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.length || row.length) {
      row.push(cur);
      rows.push(row);
    }
    return rows.filter(function (r) {
      return r.some(function (c) { return c.trim() !== ''; });
    });
  }

  function csvPreviewHtml(text) {
    var rows = parseCsv(extractCsv(text));
    if (!rows.length) return '';
    var head = rows[0].map(function (c) { return '<th>' + escapeHtml(c) + '</th>'; }).join('');
    var body = '';
    var max = Math.min(rows.length, 61);
    var ri;
    for (ri = 1; ri < max; ri++) {
      var cells = [];
      var ci;
      for (ci = 0; ci < rows[0].length; ci++) {
        cells.push('<td>' + escapeHtml(rows[ri][ci] == null ? '' : rows[ri][ci]) + '</td>');
      }
      body += '<tr>' + cells.join('') + '</tr>';
    }
    return '<div class="table-scroll"><table class="sheet-table"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  /* ---------- Slides ---------- */

  function parseSlides(markdown) {
    var lines = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n').split('\n');
    var slides = [];
    var current = null;

    function newSlide(title) {
      current = { title: title || '', bullets: [] };
      slides.push(current);
      return current;
    }

    function clean(s) {
      return MD.stripInline(s).replace(/^[-*+•]\s+/, '').trim();
    }

    var i;
    for (i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      if (/^[-*_]{3,}$/.test(line)) {
        current = null;
        continue;
      }
      var hm = line.match(/^#{1,4}\s+(.*)$/);
      if (hm) {
        var cleaned = clean(hm[1]);
        var stripped = cleaned.replace(/^slide\s*\d+\s*[:.\-–—]?\s*/i, '').trim();
        var title = stripped || cleaned;
        if (!current || current.title || current.bullets.length) {
          newSlide(title);
        } else {
          current.title = title;
        }
        continue;
      }
      var bm = line.match(/^(?:[-*+•]|\d+[.)])\s+(.*)$/);
      if (bm) {
        if (!current) newSlide('');
        current.bullets.push(clean(bm[1]));
        continue;
      }
      if (!current) {
        newSlide(clean(line));
      } else if (!current.title) {
        current.title = clean(line);
      } else {
        current.bullets.push(clean(line));
      }
    }

    slides = slides.filter(function (s) {
      return s.title || s.bullets.length;
    });
    slides.forEach(function (s, idx) {
      if (!s.title) s.title = 'Slide ' + (idx + 1);
      s.bullets = s.bullets.filter(function (b) { return b; }).slice(0, 12);
    });
    return slides.slice(0, 40);
  }

  function slidesPreviewHtml(slides) {
    if (!slides || !slides.length) return '';
    var html = '<div class="slides-preview">';
    slides.forEach(function (s, i) {
      html += '<div class="slide-card"><div class="slide-num">Slide ' + (i + 1) + '</div><div class="slide-title">' + escapeHtml(s.title) + '</div>';
      if (s.bullets.length) {
        html += '<ul>' + s.bullets.map(function (b) { return '<li>' + escapeHtml(b) + '</li>'; }).join('') + '</ul>';
      }
      html += '</div>';
    });
    return html + '</div>';
  }

  /* ---------- Print / PDF ---------- */

  function printCss() {
    return [
      '* { box-sizing: border-box; }',
      "body { margin: 0; background: #f3f4f6; color: #111827; font-family: Georgia, 'Times New Roman', serif; line-height: 1.6; }",
      '.print-hint { position: sticky; top: 0; display: flex; gap: 12px; align-items: center; justify-content: center; flex-wrap: wrap; padding: 10px 16px; background: #111827; color: #f9fafb; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; font-size: 13px; }',
      '.print-hint button { background: #ff7a45; color: #fff; border: 0; border-radius: 999px; padding: 8px 16px; font-weight: 700; font-size: 13px; cursor: pointer; }',
      '.doc { max-width: 780px; margin: 24px auto; background: #fff; padding: 40px 44px; border-radius: 12px; box-shadow: 0 10px 30px rgba(15,23,42,.08); }',
      ".doc h1, .doc h2, .doc h3 { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; line-height: 1.25; color: #0f172a; margin: 1.4em 0 .5em; }",
      '.doc h1 { font-size: 30px; margin-top: 0; }',
      '.doc h2 { font-size: 22px; }',
      '.doc h3 { font-size: 18px; }',
      '.doc p { margin: 0 0 12px; }',
      '.doc ul, .doc ol { margin: 0 0 14px; padding-left: 24px; }',
      '.doc li { margin: 4px 0; }',
      '.doc pre { background: #f8fafc; border: 1px solid #e2e8f0; padding: 14px; border-radius: 8px; white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 13px; line-height: 1.5; }',
      '.doc code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .9em; background: #f1f5f9; padding: 1px 4px; border-radius: 4px; }',
      '.doc pre code { background: transparent; padding: 0; }',
      '.doc blockquote { margin: 0 0 14px; border-left: 3px solid #cbd5e1; padding-left: 14px; color: #475569; }',
      '.doc table { border-collapse: collapse; width: 100%; margin: 0 0 16px; font-size: 14px; }',
      '.doc th, .doc td { border: 1px solid #cbd5e1; padding: 7px 9px; text-align: left; vertical-align: top; }',
      '.doc th { background: #f1f5f9; }',
      '.doc hr { border: 0; border-top: 1px solid #e2e8f0; margin: 22px 0; }',
      '.doc a { color: #1d4ed8; word-break: break-word; }',
      '.table-scroll { overflow-x: auto; }',
      '@media print { body { background: #fff; } .no-print { display: none !important; } .doc { margin: 0; padding: 0; max-width: none; box-shadow: none; border-radius: 0; } @page { margin: 18mm; } }'
    ].join('\n');
  }

  function buildPrintHtml(markdown, title) {
    var docTitle = title || 'Bork document';
    var content = MD.render(markdown, { interactive: false });
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
      escapeHtml(docTitle) + '</title><style>' + printCss() + '</style></head><body>' +
      '<div class="print-hint no-print"><span>Your print dialog should open automatically — choose Save as PDF.</span>' +
      '<button type="button" onclick="window.print()">Print / Save as PDF</button></div>' +
      '<article class="doc">' + content + '</article></body></html>';
  }

  function printPdf(markdown, base) {
    var html = buildPrintHtml(markdown, base);
    var win = null;
    try { win = window.open('', '_blank'); } catch (e) { win = null; }
    if (!win) {
      downloadText(html, base + '.html', 'text/html;charset=utf-8');
      return { ok: true, toast: 'Print window blocked — downloaded an HTML file instead' };
    }
    try {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } catch (e) {}
    setTimeout(function () {
      try { win.focus(); win.print(); } catch (e) {}
    }, 700);
    return { ok: true, toast: 'Print dialog opened — choose Save as PDF' };
  }

  /* ---------- Word (.docx) ---------- */

  function isTableSep(line) {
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

  function parseBlocks(markdown) {
    var md = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n');
    var codeBlocks = [];
    var text = md.replace(/```([\w+#.-]*)[ \t]*\n?([\s\S]*?)```/g, function (m, lang, code) {
      var idx = codeBlocks.length;
      codeBlocks.push({ lang: lang || '', code: code.replace(/\n$/, '') });
      return '\n\u0000CB' + idx + '\u0000\n';
    });
    var open = text.match(/```([\w+#.-]*)[ \t]*\n?([\s\S]*)$/);
    if (open) {
      var idx2 = codeBlocks.length;
      codeBlocks.push({ lang: open[1] || '', code: open[2] });
      text = text.slice(0, open.index) + '\n\u0000CB' + idx2 + '\u0000\n';
    }

    var lines = text.split('\n');
    var blocks = [];
    var para = [];

    function flushPara() {
      if (para.length) {
        blocks.push({ type: 'para', text: para.join(' ') });
        para = [];
      }
    }

    var i = 0;
    while (i < lines.length) {
      var trimmed = lines[i].trim();
      if (!trimmed) {
        flushPara();
        i++;
        continue;
      }

      var cb = trimmed.match(/^\u0000CB(\d+)\u0000$/);
      if (cb) {
        flushPara();
        blocks.push({ type: 'code', text: codeBlocks[Number(cb[1])].code });
        i++;
        continue;
      }

      var hm = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (hm) {
        flushPara();
        blocks.push({ type: 'heading', level: Math.min(hm[1].length, 3), text: hm[2] });
        i++;
        continue;
      }

      if (/^([-*_])(?:\s*\1){2,}\s*$/.test(trimmed)) {
        flushPara();
        i++;
        continue;
      }

      if (/^>\s?/.test(trimmed)) {
        flushPara();
        var q = [];
        while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
          q.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        blocks.push({ type: 'quote', text: q.join(' ') });
        continue;
      }

      if (trimmed.indexOf('|') !== -1 && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        flushPara();
        var header = splitRow(trimmed);
        i += 2;
        var rows = [header];
        while (i < lines.length && lines[i].trim() && lines[i].indexOf('|') !== -1) {
          rows.push(splitRow(lines[i].trim()));
          i++;
        }
        blocks.push({ type: 'table', rows: rows });
        continue;
      }

      if (/^[-*+]\s+/.test(trimmed)) {
        flushPara();
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          blocks.push({ type: 'bullet', text: lines[i].trim().replace(/^[-*+]\s+/, '') });
          i++;
        }
        continue;
      }

      if (/^\d+[.)]\s+/.test(trimmed)) {
        flushPara();
        while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
          blocks.push({ type: 'numbered', text: lines[i].trim().replace(/^\d+[.)]\s+/, '') });
          i++;
        }
        continue;
      }

      para.push(trimmed);
      i++;
    }
    flushPara();
    return blocks;
  }

  async function exportDocx(markdown, base) {
    var blocks = parseBlocks(markdown);
    if (!blocks.length) return { ok: false, message: 'Nothing to export yet.' };

    var lib = window.docx;
    if (lib && lib.Document && lib.Packer) {
      try {
        var D = lib;
        var children = [];

        function runs(text, opts) {
          var o = opts || {};
          return [new D.TextRun({
            text: String(text == null ? '' : text),
            size: o.size || 22,
            bold: !!o.bold,
            italics: !!o.italics,
            font: o.font || 'Calibri',
            color: o.color || '1F2937'
          })];
        }

        blocks.forEach(function (b) {
          if (b.type === 'heading') {
            var hl = b.level === 1 ? D.HeadingLevel.HEADING_1 : (b.level === 2 ? D.HeadingLevel.HEADING_2 : D.HeadingLevel.HEADING_3);
            children.push(new D.Paragraph({
              text: MD.stripInline(b.text),
              heading: hl,
              spacing: { before: b.level === 1 ? 120 : 240, after: 120 }
            }));
          } else if (b.type === 'bullet') {
            children.push(new D.Paragraph({
              children: runs(MD.stripInline(b.text)),
              bullet: { level: 0 },
              spacing: { after: 80 }
            }));
          } else if (b.type === 'numbered') {
            children.push(new D.Paragraph({
              children: runs(MD.stripInline(b.text)),
              bullet: { level: 0 },
              spacing: { after: 80 }
            }));
          } else if (b.type === 'quote') {
            children.push(new D.Paragraph({
              children: runs(MD.stripInline(b.text), { italics: true, color: '4B5563' }),
              indent: { left: 360 },
              spacing: { after: 140 }
            }));
          } else if (b.type === 'code') {
            b.text.split('\n').forEach(function (line) {
              children.push(new D.Paragraph({
                children: [new D.TextRun({ text: line || ' ', font: 'Consolas', size: 19, color: '111827' })],
                spacing: { after: 0 }
              }));
            });
            children.push(new D.Paragraph({ text: '', spacing: { after: 100 } }));
          } else if (b.type === 'table') {
            var tableRows = b.rows.map(function (r, ri) {
              return new D.TableRow({
                children: r.map(function (c) {
                  return new D.TableCell({
                    children: [new D.Paragraph({
                      children: runs(MD.stripInline(c), { bold: ri === 0, size: 20 })
                    })]
                  });
                })
              });
            });
            children.push(new D.Table({
              rows: tableRows,
              width: { size: 100, type: D.WidthType.PERCENTAGE }
            }));
            children.push(new D.Paragraph({ text: '', spacing: { after: 120 } }));
          } else if (b.type === 'para') {
            children.push(new D.Paragraph({
              children: runs(MD.stripInline(b.text)),
              spacing: { after: 140 }
            }));
          }
        });

        var doc = new D.Document({ sections: [{ properties: {}, children: children }] });
        var blob = await D.Packer.toBlob(doc);
        downloadBlob(blob, base + '.docx');
        return { ok: true, toast: 'Word document downloaded' };
      } catch (e) {
        /* fall through to the compatible fallback below */
      }
    }

    var content = MD.render(markdown, { interactive: false });
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' +
      escapeHtml(base) + '</title><style>' + printCss() + ' body { background: #fff; } .doc { margin: 0; padding: 0; max-width: none; box-shadow: none; border-radius: 0; }</style></head><body><div class="doc">' +
      content + '</div></body></html>';
    downloadText('\ufeff' + html, base + '.doc', 'application/msword');
    return { ok: true, toast: 'Downloaded a Word-compatible .doc file' };
  }

  /* ---------- PowerPoint (.pptx) ---------- */

  function slidesFallbackHtml(slides) {
    var slideHtml = slides.map(function (s, i) {
      return '<section class="slide"><div class="num">' + (i + 1) + ' / ' + slides.length + '</div><h1>' + escapeHtml(s.title) + '</h1>' +
        (s.bullets.length ? '<ul>' + s.bullets.map(function (b) { return '<li>' + escapeHtml(b) + '</li>'; }).join('') + '</ul>' : '') +
        '</section>';
    }).join('');
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
      escapeHtml(slides[0].title || 'Slides') + '</title><style>' +
      'body{margin:0;background:#111827;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#111827}' +
      '.slide{background:#fff;max-width:960px;margin:24px auto;padding:48px;border-radius:16px;min-height:540px;box-sizing:border-box;display:flex;flex-direction:column}' +
      '.num{color:#94a3b8;font-weight:700;font-size:13px;letter-spacing:.08em;text-transform:uppercase}' +
      'h1{font-size:40px;margin:18px 0 24px;line-height:1.1}' +
      'ul{margin:0;padding-left:24px;font-size:22px;line-height:1.6;color:#334155}li{margin:8px 0}' +
      '@media print{body{background:#fff}.slide{margin:0;border-radius:0;page-break-after:always;max-width:none}}' +
      '</style></head><body>' + slideHtml + '</body></html>';
  }

  async function exportPptx(markdown, base) {
    var slides = parseSlides(markdown);
    if (!slides.length) return { ok: false, message: 'Nothing to export yet.' };

    if (window.PptxGenJS) {
      try {
        var pptx = new window.PptxGenJS();
        pptx.layout = 'LAYOUT_WIDE';
        pptx.author = 'Bork';
        pptx.company = 'Bork';
        pptx.title = slides[0].title || 'Bork Presentation';

        slides.forEach(function (s, idx) {
          var slide = pptx.addSlide();
          slide.background = { color: 'FFFFFF' };
          slide.addShape(pptx.ShapeType.rect, {
            x: 0, y: 0, w: 0.22, h: 7.5,
            fill: { color: 'FF7A45' },
            line: { color: 'FF7A45', width: 1 }
          });
          slide.addText(s.title || ('Slide ' + (idx + 1)), {
            x: 0.7, y: 0.5, w: 11.9, h: 1.1,
            fontSize: idx === 0 ? 40 : 32,
            bold: true, color: '111827', fontFace: 'Arial', valign: 'middle'
          });
          if (s.bullets.length) {
            var text = s.bullets.map(function (b) {
              return { text: b, options: { bullet: true, breakLine: true } };
            });
            slide.addText(text, {
              x: 0.9, y: 1.9, w: 11.7, h: 4.7,
              fontSize: 20, color: '374151', fontFace: 'Arial', valign: 'top'
            });
          }
          slide.addText('Made with Bork', {
            x: 10.4, y: 7.05, w: 2.7, h: 0.3,
            fontSize: 10, color: '9CA3AF', fontFace: 'Arial', align: 'right'
          });
        });

        await pptx.writeFile({ fileName: base + '.pptx' });
        return { ok: true, toast: 'PowerPoint downloaded' };
      } catch (e) {
        /* fall through to the HTML slides fallback */
      }
    }

    downloadText(slidesFallbackHtml(slides), base + '-slides.html', 'text/html;charset=utf-8');
    return { ok: true, toast: 'PPTX library unavailable — downloaded HTML slides instead' };
  }

  /* ---------- Excel (.xlsx) ---------- */

  function exportXlsx(text, base) {
    var rows = parseCsv(extractCsv(text));
    if (!rows.length) return { ok: false, message: 'Nothing to export yet.' };

    if (window.XLSX && window.XLSX.utils) {
      try {
        var ws = window.XLSX.utils.aoa_to_sheet(rows);
        ws['!cols'] = rows[0].map(function (_, ci) {
          var w = 8;
          rows.forEach(function (r) {
            var len = String(r[ci] == null ? '' : r[ci]).length;
            if (len > w) w = len;
          });
          if (w > 50) w = 50;
          return { wch: w + 2 };
        });
        var wb = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
        window.XLSX.writeFile(wb, base + '.xlsx');
        return { ok: true, toast: 'Excel spreadsheet downloaded' };
      } catch (e) {
        /* fall through to the .xls fallback */
      }
    }

    var table = '<table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:13px">' +
      rows.map(function (r, ri) {
        return '<tr>' + r.map(function (c) {
          return ri === 0
            ? '<th style="background:#f1f5f9;text-align:left">' + escapeHtml(c) + '</th>'
            : '<td>' + escapeHtml(c) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</table>';
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' +
      escapeHtml(base) + '</title></head><body>' + table + '</body></html>';
    downloadText('\ufeff' + html, base + '.xls', 'application/vnd.ms-excel');
    return { ok: true, toast: 'XLSX library unavailable — downloaded an Excel-compatible .xls file' };
  }

  /* ---------- Filenames ---------- */

  function baseFromContent(content, type, fallback) {
    var text = String(content || '');
    if (type === 'pptx') {
      var slides = parseSlides(text);
      if (slides.length && slides[0].title) {
        var s = slug(slides[0].title);
        if (s) return s;
      }
      return fallback || 'bork-presentation';
    }
    if (type === 'xlsx') {
      return fallback || 'bork-sheet';
    }
    var m = text.match(/^\s*#\s+(.+)$/m) || text.match(/^\s*#{1,3}\s+(.+)$/m);
    var s2 = m ? slug(MD.stripInline(m[1])) : '';
    return s2 || fallback || 'bork-document';
  }

  function buildSlideshowHtml(slides) {
    if (!slides || !slides.length) return '';
    var data = JSON.stringify(slides).replace(/</g, '\\u003c');
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bork animated slideshow</title>
<style>
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body { background: #0b0d12; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; overflow: hidden; }
  .deck { position: relative; width: 100%; height: 100%; }
  .slide { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding: clamp(28px, 6vw, 80px); opacity: 0; transform: translateX(48px) scale(0.985); transition: opacity .55s ease, transform .6s cubic-bezier(.2,.8,.2,1); pointer-events: none; background: radial-gradient(900px 520px at 85% 10%, rgba(255,138,76,.18), transparent 60%), radial-gradient(800px 520px at 5% 95%, rgba(255,77,125,.14), transparent 58%), #0f131c; }
  .slide.active { opacity: 1; transform: none; pointer-events: auto; z-index: 2; }
  .slide h1 { margin: 0 0 26px; font-size: clamp(30px, 6vw, 64px); line-height: 1.06; letter-spacing: -0.035em; }
  .slide ul { margin: 0; padding: 0 0 0 1.2em; font-size: clamp(17px, 2.7vw, 28px); line-height: 1.55; color: #cbd5e1; max-width: 76%; }
  .slide li { margin: 10px 0; }
  .slide.active h1 { animation: rise .65s .14s cubic-bezier(.2,.8,.2,1) both; }
  .slide.active .eyebrow { animation: rise .55s .08s ease both; }
  .slide.active li { animation: rise .55s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(0.35s + var(--i) * 0.18s); }
  .slide.active .accent-bar { animation: grow .7s .1s ease both; }
  .eyebrow { color: #ffb078; font-size: clamp(11px, 1.6vw, 14px); font-weight: 800; letter-spacing: .14em; text-transform: uppercase; margin-bottom: 18px; }
  .accent-bar { width: 72px; height: 6px; border-radius: 999px; background: linear-gradient(135deg, #ff9a4d, #ff4d7d); margin-bottom: 26px; }
  .hud { position: fixed; left: 0; right: 0; bottom: 0; z-index: 10; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px calc(14px + env(safe-area-inset-bottom)); background: linear-gradient(transparent, rgba(5,7,12,.88)); font-size: 12px; color: #94a3b8; }
  .hud-buttons { display: flex; gap: 8px; }
  .hud button { border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.07); color: #e2e8f0; border-radius: 999px; padding: 8px 13px; font-weight: 700; font-size: 12px; cursor: pointer; }
  .hud button:hover { background: rgba(255,255,255,.13); }
  .progress { position: fixed; top: 0; left: 0; right: 0; height: 4px; background: rgba(255,255,255,.08); z-index: 10; }
  .progress-bar { height: 100%; width: 0%; background: linear-gradient(135deg, #ff9a4d, #ff4d7d); transition: width .45s ease; }
  @keyframes rise { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes grow { from { width: 0; } to { width: 72px; } }
  @media (max-width: 720px) { .slide { padding: 26px 22px 78px; } .slide ul { max-width: 100%; font-size: 18px; } .slide h1 { font-size: 32px; } .hud { padding-left: 12px; padding-right: 12px; } }
</style>
</head>
<body>
  <div class="progress"><div class="progress-bar" id="bar"></div></div>
  <div class="deck" id="deck"></div>
  <div class="hud"><span id="counter">1 / ${slides.length}</span><div class="hud-buttons"><button type="button" id="prevBtn">Prev</button><button type="button" id="playBtn">Pause</button><button type="button" id="nextBtn">Next</button></div></div>
<script>
(function () {
  var slides = ${data};
  var deck = document.getElementById('deck');
  var counter = document.getElementById('counter');
  var bar = document.getElementById('bar');
  var playBtn = document.getElementById('playBtn');
  var index = 0;
  var playing = true;
  var timer = null;
  function render() {
    deck.innerHTML = '';
    slides.forEach(function (s, i) {
      var el = document.createElement('section');
      el.className = 'slide';
      var accent = document.createElement('div');
      accent.className = 'accent-bar';
      var eyebrow = document.createElement('div');
      eyebrow.className = 'eyebrow';
      eyebrow.textContent = 'Slide ' + (i + 1);
      var title = document.createElement('h1');
      title.textContent = s.title || ('Slide ' + (i + 1));
      el.appendChild(accent);
      el.appendChild(eyebrow);
      el.appendChild(title);
      if (s.bullets && s.bullets.length) {
        var ul = document.createElement('ul');
        s.bullets.forEach(function (b, bi) {
          var li = document.createElement('li');
          li.style.setProperty('--i', String(bi));
          li.textContent = b;
          ul.appendChild(li);
        });
        el.appendChild(ul);
      }
      deck.appendChild(el);
    });
    show(0);
  }
  function show(nextIndex) {
    index = Math.max(0, Math.min(slides.length - 1, nextIndex));
    var nodes = deck.querySelectorAll('.slide');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].classList.toggle('active', i === index);
    }
    counter.textContent = (index + 1) + ' / ' + slides.length;
    bar.style.width = String(((index + 1) / slides.length) * 100) + '%';
    schedule();
  }
  function schedule() {
    if (timer) clearTimeout(timer);
    if (!playing) return;
    timer = setTimeout(function () {
      if (index >= slides.length - 1) { playing = false; playBtn.textContent = 'Play'; return; }
      show(index + 1);
    }, 6000);
  }
  function togglePlay() {
    playing = !playing;
    playBtn.textContent = playing ? 'Pause' : 'Play';
    if (playing) schedule(); else if (timer) clearTimeout(timer);
  }
  document.getElementById('prevBtn').addEventListener('click', function () { show(index - 1); });
  document.getElementById('nextBtn').addEventListener('click', function () { show(index + 1); });
  playBtn.addEventListener('click', togglePlay);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); show(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
  });
  render();
})();
</script>
</body>
</html>`;
  }

  window.BorkExport = {
    escapeHtml: escapeHtml,
    slug: slug,
    downloadBlob: downloadBlob,
    downloadText: downloadText,
    ensureHtmlDoc: ensureHtmlDoc,
    extractDesignHtml: extractDesignHtml,
    baseFromHtml: baseFromHtml,
    extractCsv: extractCsv,
    parseCsv: parseCsv,
    csvPreviewHtml: csvPreviewHtml,
    parseSlides: parseSlides,
    slidesPreviewHtml: slidesPreviewHtml,
    buildSlideshowHtml: buildSlideshowHtml,
    baseFromContent: baseFromContent,
    exportDocx: exportDocx,
    printPdf: printPdf,
    exportPptx: exportPptx,
    exportXlsx: exportXlsx
  };
})();
