/**
 * M AI Hub — Fast Safe Markdown + Code Highlighter + HTML Preview hook
 */
(function (global) {
  'use strict';

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function highlightCode(rawCode, lang) {
    let code = escapeHtml(rawCode);
    const l = (lang || '').toLowerCase();
    // Keep lightweight single-pass style highlighter using placeholders so tags never collide
    const tokens = [];
    const stash = (cls, text) => {
      const id = `\u0000T${tokens.length}\u0000`;
      tokens.push(`<span class="tok-${cls}">${text}</span>`);
      return id;
    };

    // Comments
    if (l === 'python' || l === 'py' || l === 'ruby' || l === 'rb' || l === 'bash' || l === 'sh' || l === 'kivy' || l === 'kv') {
      code = code.replace(/(#[^\n]*)/g, m => stash('com', m));
    } else if (l === 'html' || l === 'xml') {
      code = code.replace(/(&lt;!--[\s\S]*?--&gt;)/g, m => stash('com', m));
    } else {
      code = code.replace(/(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g, m => stash('com', m));
    }

    // Strings
    code = code.replace(/(&quot;(?:\\.|[^&]|&(?!quot;))*?&quot;|&#39;(?:\\.|[^&]|&(?!#39;))*?&#39;|`[^`]*`)/g, m => stash('str', m));

    // HTML tags
    if (l === 'html' || l === 'xml') {
      code = code.replace(/(&lt;\/?)([a-zA-Z0-9-]+)([\s\S]*?)(&gt;)/g, (_, o, tag, attrs, c) =>
        `${stash('pun', o)}${stash('kw', tag)}${attrs}${stash('pun', c)}`
      );
    } else {
      // Keywords
      const kw = /\b(def|class|return|import|from|as|if|elif|else|for|while|try|except|finally|with|lambda|async|await|yield|end|module|puts|require|attr_reader|attr_accessor|const|let|var|function|new|true|false|null|None|True|False|void|int|float|double|char|bool|string|std|include|public|private|static|override|fun|val|package|export|default|switch|case|break|continue|struct|auto)\b/g;
      code = code.replace(kw, m => stash('kw', m));
      // Numbers
      code = code.replace(/\b(\d+(?:\.\d+)?|0x[0-9a-fA-F]+)\b/g, m => stash('num', m));
      // Function calls
      code = code.replace(/\b([a-zA-Z_]\w*)(?=\s*\()/g, m => stash('fn', m));
    }

    // Restore placeholders
    code = code.replace(/\u0000T(\d+)\u0000/g, (_, idx) => tokens[Number(idx)]);
    return code;
  }

  function formatInline(raw) {
    let s = escapeHtml(raw);
    // Inline code first via stash
    const inlines = [];
    s = s.replace(/`([^`\n]+)`/g, (_, code) => {
      const id = `\u0000C${inlines.length}\u0000`;
      inlines.push(`<code class="md-inline-code">${code}</code>`);
      return id;
    });
    // Links [text](https://...)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="md-link">$1</a>');
    // Bold + Italic
    s = s.replace(/\*\*\*([^*\n]+)\*\*\*/g, '<strong><em>$1</em></strong>');
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
    s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    // Restore inline code
    s = s.replace(/\u0000C(\d+)\u0000/g, (_, idx) => inlines[Number(idx)]);
    return s;
  }

  function renderMarkdown(markdown) {
    if (!markdown) return '';
    const blocks = [];
    // Extract fenced code blocks safely
    let text = String(markdown).replace(/\r\n/g, '\n');
    let openFence = false;
    text = text.replace(/```([a-zA-Z0-9_+#.-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const cleanLang = (lang || 'code').trim();
      const rawCode = code.replace(/\n$/, '');
      const isHtml = cleanLang.toLowerCase() === 'html' || rawCode.trim().toLowerCase().startsWith('<!doctype html') || rawCode.includes('<html');
      const id = `\u0000B${blocks.length}\u0000`;
      const encodedRaw = encodeURIComponent(rawCode);
      const previewBtn = isHtml
        ? `<button class="code-action-btn preview-btn" data-action="preview-html" data-code="${encodedRaw}" title="Preview HTML">▶ Preview</button>`
        : '';
      blocks.push(
        `<div class="code-card">` +
          `<div class="code-card-head">` +
            `<span class="code-lang">${escapeHtml(cleanLang)}</span>` +
            `<div class="code-actions">${previewBtn}<button class="code-action-btn copy-btn" data-action="copy-code" data-code="${encodedRaw}">Salin</button></div>` +
          `</div>` +
          `<pre class="code-pre"><code>${highlightCode(rawCode, cleanLang)}</code></pre>` +
        `</div>`
      );
      return `\n${id}\n`;
    });

    // Handle unclosed streaming fence gracefully
    const fenceIdx = text.indexOf('```');
    if (fenceIdx !== -1) {
      openFence = true;
      const tail = text.slice(fenceIdx + 3);
      const nlIdx = tail.indexOf('\n');
      const lang = nlIdx !== -1 ? tail.slice(0, nlIdx).trim() : 'code';
      const rawCode = nlIdx !== -1 ? tail.slice(nlIdx + 1) : '';
      const id = `\u0000B${blocks.length}\u0000`;
      blocks.push(
        `<div class="code-card streaming-code">` +
          `<div class="code-card-head"><span class="code-lang">${escapeHtml(lang || 'code')}</span><span class="code-streaming-pill">menulis…</span></div>` +
          `<pre class="code-pre"><code>${highlightCode(rawCode, lang)}</code></pre>` +
        `</div>`
      );
      text = text.slice(0, fenceIdx) + `\n${id}\n`;
    }

    const lines = text.split('\n');
    const html = [];
    let listType = null;
    let inTable = false;
    let tableRows = [];

    const closeList = () => {
      if (listType) {
        html.push(`</${listType}>`);
        listType = null;
      }
    };
    const flushTable = () => {
      if (!inTable || tableRows.length === 0) return;
      let t = '<div class="md-table-wrap"><table class="md-table">';
      tableRows.forEach((row, ri) => {
        const cells = row.split('|').map(c => c.trim()).filter((_, idx, arr) => !(idx === 0 && arr[0] === '') && !(idx === arr.length - 1 && arr[arr.length - 1] === ''));
        if (ri === 1 && cells.every(c => /^:?-{2,}:?$/.test(c))) return;
        const tag = ri === 0 ? 'th' : 'td';
        t += '<tr>' + cells.map(c => `<${tag}>${formatInline(c)}</${tag}>`).join('') + '</tr>';
      });
      t += '</table></div>';
      html.push(t);
      inTable = false;
      tableRows = [];
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trim = line.trim();

      if (/^\u0000B\d+\u0000$/.test(trim)) {
        closeList();
        flushTable();
        html.push(trim);
        continue;
      }
      if (!trim) {
        closeList();
        flushTable();
        continue;
      }
      if (/^\|.+\|$/.test(trim)) {
        closeList();
        inTable = true;
        tableRows.push(trim);
        continue;
      } else {
        flushTable();
      }
      if (/^---+$/.test(trim)) {
        closeList();
        html.push('<hr class="md-hr"/>');
        continue;
      }
      const hMatch = trim.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        closeList();
        const lvl = hMatch[1].length;
        html.push(`<h${lvl} class="md-h md-h${lvl}">${formatInline(hMatch[2])}</h${lvl}>`);
        continue;
      }
      if (trim.startsWith('>')) {
        closeList();
        html.push(`<blockquote class="md-quote">${formatInline(trim.replace(/^>\s?/, ''))}</blockquote>`);
        continue;
      }
      const ulMatch = line.match(/^\s*[-*•]\s+(.+)$/);
      if (ulMatch) {
        if (listType !== 'ul') { closeList(); html.push('<ul class="md-list">'); listType = 'ul'; }
        html.push(`<li>${formatInline(ulMatch[1])}</li>`);
        continue;
      }
      const olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
      if (olMatch) {
        if (listType !== 'ol') { closeList(); html.push('<ol class="md-list md-ol">'); listType = 'ol'; }
        html.push(`<li>${formatInline(olMatch[1])}</li>`);
        continue;
      }
      closeList();
      html.push(`<p class="md-p">${formatInline(line)}</p>`);
    }
    closeList();
    flushTable();

    let out = html.join('\n');
    out = out.replace(/\u0000B(\d+)\u0000/g, (_, idx) => blocks[Number(idx)]);
    return out;
  }

  global.MAIMarkdown = {
    renderMarkdown,
    escapeHtml
  };
})(window);
