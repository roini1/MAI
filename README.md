# M AI — Multi-Engine AI Command Hub (Android APK)

Aplikasi Android AI dengan tampilan **Obsidian Ember** + animasi bara api 60fps yang menampung berbagai AI sekaligus:
- **DeepSeek** (`deepseek-chat`, `deepseek-reasoner` + panel Alur Berpikir)
- **Qwen** (DashScope Intl OpenAI-compatible)
- **Google Gemini** (support input gambar / Vision)
- **OpenAI GPT** (support input gambar / Vision)
- **Anthropic Claude** (native Messages API + support Vision)
- **OpenRouter** (1 API key untuk akses ratusan model AI)
- **Groq** (inferensi cepat)
- **Mistral AI**
- **Custom / Termux** (endpoint OpenAI-compatible lokal seperti Ollama `http://127.0.0.1:11434/v1/chat/completions`)

## Fitur Utama
- **Boot Reactor & Ambient Ember Canvas (60fps):** mode Full / Hemat / Off.
- **Mode Chat Tunggal:** Markdown lengkap, syntax highlighting (`Python`, `C++`, `Ruby`, `Kivy`, `HTML`, `JS`, dll), tombol Salin Kode, **Live HTML Preview**, lampiran file kode & gambar, dan collapsible **Alur Berpikir (`<think>`)**.
- **Mode Arena (Multi-AI Serentak):** kirim 1 prompt ke 2–6 AI secara paralel, bandingkan hasil & latensi (`ms`), lalu lanjutkan ke Chat.
- **Vault API & Model:** API key tersimpan **lokal di perangkat**, bisa ketik Model ID manual kapan saja, dan ada tombol **Tes Koneksi (Ping)**.
- **4 Tema:** Obsidian Ember, Crimson Drive, AMOLED Black, Cyber Cyan.
- **Bebas CORS di Android APK:** otomatis menggunakan plugin bawaan `CapacitorHttp`.
- **Fallback Mode Demo:** aplikasi langsung bisa dicoba animasinya bahkan sebelum API key diisi.

## Cara Build APK dari HP via GitHub Actions
1. Buat repository baru di GitHub (nama bebas, misalnya `m-ai-hub`, Public atau Private).
2. Upload file **`M-AI-Hub-v1.0.zip`** langsung ke repo (tidak wajib diekstrak — workflow otomatis mengekstraknya!).
3. Buat file workflow baru di GitHub: **Add file → Create new file**, beri nama tepat:
   `.github/workflows/build-apk.yml`
   Lalu tempel isi file `build-apk.yml` dan klik **Commit changes**.
4. Buka tab **Actions** → tunggu workflow **Build M AI Android APK** selesai (sekitar 3–5 menit) → download artifact **`M-AI-Hub-debug-apk`**.
5. Ekstrak artifact, install `app-debug.apk` di HP Android, lalu masukkan API key di menu **Vault**.

> **Catatan keamanan:** Jangan pernah menyimpan API key langsung di repository GitHub publik. Masukkan API key hanya dari dalam menu **Vault** di aplikasi setelah terinstal.
