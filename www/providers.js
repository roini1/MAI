/**
 * M AI Hub — Multi-AI Unified Adapter Engine
 * Supports DeepSeek, Qwen, Google Gemini, OpenAI GPT, Anthropic Claude,
 * OpenRouter, Groq, Mistral AI, and Custom OpenAI-compatible (Ollama/Termux/Proxy).
 */
(function (global) {
  'use strict';

  const DEFAULT_PROVIDERS = [
    {
      id: 'deepseek',
      name: 'DeepSeek',
      short: 'DS',
      tagline: 'Reasoning & Coding tajam',
      protocol: 'openai',
      baseUrl: 'https://api.deepseek.com/chat/completions',
      model: 'deepseek-chat',
      models: ['deepseek-chat', 'deepseek-reasoner'],
      color: '#4f8cff',
      glow: 'rgba(79, 140, 255, 0.35)',
      keyHint: 'sk-...',
      docsHint: 'platform.deepseek.com',
      supportsVision: false,
      supportsStreaming: true,
      enabled: true
    },
    {
      id: 'qwen',
      name: 'Qwen',
      short: 'QW',
      tagline: 'Alibaba Cloud / Coder & Multilingual',
      protocol: 'openai',
      baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions',
      model: 'qwen-plus',
      models: ['qwen-plus', 'qwen-max', 'qwen-turbo', 'qwen2.5-coder-32b-instruct', 'qwen3-coder-plus'],
      color: '#a78bfa',
      glow: 'rgba(167, 139, 250, 0.35)',
      keyHint: 'sk-...',
      docsHint: 'modelstudio.console.alibabacloud.com',
      supportsVision: false,
      supportsStreaming: true,
      enabled: true
    },
    {
      id: 'gemini',
      name: 'Gemini',
      short: 'GM',
      tagline: 'Google Multimodal & Cepat',
      protocol: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      model: 'gemini-2.5-flash',
      models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
      color: '#38bdf8',
      glow: 'rgba(56, 189, 248, 0.35)',
      keyHint: 'AIza...',
      docsHint: 'aistudio.google.com/apikey',
      supportsVision: true,
      supportsStreaming: true,
      enabled: true
    },
    {
      id: 'openai',
      name: 'GPT (OpenAI)',
      short: 'GP',
      tagline: 'Serba bisa & stabil',
      protocol: 'openai',
      baseUrl: 'https://api.openai.com/v1/chat/completions',
      model: 'gpt-4.1-mini',
      models: ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o', 'gpt-4o-mini', 'o4-mini'],
      color: '#10b981',
      glow: 'rgba(16, 185, 129, 0.35)',
      keyHint: 'sk-proj-...',
      docsHint: 'platform.openai.com',
      supportsVision: true,
      supportsStreaming: true,
      enabled: true
    },
    {
      id: 'claude',
      name: 'Claude',
      short: 'CL',
      tagline: 'Anthropic • Arsitektur & Penulisan',
      protocol: 'anthropic',
      baseUrl: 'https://api.anthropic.com/v1/messages',
      model: 'claude-sonnet-4-20250514',
      models: ['claude-sonnet-4-20250514', 'claude-3-7-sonnet-latest', 'claude-3-5-haiku-latest'],
      color: '#ff7b3b',
      glow: 'rgba(255, 123, 59, 0.38)',
      keyHint: 'sk-ant-...',
      docsHint: 'console.anthropic.com',
      supportsVision: true,
      supportsStreaming: true,
      enabled: true
    },
    {
      id: 'openrouter',
      name: 'OpenRouter',
      short: 'OR',
      tagline: '1 API Key untuk ratusan model AI',
      protocol: 'openai',
      baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
      model: 'deepseek/deepseek-r1:free',
      models: [
        'deepseek/deepseek-r1:free',
        'deepseek/deepseek-chat-v3-0324:free',
        'qwen/qwen3-coder:free',
        'google/gemini-2.0-flash-exp:free',
        'anthropic/claude-sonnet-4',
        'openai/gpt-4.1-mini'
      ],
      color: '#f59e0b',
      glow: 'rgba(245, 158, 11, 0.35)',
      keyHint: 'sk-or-v1-...',
      docsHint: 'openrouter.ai/keys',
      supportsVision: true,
      supportsStreaming: true,
      enabled: true
    },
    {
      id: 'groq',
      name: 'Groq',
      short: 'GQ',
      tagline: 'Inferensi super ngebut',
      protocol: 'openai',
      baseUrl: 'https://api.groq.com/openai/v1/chat/completions',
      model: 'llama-3.3-70b-versatile',
      models: ['llama-3.3-70b-versatile', 'deepseek-r1-distill-llama-70b', 'qwen-qwq-32b'],
      color: '#f43f5e',
      glow: 'rgba(244, 63, 94, 0.35)',
      keyHint: 'gsk_...',
      docsHint: 'console.groq.com/keys',
      supportsVision: false,
      supportsStreaming: true,
      enabled: true
    },
    {
      id: 'mistral',
      name: 'Mistral',
      short: 'MS',
      tagline: 'Cepat & Codestral spesialis kode',
      protocol: 'openai',
      baseUrl: 'https://api.mistral.ai/v1/chat/completions',
      model: 'codestral-latest',
      models: ['codestral-latest', 'mistral-large-latest', 'mistral-small-latest'],
      color: '#fb923c',
      glow: 'rgba(251, 146, 60, 0.35)',
      keyHint: 'API key Mistral',
      docsHint: 'console.mistral.ai',
      supportsVision: false,
      supportsStreaming: true,
      enabled: false
    },
    {
      id: 'custom',
      name: 'Custom / Termux',
      short: 'LX',
      tagline: 'Ollama • LM Studio • Server Python lokal',
      protocol: 'openai',
      baseUrl: 'http://127.0.0.1:11434/v1/chat/completions',
      model: 'qwen2.5-coder:7b',
      models: ['qwen2.5-coder:7b', 'deepseek-r1:7b', 'llama3.2:3b'],
      color: '#22d3ee',
      glow: 'rgba(34, 211, 238, 0.35)',
      keyHint: 'Opsional (kosongkan jika lokal)',
      docsHint: 'Format OpenAI-compatible /v1/chat/completions',
      supportsVision: false,
      supportsStreaming: false,
      allowNoKey: true,
      enabled: false
    }
  ];

  const SYSTEM_PRESETS = [
    {
      id: 'coder',
      name: 'M AI Coder Core',
      prompt: 'Kamu adalah M AI, asisten coding & arsitek software yang tajam, ringkas, dan akurat. Kamu ahli dalam Python, C++, Ruby, Kivy, HTML/CSS/JS, Kotlin, Android, dan debugging. Berikan kode bersih yang siap pakai, jelaskan akar bug dengan jelas, dan gunakan bahasa Indonesia.'
    },
    {
      id: 'bughunter',
      name: 'Bug Hunter Mode',
      prompt: 'Kamu adalah M AI Bug Hunter. Saat user mengirim kode atau log error: (1) identifikasi penyebab utama secara spesifik, (2) tunjukkan baris yang bermasalah, (3) berikan kode perbaikan penuh yang siap disalin, dan (4) beri 1 tips pencegahan. Gunakan bahasa Indonesia.'
    },
    {
      id: 'architect',
      name: 'UI/UX & App Architect',
      prompt: 'Kamu adalah M AI Architect yang merancang aplikasi mobile/web modern dengan animasi halus, performa tinggi, dan struktur file rapi. Jawab terstruktur dan langsung aplikatif dalam bahasa Indonesia.'
    },
    {
      id: 'general',
      name: 'Asisten Umum Ringkas',
      prompt: 'Kamu adalah M AI, asisten pintar yang menggabungkan banyak model AI. Jawab jelas, padat, akurat, dan natural dalam bahasa Indonesia.'
    }
  ];

  function isCapacitorNative() {
    try {
      return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
    } catch (_) {
      return false;
    }
  }

  function formatApiError(provider, status, rawText) {
    let detail = '';
    try {
      const parsed = JSON.parse(rawText);
      detail = parsed?.error?.message || parsed?.message || parsed?.error || '';
      if (typeof detail === 'object') detail = JSON.stringify(detail);
    } catch (_) {
      detail = (rawText || '').slice(0, 180);
    }

    if (status === 401 || status === 403) {
      return `[${provider.name} HTTP ${status}] API Key tidak valid atau belum memiliki akses. Cek kembali di menu Vault → API Keys. ${detail ? '(' + detail + ')' : ''}`;
    }
    if (status === 402) {
      return `[${provider.name} HTTP 402] Saldo/kredit akun tidak mencukupi. ${detail}`;
    }
    if (status === 404) {
      return `[${provider.name} HTTP 404] Model "${provider.model}" atau endpoint tidak ditemukan. Ubah Model ID di menu Vault. ${detail}`;
    }
    if (status === 429) {
      return `[${provider.name} HTTP 429] Terkena rate limit / kuota habis sementara. Tunggu sebentar atau ganti model/provider. ${detail}`;
    }
    return `[${provider.name} HTTP ${status}] ${detail || 'Permintaan gagal diproses server.'}`;
  }

  function normalizeMessagesForProvider(messages, systemPrompt, attachment) {
    const clean = [];
    for (const m of messages) {
      if (m.role !== 'user' && m.role !== 'assistant') continue;
      if (!m.content && (!m.attachments || !m.attachments.length)) continue;
      clean.push({
        role: m.role,
        content: m.content || '',
        attachments: m.attachments || []
      });
    }
    return { systemPrompt: systemPrompt || '', messages: clean };
  }

  function buildOpenAIContent(msg, supportsVision) {
    const atts = msg.attachments || [];
    let text = msg.content || '';
    const textAtts = atts.filter(a => a.kind === 'text');
    for (const ta of textAtts) {
      text += `\n\n[Lampiran File: ${ta.name}]\n\`\`\`${ta.ext || ''}\n${ta.content}\n\`\`\``;
    }
    const imgAtts = atts.filter(a => a.kind === 'image');
    if (supportsVision && imgAtts.length > 0) {
      const parts = [{ type: 'text', text: text || 'Analisis gambar ini.' }];
      for (const ia of imgAtts) {
        parts.push({ type: 'image_url', image_url: { url: ia.dataUrl } });
      }
      return parts;
    }
    if (imgAtts.length > 0 && !supportsVision) {
      text += '\n[Catatan: gambar terlampir tidak didukung model ini; aktifkan model Vision seperti Gemini/GPT/Claude]';
    }
    return text;
  }

  function buildGeminiPayload(history, systemPrompt, temperature, maxTokens) {
    const contents = history.map(msg => {
      const parts = [];
      let text = msg.content || '';
      for (const a of (msg.attachments || [])) {
        if (a.kind === 'text') {
          text += `\n\n[Lampiran File: ${a.name}]\n\`\`\`${a.ext || ''}\n${a.content}\n\`\`\``;
        }
      }
      if (text) parts.push({ text });
      for (const a of (msg.attachments || [])) {
        if (a.kind === 'image' && a.dataUrl) {
          const match = a.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
          }
        }
      }
      if (parts.length === 0) parts.push({ text: ' ' });
      return {
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts
      };
    });

    const body = {
      contents,
      generationConfig: {
        temperature: typeof temperature === 'number' ? temperature : 0.7,
        maxOutputTokens: Math.max(256, maxTokens || 2048)
      }
    };
    if (systemPrompt && systemPrompt.trim()) {
      body.systemInstruction = { parts: [{ text: systemPrompt.trim() }] };
    }
    return body;
  }

  function buildAnthropicPayload(history, systemPrompt, model, temperature, maxTokens, stream) {
    const messages = history.map(msg => {
      const atts = msg.attachments || [];
      const textAtts = atts.filter(a => a.kind === 'text');
      const imgAtts = atts.filter(a => a.kind === 'image');
      let text = msg.content || '';
      for (const ta of textAtts) {
        text += `\n\n[Lampiran File: ${ta.name}]\n\`\`\`${ta.ext || ''}\n${ta.content}\n\`\`\``;
      }
      if (imgAtts.length > 0) {
        const blocks = [];
        for (const ia of imgAtts) {
          const match = ia.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            blocks.push({
              type: 'image',
              source: { type: 'base64', media_type: match[1], data: match[2] }
            });
          }
        }
        blocks.push({ type: 'text', text: text || 'Analisis gambar ini.' });
        return { role: msg.role, content: blocks };
      }
      return { role: msg.role, content: text || ' ' };
    });

    const body = {
      model,
      max_tokens: Math.max(256, maxTokens || 2048),
      temperature: typeof temperature === 'number' ? temperature : 0.7,
      messages,
      stream: !!stream
    };
    if (systemPrompt && systemPrompt.trim()) {
      body.system = systemPrompt.trim();
    }
    return body;
  }

  function splitThinkTags(rawText) {
    const thinkMatches = [];
    let cleaned = rawText.replace(/<think>([\s\S]*?)<\/think>/gi, (_, p1) => {
      if (p1.trim()) thinkMatches.push(p1.trim());
      return '';
    });
    // Handle unclosed <think> during streaming
    const openIdx = cleaned.indexOf('<think>');
    if (openIdx !== -1) {
      const partialThink = cleaned.slice(openIdx + 7);
      cleaned = cleaned.slice(0, openIdx);
      thinkMatches.push(partialThink.trim());
    }
    return {
      text: cleaned.trimStart(),
      thinking: thinkMatches.join('\n\n')
    };
  }

  async function readSSEStream(response, onEvent, signal) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    while (true) {
      if (signal && signal.aborted) break;
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') return;
        onEvent(data);
      }
    }
  }

  async function animateSmoothTypewriter(fullText, fullThinking, onChunk, signal, speed = 28) {
    // Weighted smooth animation (~60fps) for buffered / native CapacitorHttp responses
    if (fullThinking) onChunk('', fullThinking);
    const total = fullText.length;
    if (total === 0) return;
    let idx = 0;
    const chunkSize = Math.max(2, Math.min(28, Math.ceil(total / 55)));
    while (idx < total) {
      if (signal && signal.aborted) break;
      idx = Math.min(total, idx + chunkSize);
      onChunk(fullText.slice(0, idx), fullThinking);
      await new Promise(r => setTimeout(r, speed));
    }
    onChunk(fullText, fullThinking);
  }

  function buildDemoReply(provider, userPrompt) {
    const p = (userPrompt || '').toLowerCase();
    if (p.includes('html') || p.includes('web') || p.includes('animasi') || p.includes('button') || p.includes('tombol')) {
      const demoHtml = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<style>
  body { margin:0; height:100vh; display:grid; place-items:center; background:#090b10; font-family:system-ui; color:#fff; }
  .ember-btn {
    position:relative; padding:16px 34px; border:none; border-radius:16px;
    background:linear-gradient(135deg,#ff6a1a,#e6391d); color:#fff; font-weight:800;
    letter-spacing:.6px; cursor:pointer; box-shadow:0 0 28px rgba(255,106,26,.45);
    transition:transform .2s cubic-bezier(.22,1,.36,1), box-shadow .25s;
  }
  .ember-btn:hover { transform:scale(1.06); box-shadow:0 0 42px rgba(255,106,26,.7); }
  .ember-btn:active { transform:scale(.95); }
</style>
</head>
<body>
  <button class="ember-btn" onclick="this.textContent='M AI AKTIF! 🔥'">NYALAKAN ${provider.name.toUpperCase()}</button>
</body>
</html>`;
      return {
        thinking: `Menganalisis permintaan UI dari sudut pandang ${provider.name} (${provider.model}) dalam Mode Demo lokal.`,
        text: `Ini contoh tombol **bara api interaktif** dari **${provider.name}** *(Mode Demo — belum memakai API key)*.\n\nKlik tombol **Preview HTML** di pojok blok kode untuk langsung mencobanya di layar HP!\n\n\`\`\`html\n${demoHtml}\n\`\`\`\n\n> Masukkan API key di menu **Vault** untuk jawaban langsung dari server **${provider.name}**.`
      };
    }

    if (p.includes('python') || p.includes('kivy') || p.includes('bug') || p.includes('code') || p.includes('kode') || p.includes('cpp') || p.includes('c++') || p.includes('ruby')) {
      const snippet = provider.id === 'deepseek' || provider.id === 'qwen'
        ? `\`\`\`python\nfrom kivy.app import App\nfrom kivy.uix.boxlayout import BoxLayout\nfrom kivy.uix.button import Button\n\nclass EmberHub(BoxLayout):\n    def __init__(self, **kwargs):\n        super().__init__(orientation="vertical", padding=24, **kwargs)\n        btn = Button(text="M AI • Bug Hunter Active", background_color=(1, 0.42, 0.1, 1))\n        btn.bind(on_press=lambda *_: print("Core ready!"))\n        self.add_widget(btn)\n\nclass MAIApp(App):\n    def build(self):\n        return EmberHub()\n\nMAIApp().run()\n\`\`\``
        : provider.id === 'claude' || provider.id === 'mistral'
        ? `\`\`\`cpp\n#include <iostream>\n#include <string>\n\nint main() {\n    std::string engine = "${provider.name} Core";\n    std::cout << "[M AI] " << engine << " initialized." << std::endl;\n    return 0;\n}\n\`\`\``
        : `\`\`\`ruby\nclass MCore\n  attr_reader :engine\n  def initialize(engine)\n    @engine = engine\n  end\n  def boot\n    puts "M AI -> #{@engine} siap tempur!"\n  end\nend\n\nMCore.new("${provider.name}").boot\n\`\`\``;

      return {
        thinking: `[Simulasi ${provider.name}] Menyusun contoh multi-bahasa (Python/Kivy, C++, Ruby) dan mengecek struktur sintaks agar siap diuji.`,
        text: `Halo dari **${provider.name}** *(Mode Demo lokal — tambahkan API key di tab Vault untuk koneksi asli)*.\n\nBerikut contoh cepat yang langsung dirapikan dengan *syntax highlighting*:\n\n${snippet}\n\n**Catatan:**\n* Kamu bisa menempelkan kode error atau melampirkan file \`.py\`, \`.cpp\`, \`.rb\`, \`.kv\`, atau \`.html\` lewat ikon klip di kotak input.\n* Aktifkan **Arena** untuk membandingkan jawaban **DeepSeek, Qwen, Gemini, GPT, dan Claude** secara serentak!`
      };
    }

    const styles = {
      deepseek: `Halo! Ini pratinjau **DeepSeek** *(Mode Demo)*. Saat API key aktif, model penalaran akan menampilkan **Alur Berpikir** di panel atas jawaban.`,
      qwen: `Halo! Ini pratinjau **Qwen** *(Mode Demo)*. Cocok untuk coding, terjemahan multibahasa, dan tugas teknis harian via DashScope Intl.`,
      gemini: `Halo! Ini pratinjau **Gemini** *(Mode Demo)*. Mendukung input **gambar / screenshot error** dan respons cepat.`,
      openai: `Halo! Ini pratinjau **GPT (OpenAI)** *(Mode Demo)*. Serba bisa untuk diskusi teknis, debugging, maupun penulisan.`,
      claude: `Halo! Ini pratinjau **Claude** *(Mode Demo)*. Kuat di arsitektur kode, refactor besar, dan penjelasan runtut.`
    };
    return {
      thinking: `Menjalankan simulasi respon lokal untuk ${provider.name} karena API key belum diisi.`,
      text: `${styles[provider.id] || `Halo! Ini pratinjau **${provider.name}** *(Mode Demo)*.`}\n\nKamu baru saja mengirim:\n> ${userPrompt}\n\n**Langkah cepat mengaktifkan AI asli:**\n1. Buka tab **Vault** di bar bawah.\n2. Masukkan API Key untuk provider yang ingin dipakai *(atau cukup **1 key OpenRouter** untuk akses banyak model sekaligus)*.\n3. Tekan **Tes Koneksi** untuk melihat latensi asli dalam \`ms\`.`
    };
  }

  /**
   * Unified sendChat call across all providers
   */
  async function sendChat({
    provider,
    messages,
    systemPrompt,
    temperature = 0.7,
    maxTokens = 2048,
    useStream = true,
    demoFallback = true,
    onChunk,
    signal
  }) {
    const startTime = performance.now();
    const apiKey = (provider.apiKey || '').trim();
    const hasKey = apiKey.length > 0 || provider.allowNoKey;

    if (!hasKey) {
      if (!demoFallback) {
        throw new Error(`API Key ${provider.name} belum diisi. Buka tab Vault untuk memasukkannya.`);
      }
      const lastUser = [...messages].reverse().find(m => m.role === 'user');
      const demo = buildDemoReply(provider, lastUser ? lastUser.content : '');
      // Stagger simulated latency nicely per provider for Arena drama
      const delay = 450 + Math.floor(Math.random() * 750);
      await new Promise(r => setTimeout(r, delay));
      await animateSmoothTypewriter(demo.text, demo.thinking, onChunk, signal, 18);
      return {
        text: demo.text,
        thinking: demo.thinking,
        latencyMs: Math.round(performance.now() - startTime),
        isDemo: true,
        model: provider.model + ' (demo)'
      };
    }

    const { systemPrompt: sys, messages: cleanMsgs } = normalizeMessagesForProvider(messages, systemPrompt);
    const native = isCapacitorNative();
    // On Capacitor Android with CapacitorHttp patched fetch, streaming reader is typically buffered;
    // still request non-stream on native for rock-solid compatibility across ALL APIs (incl. Claude/Qwen), then smooth-typewrite!
    const effectiveStream = useStream && provider.supportsStreaming && !native;

    let response;
    let url = provider.baseUrl.trim();
    let headers = { 'Content-Type': 'application/json' };
    let bodyObj;

    try {
      if (provider.protocol === 'gemini') {
        const cleanBase = url.replace(/\/+$/, '');
        const action = effectiveStream ? 'streamGenerateContent?alt=sse&key=' : 'generateContent?key=';
        url = `${cleanBase}/models/${encodeURIComponent(provider.model.trim())}:${action}${encodeURIComponent(apiKey)}`;
        bodyObj = buildGeminiPayload(cleanMsgs, sys, temperature, maxTokens);
      } else if (provider.protocol === 'anthropic') {
        headers['x-api-key'] = apiKey;
        headers['anthropic-version'] = '2023-06-01';
        headers['anthropic-dangerous-direct-browser-access'] = 'true';
        bodyObj = buildAnthropicPayload(cleanMsgs, sys, provider.model.trim(), temperature, maxTokens, effectiveStream);
      } else {
        if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;
        if (provider.id === 'openrouter') {
          headers['HTTP-Referer'] = 'https://mai-hub.app';
          headers['X-Title'] = 'M AI Hub';
        }
        const openAiMsgs = [];
        if (sys) openAiMsgs.push({ role: 'system', content: sys });
        for (const m of cleanMsgs) {
          openAiMsgs.push({
            role: m.role,
            content: buildOpenAIContent(m, provider.supportsVision)
          });
        }
        bodyObj = {
          model: provider.model.trim(),
          messages: openAiMsgs,
          temperature: typeof temperature === 'number' ? temperature : 0.7,
          max_tokens: Math.max(256, maxTokens || 2048),
          stream: effectiveStream
        };
      }

      response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyObj),
        signal
      });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw err;
      }
      const corsTip = !native
        ? ' Jika sedang mencoba di browser web, beberapa API memblokir CORS—jalankan via APK Android M AI (CapacitorHttp aktif otomatis).'
        : '';
      throw new Error(`Gagal menghubungi ${provider.name}: ${err.message || err}.${corsTip}`);
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(formatApiError(provider, response.status, errText));
    }

    let finalText = '';
    let finalThinking = '';

    const canReadStream = effectiveStream && response.body && typeof response.body.getReader === 'function';

    if (canReadStream) {
      let rawAccum = '';
      let reasoningAccum = '';
      await readSSEStream(response, (dataStr) => {
        try {
          const json = JSON.parse(dataStr);
          if (provider.protocol === 'gemini') {
            const parts = json?.candidates?.[0]?.content?.parts || [];
            for (const p of parts) {
              if (p.thought && p.text) reasoningAccum += p.text;
              else if (p.text) rawAccum += p.text;
            }
          } else if (provider.protocol === 'anthropic') {
            if (json.type === 'content_block_delta') {
              if (json.delta?.type === 'thinking_delta') reasoningAccum += json.delta.thinking || '';
              else if (json.delta?.text) rawAccum += json.delta.text;
            }
          } else {
            const delta = json?.choices?.[0]?.delta;
            if (delta?.reasoning_content) reasoningAccum += delta.reasoning_content;
            if (delta?.content) rawAccum += delta.content;
          }
          const split = splitThinkTags(rawAccum);
          finalText = split.text;
          finalThinking = [reasoningAccum, split.thinking].filter(Boolean).join('\n').trim();
          onChunk(finalText, finalThinking);
        } catch (_) {
          // ignore malformed heartbeat chunks
        }
      }, signal);
    } else {
      const rawJson = await response.json();
      let rawText = '';
      let reasoning = '';

      if (provider.protocol === 'gemini') {
        const parts = rawJson?.candidates?.[0]?.content?.parts || [];
        for (const p of parts) {
          if (p.thought && p.text) reasoning += p.text;
          else if (p.text) rawText += p.text;
        }
        if (!rawText && rawJson?.candidates?.[0]?.finishReason) {
          rawText = `(Tidak ada teks dikembalikan — finishReason: ${rawJson.candidates[0].finishReason})`;
        }
      } else if (provider.protocol === 'anthropic') {
        const blocks = rawJson?.content || [];
        for (const b of blocks) {
          if (b.type === 'thinking' && b.thinking) reasoning += b.thinking;
          else if (b.type === 'text' && b.text) rawText += b.text;
        }
      } else {
        const msg = rawJson?.choices?.[0]?.message;
        reasoning = msg?.reasoning_content || '';
        rawText = msg?.content || '';
      }

      const split = splitThinkTags(rawText);
      finalText = split.text;
      finalThinking = [reasoning, split.thinking].filter(Boolean).join('\n').trim();
      await animateSmoothTypewriter(finalText, finalThinking, onChunk, signal, 14);
    }

    return {
      text: finalText || '(Respons kosong dari server)',
      thinking: finalThinking,
      latencyMs: Math.round(performance.now() - startTime),
      isDemo: false,
      model: provider.model
    };
  }

  async function testConnection(provider) {
    const start = performance.now();
    const res = await sendChat({
      provider,
      messages: [{ role: 'user', content: 'Jawab tepat 2 kata saja: Koneksi OK' }],
      systemPrompt: 'Balas sesingkat mungkin.',
      temperature: 0,
      maxTokens: 64,
      useStream: false,
      demoFallback: false,
      onChunk: () => {}
    });
    return {
      ok: true,
      latencyMs: Math.round(performance.now() - start),
      sample: (res.text || '').slice(0, 60)
    };
  }

  global.MAIProviders = {
    DEFAULT_PROVIDERS,
    SYSTEM_PRESETS,
    isCapacitorNative,
    sendChat,
    testConnection
  };
})(window);
