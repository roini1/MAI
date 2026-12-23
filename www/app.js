/**
 * M AI Hub — Core Application Controller
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'mai_hub_state_v1';

  const THEME_PARTICLES = {
    obsidian: [[255, 106, 26], [255, 179, 71]],
    crimson:  [[244, 63, 94],  [251, 146, 60]],
    amoled:   [[255, 115, 29], [255, 194, 97]],
    cyan:     [[14, 165, 233], [103, 232, 249]]
  };

  const { DEFAULT_PROVIDERS, SYSTEM_PRESETS, isCapacitorNative, sendChat, testConnection } = window.MAIProviders;
  const { renderMarkdown, escapeHtml } = window.MAIMarkdown;

  // State creation & migration
  function createDefaultState() {
    const providerConfigs = {};
    for (const p of DEFAULT_PROVIDERS) {
      providerConfigs[p.id] = {
        ...p,
        apiKey: ''
      };
    }
    return {
      activeView: 'chat',
      activeProviderId: 'deepseek',
      arenaSelected: ['deepseek', 'qwen', 'gemini', 'openai', 'claude'],
      arenaTwoCol: false,
      activeSessionId: null,
      sessions: [],
      settings: {
        theme: 'obsidian',
        particles: 'full',
        useStream: true,
        demoFallback: true,
        temperature: 0.7,
        maxTokens: 2048,
        fontSize: 14.5,
        systemPrompt: SYSTEM_PRESETS[0].prompt
      },
      providers: providerConfigs
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      const base = createDefaultState();
      // Merge saved provider fields while ensuring newly added providers exist
      for (const p of DEFAULT_PROVIDERS) {
        if (parsed.providers && parsed.providers[p.id]) {
          base.providers[p.id] = { ...p, ...parsed.providers[p.id], id: p.id, protocol: p.protocol, models: p.models };
        }
      }
      base.activeProviderId = parsed.activeProviderId && base.providers[parsed.activeProviderId] ? parsed.activeProviderId : 'deepseek';
      base.arenaSelected = Array.isArray(parsed.arenaSelected) && parsed.arenaSelected.length ? parsed.arenaSelected.filter(id => base.providers[id]) : base.arenaSelected;
      base.arenaTwoCol = !!parsed.arenaTwoCol;
      base.sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
      base.activeSessionId = parsed.activeSessionId || (base.sessions[0]?.id || null);
      base.settings = { ...base.settings, ...(parsed.settings || {}) };
      return base;
    } catch (_) {
      return createDefaultState();
    }
  }

  let state = loadState();
  let ember = null;
  let pendingAttachments = [];
  let activeAbortCtrl = null;
  let isGenerating = false;
  let arenaAbortCtrls = [];
  let lastPreviewCode = '';

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast('Penyimpanan penuh—hapus beberapa lampiran/riwayat lama.');
    }
  }

  function toast(msg, ms = 2600) {
    const c = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .25s, transform .25s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-10px)';
      setTimeout(() => el.remove(), 260);
    }, ms);
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function getActiveProvider() {
    return state.providers[state.activeProviderId] || state.providers.deepseek;
  }

  function isProviderLive(p) {
    return !!(p && ((p.apiKey && p.apiKey.trim()) || p.allowNoKey));
  }

  function getActiveSession() {
    if (!state.activeSessionId) return null;
    return state.sessions.find(s => s.id === state.activeSessionId) || null;
  }

  function ensureActiveSession() {
    let sess = getActiveSession();
    if (!sess) {
      sess = {
        id: uid('chat'),
        title: 'Obrolan Baru',
        providerId: state.activeProviderId,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: []
      };
      state.sessions.unshift(sess);
      state.activeSessionId = sess.id;
      saveState();
    }
    return sess;
  }

  // ---------------- Boot Animation ----------------
  function runBoot() {
    const bar = document.getElementById('boot-bar');
    const status = document.getElementById('boot-status');
    const screen = document.getElementById('boot-screen');
    const steps = [
      { p: 32, t: 'Memanaskan inti bara M AI…' },
      { p: 68, t: 'Memuat 9 adapter mesin AI…' },
      { p: 100, t: isCapacitorNative() ? 'Mode APK Native (CORS bypass ON)' : 'Core siap tempur!' }
    ];
    let i = 0;
    const step = () => {
      if (i < steps.length) {
        bar.style.width = steps[i].p + '%';
        status.textContent = steps[i].t;
        i++;
        setTimeout(step, 330);
      } else {
        setTimeout(() => {
          screen.classList.add('boot-hide');
          setTimeout(() => screen.remove(), 700);
        }, 200);
      }
    };
    setTimeout(step, 120);
  }

  // ---------------- Theme & Settings Apply ----------------
  function applySettings() {
    document.body.setAttribute('data-theme', state.settings.theme);
    document.documentElement.style.setProperty('--font-size', `${state.settings.fontSize}px`);
    if (ember) {
      const pair = THEME_PARTICLES[state.settings.theme] || THEME_PARTICLES.obsidian;
      ember.setThemeColors(pair[0], pair[1]);
      ember.setMode(state.settings.particles);
    }

    document.querySelectorAll('.theme-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === state.settings.theme);
    });
    document.getElementById('opt-particles').value = state.settings.particles;
    document.getElementById('opt-stream').checked = !!state.settings.useStream;
    document.getElementById('opt-demo').checked = !!state.settings.demoFallback;
    document.getElementById('opt-temp').value = state.settings.temperature;
    document.getElementById('val-temp').textContent = state.settings.temperature;
    document.getElementById('opt-tokens').value = state.settings.maxTokens;
    document.getElementById('val-tokens').textContent = state.settings.maxTokens;
    document.getElementById('opt-font').value = state.settings.fontSize;
    document.getElementById('val-font').textContent = state.settings.fontSize;
    document.getElementById('system-prompt-input').value = state.settings.systemPrompt || '';

    renderDiagnostics();
  }

  function renderHeader() {
    const p = getActiveProvider();
    const live = isProviderLive(p);
    const label = document.getElementById('active-provider-label');
    label.innerHTML = `<span class="dot-status ${live ? 'live' : 'demo'}"></span>${escapeHtml(p.name)}`;

    const badge = document.getElementById('mode-badge');
    if (state.activeView === 'arena') {
      badge.textContent = `ARENA ${state.arenaSelected.length}`;
      badge.className = 'mode-badge';
    } else if (live) {
      badge.textContent = 'LIVE';
      badge.className = 'mode-badge is-live';
    } else {
      badge.textContent = 'DEMO';
      badge.className = 'mode-badge';
    }
  }

  function renderHeroChips() {
    const row = document.getElementById('hero-provider-chips');
    const featured = ['deepseek', 'qwen', 'gemini', 'openai', 'claude', 'openrouter'];
    row.innerHTML = featured.map(id => {
      const p = state.providers[id];
      const live = isProviderLive(p);
      return `<span class="mini-chip" style="border-color:${live ? 'rgba(16,185,129,0.45)' : 'var(--border)'}; color:${live ? '#6ee7b7' : 'var(--text-dim)'}">${escapeHtml(p.name)}${live ? ' •' : ''}</span>`;
    }).join('');
  }

  // ---------------- View Navigation ----------------
  function switchView(viewName) {
    state.activeView = viewName;
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${viewName}`));
    const btns = document.querySelectorAll('.nav-btn');
    let idx = 0;
    btns.forEach(b => {
      const isAct = b.dataset.view === viewName;
      b.classList.toggle('active', isAct);
      if (isAct) idx = Number(b.dataset.idx);
    });
    document.getElementById('nav-indicator').style.transform = `translateX(${idx * 100}%)`;
    renderHeader();
    if (viewName === 'vault') renderVault();
    if (viewName === 'arena') renderArenaChips();
    if (viewName === 'settings') renderDiagnostics();
  }

  // ---------------- Drawer & Sheet ----------------
  function openBackdrop() {
    document.getElementById('backdrop').classList.add('open');
  }
  function closeOverlays() {
    document.getElementById('backdrop').classList.remove('open');
    document.getElementById('history-drawer').classList.remove('open');
    document.getElementById('provider-sheet').classList.remove('open');
  }
  function openDrawer() {
    closeOverlays();
    openBackdrop();
    renderHistory();
    document.getElementById('history-drawer').classList.add('open');
  }
  function openProviderSheet() {
    closeOverlays();
    openBackdrop();
    const list = document.getElementById('provider-sheet-list');
    list.innerHTML = DEFAULT_PROVIDERS.map(def => {
      const p = state.providers[def.id];
      const live = isProviderLive(p);
      const act = p.id === state.activeProviderId;
      return `
        <button class="sheet-item ${act ? 'active' : ''}" data-pick="${p.id}">
          <div style="display:flex; align-items:center; gap:10px;">
            <div class="provider-icon-sq" style="background:${p.color}; width:34px; height:34px;">${escapeHtml(p.short)}</div>
            <div>
              <div style="font-weight:800; font-size:13.5px;">${escapeHtml(p.name)}</div>
              <div style="font-size:11px; color:var(--text-dim);">${escapeHtml(p.model)}</div>
            </div>
          </div>
          <span class="pill-tag ${live ? '' : 'pill-demo'}" style="${live ? 'background:rgba(16,185,129,0.16); color:#6ee7b7; border:1px solid rgba(16,185,129,0.4);' : ''}">${live ? 'LIVE' : 'DEMO'}</span>
        </button>`;
    }).join('');
    document.getElementById('provider-sheet').classList.add('open');
  }

  // ---------------- History ----------------
  function renderHistory() {
    const q = (document.getElementById('history-search').value || '').toLowerCase();
    const el = document.getElementById('history-list');
    const filtered = state.sessions.filter(s => !q || (s.title || '').toLowerCase().includes(q));
    if (filtered.length === 0) {
      el.innerHTML = `<div style="text-align:center; color:var(--text-muted); font-size:12px; padding:24px 8px;">Belum ada riwayat obrolan.</div>`;
      return;
    }
    el.innerHTML = filtered.map(s => {
      const p = state.providers[s.providerId] || state.providers.deepseek;
      const act = s.id === state.activeSessionId;
      const dateStr = new Date(s.updatedAt || s.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      return `
        <div class="hist-item ${act ? 'active' : ''}" data-sid="${s.id}">
          <div class="hist-meta">
            <div class="hist-title">${escapeHtml(s.title || 'Obrolan Baru')}</div>
            <div class="hist-sub">${escapeHtml(p.name)} • ${s.messages.length} pesan • ${dateStr}</div>
          </div>
          <button class="hist-del" data-del-sid="${s.id}" title="Hapus">✕</button>
        </div>`;
    }).join('');
  }

  // ---------------- Chat Rendering ----------------
  function renderAttachmentsHtml(atts) {
    if (!atts || !atts.length) return '';
    return `<div class="msg-atts">` + atts.map(a => {
      if (a.kind === 'image') return `<img class="msg-att-img" src="${a.dataUrl}" alt="${escapeHtml(a.name)}" />`;
      return `<span class="msg-att-file">📄 ${escapeHtml(a.name)}</span>`;
    }).join('') + `</div>`;
  }

  function buildMessageHtml(msg, idx, isStreaming = false) {
    const isUser = msg.role === 'user';
    const p = state.providers[msg.providerId] || getActiveProvider();
    const avatarStyle = isUser ? '' : `background:${p.color}; box-shadow:0 0 12px ${p.glow};`;
    const avatarText = isUser ? 'MU' : escapeHtml(p.short);

    let inner = '';
    if (isUser) {
      inner = `${renderAttachmentsHtml(msg.attachments)}<div>${escapeHtml(msg.content).replace(/\n/g, '<br/>')}</div>`;
    } else if (isStreaming && !msg.content && !msg.thinking) {
      inner = `<div class="thinking-orb-row"><span class="reactor-orb"></span><span>${escapeHtml(p.name)} sedang memproses…</span></div>`;
    } else {
      const thinkBlock = msg.thinking
        ? `<details class="think-box" ${isStreaming && !msg.content ? 'open' : ''}><summary>⚡ Alur Berpikir (${escapeHtml(p.name)})</summary><div class="think-content">${escapeHtml(msg.thinking)}</div></details>`
        : '';
      const rendered = renderMarkdown(msg.content || '');
      inner = thinkBlock + `<div class="${isStreaming ? 'streaming-cursor' : ''}">${rendered}</div>`;
    }

    const head = isUser
      ? `<div class="msg-head"><strong>Kamu</strong></div>`
      : `<div class="msg-head"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(msg.model || p.model)}</span>${msg.isDemo ? '<span class="pill-tag pill-demo">DEMO</span>' : ''}${msg.latencyMs ? `<span class="pill-tag pill-latency">${msg.latencyMs} ms</span>` : ''}</div>`;

    const actions = isUser
      ? ''
      : `<div class="msg-actions">
          <button class="msg-act-btn" data-msg-act="copy" data-idx="${idx}">Salin</button>
          <button class="msg-act-btn" data-msg-act="regen" data-idx="${idx}">Ulangi</button>
          <button class="msg-act-btn" data-msg-act="del" data-idx="${idx}">Hapus</button>
        </div>`;

    return `
      <div class="msg ${isUser ? 'user' : 'assistant'} ${msg.isError ? 'is-error' : ''}" id="msg-row-${idx}">
        <div class="msg-avatar" style="${avatarStyle}">${avatarText}</div>
        <div class="msg-body-wrap">
          ${head}
          <div class="msg-bubble">${inner}</div>
          ${!isStreaming ? actions : ''}
        </div>
      </div>`;
  }

  function renderChat() {
    const sess = getActiveSession();
    const list = document.getElementById('msg-list');
    const empty = document.getElementById('chat-empty');
    renderHeroChips();
    if (!sess || sess.messages.length === 0) {
      empty.style.display = 'flex';
      list.innerHTML = '';
      return;
    }
    empty.style.display = 'none';
    list.innerHTML = sess.messages.map((m, i) => buildMessageHtml(m, i, false)).join('');
    scrollChatBottom();
  }

  function updateStreamingBubble(idx, msg) {
    const row = document.getElementById(`msg-row-${idx}`);
    if (!row) return;
    const bubble = row.querySelector('.msg-bubble');
    if (!bubble) return;
    const p = state.providers[msg.providerId] || getActiveProvider();
    const thinkBlock = msg.thinking
      ? `<details class="think-box" ${!msg.content ? 'open' : ''}><summary>⚡ Alur Berpikir (${escapeHtml(p.name)})</summary><div class="think-content">${escapeHtml(msg.thinking)}</div></details>`
      : '';
    bubble.innerHTML = thinkBlock + `<div class="streaming-cursor">${renderMarkdown(msg.content || '')}</div>`;
  }

  function scrollChatBottom() {
    const area = document.getElementById('chat-scroll');
    requestAnimationFrame(() => { area.scrollTop = area.scrollHeight; });
  }

  function setSendBtnState(generating) {
    isGenerating = generating;
    const btn = document.getElementById('btn-send');
    btn.classList.toggle('is-stop', generating);
    const icon = document.getElementById('send-icon');
    if (generating) {
      icon.innerHTML = `<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>`;
    } else {
      icon.innerHTML = `<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>`;
    }
    if (ember) ember.setState(generating ? 'thinking' : 'idle');
  }

  // ---------------- Send Message ----------------
  async function handleSend(overridePrompt) {
    if (isGenerating && !overridePrompt) {
      if (activeAbortCtrl) activeAbortCtrl.abort();
      setSendBtnState(false);
      toast('Generasi dihentikan.');
      return;
    }
    const input = document.getElementById('chat-input');
    const text = (typeof overridePrompt === 'string' ? overridePrompt : input.value).trim();
    if (!text && pendingAttachments.length === 0) return;

    const sess = ensureActiveSession();
    const provider = getActiveProvider();
    sess.providerId = provider.id;

    const userMsg = {
      role: 'user',
      content: text,
      attachments: [...pendingAttachments],
      createdAt: Date.now()
    };
    if (sess.messages.length === 0) {
      sess.title = (text || pendingAttachments[0]?.name || 'Obrolan Baru').slice(0, 38);
    }
    sess.messages.push(userMsg);
    sess.updatedAt = Date.now();

    pendingAttachments = [];
    renderAttachmentStrip();
    if (!overridePrompt) {
      input.value = '';
      autoResize(input);
    }

    const aiIdx = sess.messages.length;
    const aiMsg = {
      role: 'assistant',
      providerId: provider.id,
      model: provider.model,
      content: '',
      thinking: '',
      isDemo: !isProviderLive(provider),
      createdAt: Date.now()
    };
    sess.messages.push(aiMsg);
    saveState();

    document.getElementById('chat-empty').style.display = 'none';
    const list = document.getElementById('msg-list');
    list.insertAdjacentHTML('beforeend', buildMessageHtml(userMsg, aiIdx - 1, false));
    list.insertAdjacentHTML('beforeend', buildMessageHtml(aiMsg, aiIdx, true));
    scrollChatBottom();

    if (ember) ember.burst(0.85, 0.9, 20);
    setSendBtnState(true);
    activeAbortCtrl = new AbortController();

    try {
      const historyForApi = sess.messages.slice(0, aiIdx);
      const result = await sendChat({
        provider,
        messages: historyForApi,
        systemPrompt: state.settings.systemPrompt,
        temperature: Number(state.settings.temperature),
        maxTokens: Number(state.settings.maxTokens),
        useStream: state.settings.useStream,
        demoFallback: state.settings.demoFallback,
        signal: activeAbortCtrl.signal,
        onChunk: (partialText, partialThink) => {
          aiMsg.content = partialText;
          aiMsg.thinking = partialThink;
          updateStreamingBubble(aiIdx, aiMsg);
          scrollChatBottom();
        }
      });
      aiMsg.content = result.text;
      aiMsg.thinking = result.thinking;
      aiMsg.latencyMs = result.latencyMs;
      aiMsg.isDemo = result.isDemo;
      aiMsg.model = result.model;
    } catch (err) {
      if (err.name === 'AbortError') {
        if (!aiMsg.content) aiMsg.content = '*(Dihentikan oleh pengguna)*';
      } else {
        aiMsg.isError = true;
        aiMsg.content = `**Gagal memproses permintaan:**\n\n${err.message || String(err)}`;
        toast('Terjadi kendala API — cek pesan error.');
      }
    } finally {
      setSendBtnState(false);
      activeAbortCtrl = null;
      sess.updatedAt = Date.now();
      saveState();
      const row = document.getElementById(`msg-row-${aiIdx}`);
      if (row) { row.outerHTML = buildMessageHtml(aiMsg, aiIdx, false); const nr = document.getElementById(`msg-row-${aiIdx}`); if (nr) nr.style.animation = 'none'; }
      scrollChatBottom();
    }
  }

  async function regenerateAt(idx) {
    const sess = getActiveSession();
    if (!sess || isGenerating) return;
    // Remove target assistant msg and re-run using history up to preceding user message
    const userIdx = idx - 1;
    if (userIdx < 0 || sess.messages[userIdx]?.role !== 'user') return;
    const provider = getActiveProvider();
    const target = {
      role: 'assistant',
      providerId: provider.id,
      model: provider.model,
      content: '',
      thinking: '',
      isDemo: !isProviderLive(provider),
      createdAt: Date.now()
    };
    sess.messages[idx] = target;
    renderChat();
    setSendBtnState(true);
    activeAbortCtrl = new AbortController();
    try {
      const res = await sendChat({
        provider,
        messages: sess.messages.slice(0, idx),
        systemPrompt: state.settings.systemPrompt,
        temperature: Number(state.settings.temperature),
        maxTokens: Number(state.settings.maxTokens),
        useStream: state.settings.useStream,
        demoFallback: state.settings.demoFallback,
        signal: activeAbortCtrl.signal,
        onChunk: (t, th) => {
          target.content = t;
          target.thinking = th;
          updateStreamingBubble(idx, target);
          scrollChatBottom();
        }
      });
      target.content = res.text;
      target.thinking = res.thinking;
      target.latencyMs = res.latencyMs;
      target.isDemo = res.isDemo;
      target.model = res.model;
    } catch (err) {
      target.isError = true;
      target.content = err.name === 'AbortError' ? '*(Dihentikan)*' : `**Error:** ${err.message}`;
    } finally {
      setSendBtnState(false);
      activeAbortCtrl = null;
      saveState();
      renderChat();
    }
  }

  // ---------------- Attachments ----------------
  function renderAttachmentStrip() {
    const strip = document.getElementById('att-strip');
    if (pendingAttachments.length === 0) {
      strip.style.display = 'none';
      strip.innerHTML = '';
      return;
    }
    strip.style.display = 'flex';
    strip.innerHTML = pendingAttachments.map((a, i) => `
      <div class="att-preview-chip">
        ${a.kind === 'image' ? `<img src="${a.dataUrl}" alt="" />` : '<span>📄</span>'}
        <span>${escapeHtml(a.name)}</span>
        <button class="att-remove" data-rm-att="${i}">✕</button>
      </div>`).join('');
  }

  function handleFilesSelected(files) {
    for (const file of files) {
      if (file.size > 3.5 * 1024 * 1024) {
        toast(`File ${file.name} terlalu besar (maks 3.5 MB).`);
        continue;
      }
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          pendingAttachments.push({ kind: 'image', name: file.name, dataUrl: reader.result });
          renderAttachmentStrip();
        };
        reader.readAsDataURL(file);
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          const ext = (file.name.split('.').pop() || '').toLowerCase();
          pendingAttachments.push({ kind: 'text', name: file.name, ext, content: String(reader.result).slice(0, 24000) });
          renderAttachmentStrip();
        };
        reader.readAsText(file);
      }
    }
  }

  // ---------------- Arena Multi-AI ----------------
  function renderArenaChips() {
    const wrap = document.getElementById('arena-provider-chips');
    wrap.innerHTML = DEFAULT_PROVIDERS.map(def => {
      const p = state.providers[def.id];
      const sel = state.arenaSelected.includes(p.id);
      return `
        <button class="arena-chip ${sel ? 'selected' : ''}" data-arena-toggle="${p.id}" style="--chip-color:${p.color}; --chip-glow:${p.glow}">
          <span class="arena-chip-dot"></span>${escapeHtml(p.name)}
        </button>`;
    }).join('');
    document.getElementById('arena-results').classList.toggle('two-col', state.arenaTwoCol);
    document.getElementById('btn-arena-layout').textContent = state.arenaTwoCol ? 'Grid 2 Kolom' : '1 Kolom';
  }

  async function runArena() {
    const input = document.getElementById('arena-input');
    const prompt = input.value.trim();
    if (!prompt) {
      toast('Tulis prompt terlebih dulu untuk dijalankan di Arena.');
      return;
    }
    if (state.arenaSelected.length < 1) {
      toast('Pilih minimal 1 AI di Arena.');
      return;
    }
    // Abort previous arena run
    arenaAbortCtrls.forEach(c => c.abort());
    arenaAbortCtrls = [];

    const grid = document.getElementById('arena-results');
    const ids = [...state.arenaSelected];
    const cache = {};
    grid.innerHTML = ids.map(id => {
      const p = state.providers[id];
      return `
        <div class="arena-card" id="arena-card-${id}">
          <div class="arena-card-head">
            <div class="arena-card-title">
              <span class="arena-badge-sq" style="background:${p.color}">${escapeHtml(p.short)}</span>
              <div>
                <div>${escapeHtml(p.name)}</div>
                <div style="font-size:10px; color:var(--text-muted); font-weight:500;">${escapeHtml(p.model)}</div>
              </div>
            </div>
            <span class="pill-tag pill-latency" id="arena-stat-${id}">…</span>
          </div>
          <div class="arena-card-body" id="arena-body-${id}">
            <div class="thinking-orb-row"><span class="reactor-orb"></span><span>Menghubungi ${escapeHtml(p.name)}…</span></div>
          </div>
          <div class="arena-card-foot">
            <span style="font-size:10.5px; color:var(--text-muted);" id="arena-meta-${id}">Menunggu…</span>
            <div style="display:flex; gap:5px;">
              <button class="msg-act-btn" data-arena-copy="${id}">Salin</button>
              <button class="msg-act-btn" data-arena-adopt="${id}">Lanjut di Chat</button>
            </div>
          </div>
        </div>`;
    }).join('');

    if (ember) {
      ember.burst(0.5, 0.85, 28);
      ember.setState('thinking');
    }

    const tasks = ids.map(async (id) => {
      const p = state.providers[id];
      const ctrl = new AbortController();
      arenaAbortCtrls.push(ctrl);
      const bodyEl = document.getElementById(`arena-body-${id}`);
      const statEl = document.getElementById(`arena-stat-${id}`);
      const metaEl = document.getElementById(`arena-meta-${id}`);
      try {
        const res = await sendChat({
          provider: p,
          messages: [{ role: 'user', content: prompt }],
          systemPrompt: state.settings.systemPrompt,
          temperature: Number(state.settings.temperature),
          maxTokens: Number(state.settings.maxTokens),
          useStream: state.settings.useStream,
          demoFallback: state.settings.demoFallback,
          signal: ctrl.signal,
          onChunk: (txt, th) => {
            if (!bodyEl) return;
            const tb = th ? `<details class="think-box"><summary>⚡ Alur Berpikir</summary><div class="think-content">${escapeHtml(th)}</div></details>` : '';
            bodyEl.innerHTML = tb + `<div class="streaming-cursor">${renderMarkdown(txt)}</div>`;
          }
        });
        cache[id] = { prompt, text: res.text, thinking: res.thinking, latencyMs: res.latencyMs, isDemo: res.isDemo, model: res.model };
        const tb = res.thinking ? `<details class="think-box"><summary>⚡ Alur Berpikir</summary><div class="think-content">${escapeHtml(res.thinking)}</div></details>` : '';
        if (bodyEl) bodyEl.innerHTML = tb + renderMarkdown(res.text);
        if (statEl) statEl.textContent = `${res.latencyMs} ms`;
        const words = (res.text || '').trim().split(/\s+/).filter(Boolean).length;
        if (metaEl) metaEl.textContent = `${res.isDemo ? 'DEMO • ' : 'LIVE • '}${words} kata`;
      } catch (err) {
        if (bodyEl) bodyEl.innerHTML = `<div style="color:#fda4af; font-size:12.5px;">${escapeHtml(err.message || String(err))}</div>`;
        if (statEl) statEl.textContent = 'ERR';
        if (metaEl) metaEl.textContent = 'Gagal';
      }
    });

    window.__arenaCache = cache;
    await Promise.allSettled(tasks);
    if (ember) ember.setState('idle');
    toast('Arena selesai!');
  }

  // ---------------- Vault (API Keys & Custom Models) ----------------
  function renderVault() {
    const liveCount = DEFAULT_PROVIDERS.filter(d => isProviderLive(state.providers[d.id])).length;
    document.getElementById('vault-summary').textContent = `${liveCount} dari ${DEFAULT_PROVIDERS.length} provider terhubung LIVE (sisanya jalan di Mode Demo).`;

    const list = document.getElementById('vault-providers-list');
    list.innerHTML = DEFAULT_PROVIDERS.map(def => {
      const p = state.providers[def.id];
      const live = isProviderLive(p);
      return `
        <div class="provider-card ${live ? 'has-key' : ''}" id="vcard-${p.id}">
          <button class="provider-card-head" data-vcard-toggle="${p.id}">
            <div class="provider-head-left">
              <div class="provider-icon-sq" style="background:${p.color}; box-shadow:0 0 12px ${p.glow};">${escapeHtml(p.short)}</div>
              <div>
                <div class="provider-name-row">
                  <span>${escapeHtml(p.name)}</span>
                  <span class="dot-status ${live ? 'live' : 'demo'}"></span>
                </div>
                <div class="provider-tagline">${escapeHtml(p.model)} • ${escapeHtml(p.tagline)}</div>
              </div>
            </div>
            <span class="pill-tag ${live ? '' : 'pill-demo'}" style="${live ? 'background:rgba(16,185,129,0.16); color:#6ee7b7;' : ''}">${live ? 'LIVE' : 'ATUR'}</span>
          </button>
          <div class="provider-card-body">
            <label class="field-label">API Key (${escapeHtml(p.docsHint)})</label>
            <div class="field-row">
              <input type="password" class="input-ctrl" id="vkey-${p.id}" value="${escapeHtml(p.apiKey || '')}" placeholder="${escapeHtml(p.keyHint)}" autocomplete="off" />
              <button class="btn btn-sm" data-eye="${p.id}" title="Lihat/Sembunyikan">👁</button>
            </div>

            <label class="field-label">Model ID (bisa ketik manual model terbaru)</label>
            <input type="text" class="input-ctrl" id="vmodel-${p.id}" value="${escapeHtml(p.model)}" />
            <div class="model-chips">
              ${p.models.map(m => `<button class="model-chip ${p.model === m ? 'active' : ''}" data-set-model="${p.id}|${escapeHtml(m)}">${escapeHtml(m)}</button>`).join('')}
            </div>

            <label class="field-label">Endpoint / Base URL</label>
            <input type="text" class="input-ctrl" id="vurl-${p.id}" value="${escapeHtml(p.baseUrl)}" />

            <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" data-vsave="${p.id}">Simpan</button>
              <button class="btn btn-sm" data-vtest="${p.id}">Tes Koneksi (Ping)</button>
              <button class="btn btn-sm" data-vuse="${p.id}">Jadikan Aktif</button>
            </div>
            <div class="ping-result" id="vping-${p.id}"></div>
          </div>
        </div>`;
    }).join('');

    // Persona presets
    const pChips = document.getElementById('preset-chips');
    pChips.innerHTML = SYSTEM_PRESETS.map(pr =>
      `<button class="model-chip" data-preset="${pr.id}">${escapeHtml(pr.name)}</button>`
    ).join('');
  }

  function saveVaultCard(id) {
    const p = state.providers[id];
    p.apiKey = document.getElementById(`vkey-${id}`).value.trim();
    p.model = document.getElementById(`vmodel-${id}`).value.trim() || p.models[0];
    p.baseUrl = document.getElementById(`vurl-${id}`).value.trim() || DEFAULT_PROVIDERS.find(d => d.id === id).baseUrl;
    saveState();
    renderHeader();
    renderHeroChips();
    toast(`${p.name} tersimpan!`);
  }

  function renderDiagnostics() {
    const native = isCapacitorNative();
    const liveCount = DEFAULT_PROVIDERS.filter(d => isProviderLive(state.providers[d.id])).length;
    document.getElementById('diag-card').innerHTML = `
      <strong style="color:var(--text); display:block; margin-bottom:4px;">Info Sistem M AI</strong>
      <div>Runtime: <strong>${native ? 'Android Native APK (CapacitorHttp aktif — bebas CORS)' : 'Browser Web (beberapa API mungkin butuh APK untuk bebas CORS)'}</strong></div>
      <div>Provider terhubung LIVE: <strong>${liveCount} / ${DEFAULT_PROVIDERS.length}</strong></div>
      <div>Total sesi tersimpan: <strong>${state.sessions.length}</strong></div>
      <div>Keamanan Key: <strong>100% lokal di perangkat (tidak dikirim ke server mana pun selain endpoint provider yang dipilih)</strong></div>
    `;
  }

  // ---------------- Downloads / Exports ----------------
  function downloadText(filename, content, mime = 'text/plain') {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function autoResize(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(120, el.scrollHeight) + 'px';
  }

  function openPreviewModal(code) {
    lastPreviewCode = code;
    const frame = document.getElementById('preview-frame');
    frame.srcdoc = code;
    document.getElementById('preview-modal').classList.add('open');
  }

  // ---------------- Event Wiring ----------------
  function bindEvents() {
    // Nav
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Header & overlays
    document.getElementById('btn-open-drawer').addEventListener('click', openDrawer);
    document.getElementById('btn-open-picker').addEventListener('click', openProviderSheet);
    document.getElementById('backdrop').addEventListener('click', closeOverlays);
    document.getElementById('btn-sheet-vault').addEventListener('click', () => { closeOverlays(); switchView('vault'); });

    const newChat = () => {
      state.activeSessionId = null;
      pendingAttachments = [];
      renderAttachmentStrip();
      switchView('chat');
      renderChat();
      closeOverlays();
      toast('Obrolan baru siap.');
    };
    document.getElementById('btn-new-chat').addEventListener('click', newChat);
    document.getElementById('btn-drawer-new').addEventListener('click', newChat);

    // Provider picker sheet click
    document.getElementById('provider-sheet-list').addEventListener('click', e => {
      const btn = e.target.closest('[data-pick]');
      if (!btn) return;
      state.activeProviderId = btn.dataset.pick;
      saveState();
      renderHeader();
      closeOverlays();
      toast(`Beralih ke ${getActiveProvider().name}`);
    });

    // Quick prompt cards
    document.querySelectorAll('.quick-card').forEach(card => {
      card.addEventListener('click', () => handleSend(card.dataset.prompt));
    });

    // Chat composer
    const chatInput = document.getElementById('chat-input');
    chatInput.addEventListener('input', () => autoResize(chatInput));
    chatInput.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });
    document.getElementById('btn-send').addEventListener('click', () => handleSend());

    // Attachments
    document.getElementById('btn-attach').addEventListener('click', () => document.getElementById('file-input').click());
    document.getElementById('file-input').addEventListener('change', e => {
      handleFilesSelected(e.target.files);
      e.target.value = '';
    });
    document.getElementById('att-strip').addEventListener('click', e => {
      const btn = e.target.closest('[data-rm-att]');
      if (!btn) return;
      pendingAttachments.splice(Number(btn.dataset.rmAtt), 1);
      renderAttachmentStrip();
    });

    // Delegated clicks for Copy Code, Preview HTML, Message Actions
    document.addEventListener('click', e => {
      const copyCodeBtn = e.target.closest('[data-action="copy-code"]');
      if (copyCodeBtn) {
        const code = decodeURIComponent(copyCodeBtn.dataset.code || '');
        navigator.clipboard?.writeText(code).then(() => toast('Kode disalin!')).catch(() => toast('Gagal menyalin.'));
        return;
      }
      const prevBtn = e.target.closest('[data-action="preview-html"]');
      if (prevBtn) {
        const code = decodeURIComponent(prevBtn.dataset.code || '');
        openPreviewModal(code);
        return;
      }
      const msgAct = e.target.closest('[data-msg-act]');
      if (msgAct) {
        const sess = getActiveSession();
        const idx = Number(msgAct.dataset.idx);
        if (!sess || !sess.messages[idx]) return;
        const act = msgAct.dataset.msgAct;
        if (act === 'copy') {
          navigator.clipboard?.writeText(sess.messages[idx].content || '').then(() => toast('Jawaban disalin!'));
        } else if (act === 'regen') {
          regenerateAt(idx);
        } else if (act === 'del') {
          sess.messages.splice(idx, 1);
          saveState();
          renderChat();
        }
        return;
      }
    });

    // History drawer interactions
    document.getElementById('history-search').addEventListener('input', renderHistory);
    document.getElementById('history-list').addEventListener('click', e => {
      const del = e.target.closest('[data-del-sid]');
      if (del) {
        e.stopPropagation();
        const sid = del.dataset.delSid;
        state.sessions = state.sessions.filter(s => s.id !== sid);
        if (state.activeSessionId === sid) state.activeSessionId = state.sessions[0]?.id || null;
        saveState();
        renderHistory();
        renderChat();
        return;
      }
      const item = e.target.closest('[data-sid]');
      if (item) {
        state.activeSessionId = item.dataset.sid;
        saveState();
        closeOverlays();
        switchView('chat');
        renderChat();
      }
    });

    // Arena
    document.getElementById('arena-provider-chips').addEventListener('click', e => {
      const btn = e.target.closest('[data-arena-toggle]');
      if (!btn) return;
      const id = btn.dataset.arenaToggle;
      if (state.arenaSelected.includes(id)) {
        state.arenaSelected = state.arenaSelected.filter(x => x !== id);
      } else {
        if (state.arenaSelected.length >= 6) {
          toast('Maksimal 6 AI sekaligus agar tetap ringan di HP.');
          return;
        }
        state.arenaSelected.push(id);
      }
      saveState();
      renderArenaChips();
      renderHeader();
    });
    document.getElementById('btn-arena-layout').addEventListener('click', () => {
      state.arenaTwoCol = !state.arenaTwoCol;
      saveState();
      renderArenaChips();
    });
    const arenaInput = document.getElementById('arena-input');
    arenaInput.addEventListener('input', () => autoResize(arenaInput));
    document.getElementById('btn-arena-send').addEventListener('click', runArena);
    document.getElementById('arena-results').addEventListener('click', e => {
      const cp = e.target.closest('[data-arena-copy]');
      if (cp) {
        const d = window.__arenaCache?.[cp.dataset.arenaCopy];
        if (d) navigator.clipboard?.writeText(d.text).then(() => toast('Hasil disalin!'));
        return;
      }
      const adopt = e.target.closest('[data-arena-adopt]');
      if (adopt) {
        const id = adopt.dataset.arenaAdopt;
        const d = window.__arenaCache?.[id];
        if (!d) return;
        state.activeProviderId = id;
        const sess = {
          id: uid('chat'),
          title: d.prompt.slice(0, 38),
          providerId: id,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          messages: [
            { role: 'user', content: d.prompt, createdAt: Date.now() },
            { role: 'assistant', providerId: id, model: d.model, content: d.text, thinking: d.thinking, latencyMs: d.latencyMs, isDemo: d.isDemo, createdAt: Date.now() }
          ]
        };
        state.sessions.unshift(sess);
        state.activeSessionId = sess.id;
        saveState();
        switchView('chat');
        renderChat();
        toast(`Dilanjutkan bersama ${state.providers[id].name}`);
      }
    });

    // Vault interactions
    document.getElementById('vault-providers-list').addEventListener('click', async e => {
      const toggle = e.target.closest('[data-vcard-toggle]');
      if (toggle) {
        document.getElementById(`vcard-${toggle.dataset.vcardToggle}`).classList.toggle('open');
        return;
      }
      const eye = e.target.closest('[data-eye]');
      if (eye) {
        const inp = document.getElementById(`vkey-${eye.dataset.eye}`);
        inp.type = inp.type === 'password' ? 'text' : 'password';
        return;
      }
      const mBtn = e.target.closest('[data-set-model]');
      if (mBtn) {
        const [id, model] = mBtn.dataset.setModel.split('|');
        document.getElementById(`vmodel-${id}`).value = model;
        mBtn.parentElement.querySelectorAll('.model-chip').forEach(c => c.classList.remove('active'));
        mBtn.classList.add('active');
        return;
      }
      const saveBtn = e.target.closest('[data-vsave]');
      if (saveBtn) {
        saveVaultCard(saveBtn.dataset.vsave);
        renderVault();
        document.getElementById(`vcard-${saveBtn.dataset.vsave}`).classList.add('open');
        return;
      }
      const useBtn = e.target.closest('[data-vuse]');
      if (useBtn) {
        saveVaultCard(useBtn.dataset.vuse);
        state.activeProviderId = useBtn.dataset.vuse;
        saveState();
        switchView('chat');
        toast(`Sekarang memakai ${getActiveProvider().name}`);
        return;
      }
      const testBtn = e.target.closest('[data-vtest]');
      if (testBtn) {
        const id = testBtn.dataset.vtest;
        saveVaultCard(id);
        const pingEl = document.getElementById(`vping-${id}`);
        pingEl.className = 'ping-result show';
        pingEl.textContent = 'Menguji koneksi…';
        try {
          const res = await testConnection(state.providers[id]);
          pingEl.className = 'ping-result show ok';
          pingEl.textContent = `✅ Terhubung (${res.latencyMs} ms) — "${res.sample}"`;
        } catch (err) {
          pingEl.className = 'ping-result show err';
          pingEl.textContent = `❌ ${err.message}`;
        }
      }
    });

    document.getElementById('preset-chips').addEventListener('click', e => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      const preset = SYSTEM_PRESETS.find(x => x.id === btn.dataset.preset);
      if (preset) document.getElementById('system-prompt-input').value = preset.prompt;
    });
    document.getElementById('btn-save-prompt').addEventListener('click', () => {
      state.settings.systemPrompt = document.getElementById('system-prompt-input').value.trim();
      saveState();
      toast('Persona System Prompt diperbarui!');
    });
    document.getElementById('btn-clear-keys').addEventListener('click', () => {
      if (!confirm('Hapus semua API key yang tersimpan di HP ini?')) return;
      for (const id of Object.keys(state.providers)) state.providers[id].apiKey = '';
      saveState();
      renderVault();
      renderHeader();
      toast('Semua API key telah dihapus.');
    });

    // Settings
    document.getElementById('theme-grid').addEventListener('click', e => {
      const btn = e.target.closest('[data-theme]');
      if (!btn) return;
      state.settings.theme = btn.dataset.theme;
      saveState();
      applySettings();
    });
    document.getElementById('opt-particles').addEventListener('change', e => {
      state.settings.particles = e.target.value;
      saveState();
      applySettings();
    });
    document.getElementById('opt-stream').addEventListener('change', e => {
      state.settings.useStream = e.target.checked;
      saveState();
    });
    document.getElementById('opt-demo').addEventListener('change', e => {
      state.settings.demoFallback = e.target.checked;
      saveState();
    });
    document.getElementById('opt-temp').addEventListener('input', e => {
      state.settings.temperature = Number(e.target.value);
      document.getElementById('val-temp').textContent = e.target.value;
      saveState();
    });
    document.getElementById('opt-tokens').addEventListener('input', e => {
      state.settings.maxTokens = Number(e.target.value);
      document.getElementById('val-tokens').textContent = e.target.value;
      saveState();
    });
    document.getElementById('opt-font').addEventListener('input', e => {
      state.settings.fontSize = Number(e.target.value);
      document.getElementById('val-font').textContent = e.target.value;
      document.documentElement.style.setProperty('--font-size', `${e.target.value}px`);
      saveState();
    });

    // Exports & Reset
    document.getElementById('btn-export-md').addEventListener('click', () => {
      const sess = getActiveSession();
      if (!sess || sess.messages.length === 0) return toast('Belum ada chat aktif untuk diekspor.');
      const md = `# ${sess.title}\n\n` + sess.messages.map(m => {
        const who = m.role === 'user' ? 'Kamu' : (state.providers[m.providerId]?.name || 'M AI');
        return `### ${who}\n\n${m.content}\n`;
      }).join('\n---\n\n');
      downloadText(`M-AI-${Date.now()}.md`, md, 'text/markdown');
      toast('Chat diekspor ke Markdown.');
    });
    document.getElementById('btn-export-json').addEventListener('click', () => {
      const includeKeys = confirm('Sertakan API key di file backup JSON?\nPilih "OK" untuk ikut menyimpan key, atau "Batal" untuk backup riwayat & setelan saja (lebih aman).');
      const copy = JSON.parse(JSON.stringify(state));
      if (!includeKeys) {
        Object.keys(copy.providers).forEach(k => { copy.providers[k].apiKey = ''; });
      }
      downloadText(`M-AI-backup-${Date.now()}.json`, JSON.stringify(copy, null, 2), 'application/json');
      toast('Backup JSON tersimpan.');
    });
    document.getElementById('btn-import-json').addEventListener('click', () => document.getElementById('import-input').click());
    document.getElementById('import-input').addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(r.result);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
          state = loadState();
          applySettings();
          renderHeader();
          renderChat();
          toast('Backup berhasil diimpor!');
        } catch (_) {
          toast('File JSON tidak valid.');
        }
      };
      r.readAsText(file);
      e.target.value = '';
    });
    document.getElementById('btn-clear-history').addEventListener('click', () => {
      if (!confirm('Hapus semua riwayat obrolan?')) return;
      state.sessions = [];
      state.activeSessionId = null;
      saveState();
      renderChat();
      renderDiagnostics();
      toast('Riwayat obrolan dibersihkan.');
    });
    document.getElementById('btn-factory-reset').addEventListener('click', () => {
      if (!confirm('Reset total semua data termasuk API key dan riwayat?')) return;
      localStorage.removeItem(STORAGE_KEY);
      state = createDefaultState();
      applySettings();
      renderHeader();
      renderChat();
      toast('Aplikasi direset ke setelan awal.');
    });

    // Preview Modal
    document.getElementById('btn-preview-close').addEventListener('click', () => {
      document.getElementById('preview-modal').classList.remove('open');
      document.getElementById('preview-frame').srcdoc = '';
    });
    document.getElementById('btn-preview-copy').addEventListener('click', () => {
      navigator.clipboard?.writeText(lastPreviewCode).then(() => toast('Kode HTML disalin!'));
    });
  }

  // ---------------- Boot ----------------
  document.addEventListener('DOMContentLoaded', () => {
    ember = new window.MAIEmberField(document.getElementById('ember-canvas'));
    applySettings();
    renderHeader();
    renderChat();
    renderArenaChips();
    bindEvents();
    runBoot();
  });
})();
