# Flow 12 · AI Knowledge Assistant (Hybrid RAG + SSE Stream)

## 1. Tujuan & Aktor
Menjelaskan arsitektur dan panduan implementasi frontend untuk fitur **AI Knowledge Assistant (Chatbot)** yang mengintegrasikan pencarian vektor dokumen (*Hybrid RAG*) dengan aliran teks *real-time* via **Server-Sent Events (SSE)**.

- **Aktor:** Seluruh pengguna terautentikasi (Developer, Lead Developer / PIC, PIC Project, Manager, VP, Auditor).
- **Prinsip Keamanan:** Pengguna hanya dapat memperoleh informasi dari aplikasi yang diizinkan sesuai `ResourceScopeHelper` (Strict Zero-Trust RBAC).

---

## 2. Diagram Alur Interaksi AI Streaming

```mermaid
sequenceDiagram
    actor U as Pengguna (Vue 3 SPA)
    participant FW as Floating Chat Widget
    participant SS as SessionStorage (per User)
    participant API as KMS Express Backend
    participant Lance as LanceDB (Vector Store)
    participant LLM as Google Gemini API

    U->>FW: Buka widget chat & ketik pertanyaan
    FW->>SS: Ambil 4 riwayat pesan terakhir (Sliding Window, kms_ai_chat_history_v1_${userId})
    FW->>API: POST /api/v1/ai/chat (message + history, credentials: 'include')
    
    API->>API: 1. authGuard & Rate Limiter (Maks 15 req/menit)<br/>2. ResourceScopeHelper (Resolve allowed_apps)
    API->>API: 3. Query Rewrite + Cek LRU Cache

    alt Cache Hit (Pertanyaan identik < 15 menit)
        API-->>FW: event: sources (Citations DTO)
        API-->>FW: event: chunk (Teks lengkap jawaban)
        API-->>FW: event: done { cached: true }
    else Cache Miss (Pencarian Vektor Baru)
        API->>Lance: vectorSearch(queryVector).where("app_id IN (...)")
        Lance-->>API: Top 5 Chunks (Filter score >= 0.40 cloud / >= 0.05 local)
        
        API-->>FW: event: sources (Citations DTO [1], [2])
        Note over FW: Kartu sumber langsung muncul di layar!

        API->>LLM: generateContentStream(System Prompt + Chunks + User Message)
        loop Token Streaming
            LLM-->>API: Token kata per kata
            API-->>FW: event: chunk { text: "..." }
            FW->>FW: Update teks jawaban secara live di layar (Markdown parse)
        end
        API-->>FW: event: done { used_indices: [1, 2], cached: false }
    end

    FW->>SS: Simpan pesan baru (FIFO Prune maks 50 pesan)
    U->>FW: Klik salah satu kartu sitasi [1]
    FW->>U: Vue Router pindah ke tab aplikasi terkait (Widget tetap terbuka!)
```

---

## 3. Komponen Frontend yang Perlu Disiapkan

1. **Floating Action Button (FAB):** Tombol bundar di pojok kanan bawah (`bottom-6 right-6 z-50`) berwarna Pertamina Blue (`#0066B3`) dengan ikon pesan/robot.
2. **Chat Drawer / Modal Card:**
   - **Header:** Judul *"KMS Knowledge Assistant"*, tombol `Export Markdown` (emote otomatis dibersihkan), tombol `Bersihkan Obrolan`, dan tombol tutup.
   - **Body (Scrollable Area):** Balon chat pengguna (kanan, warna `#0066B3`), balon chat AI (kiri, warna `#F1F5F9` teks `#0F172A`), indikator mengetik, serta daftar kartu sitasi sumber di bawah balon AI.
   - **Quick Chips:** Tombol saran pertanyaan cepat saat riwayat masih kosong (misal: *"Daftar aplikasi yang saya akses"*, *"Teknologi apa saja yang digunakan?"*).
   - **Footer (Input Area):** Input textarea teks (`min 2, max 500` karakter), penghitung karakter (`x / 500`), tombol kirim, serta tombol **Stop (`stopGenerating()`)** saat `isGenerating` aktif untuk membatalkan stream via `AbortController`.

---

## 4. Cara Mengonsumsi SSE Stream di Frontend (`useAiChat.ts`)

Implementasi aktual berada di `frontend/app/composables/useAiChat.ts` dengan mekanisme utama:
- **Persistensi terisolasi per pengguna** di **`sessionStorage`** menggunakan kunci `kms_ai_chat_history_v1_${userId}` (bukan `localStorage` bersama), dengan FIFO auto-pruning maks. 50 pesan. Saat logout/reset, `resetGlobalAiChat(userId)` membersihkan key `sessionStorage` (dan legacy `localStorage`) serta membatalkan request aktif.
- **Pembatalan & Timeout:** `stopGenerating()` membatalkan fetch menggunakan module-level `AbortController`, disertai **inactivity timeout 25 detik** (`globalAbortedByTimeout`).
- **Adaptive Typing Loop (~16Hz / `60ms`):** Token SSE ditampung di `globalPendingTokens` dan dikuras adaptif (2/4/6/10 token per tick tergantung panjang antrean) agar tidak memicu re-parse Markdown/DOMPurify berlebihan.
- **Export Markdown Formal:** `exportChatToMarkdown()` menghapus seluruh karakter emoji/piktografik (`\p{Extended_Pictographic}`) dan memicu download via `triggerBlobDownload()`.
- **Penanganan `401` / `429`:** `401` memanggil `clearAllClientSessionState(requestUserId)` lalu redirect ke `/login`; `429` menampilkan pesan batas 15 pertanyaan/menit.

```typescript
// Ringkasan kontrak frontend/app/composables/useAiChat.ts
const STORAGE_KEY_PREFIX = 'kms_ai_chat_history_v1'; // key: `${STORAGE_KEY_PREFIX}_${userId}`
const MAX_MESSAGES = 50;
const SLIDING_WINDOW = 4;

// Persistensi per user di sessionStorage
const getStorageKey = () => (user.value?.id ? `${STORAGE_KEY_PREFIX}_${user.value.id}` : null);
const saved = key ? sessionStorage.getItem(key) : null;

// AbortController + 25s inactivity timeout
const abortController = new AbortController();
let timeoutId: ReturnType<typeof setTimeout> | null = null;
const resetInactivityTimeout = () => {
  if (timeoutId) clearTimeout(timeoutId);
  timeoutId = setTimeout(() => abortController.abort(), 25000);
};

// Stop streaming dari komponen mana pun
const stopGenerating = () => {
  globalActiveAbortController?.abort();
  stopTypingLoop();
  isGenerating.value = false;
  persistMessages();
};

// Adaptive word-by-word typing loop (~16Hz / 60ms)
globalTypingTimer = setInterval(() => {
  if (globalPendingTokens.length > 0) {
    const q = globalPendingTokens.length;
    const batchSize = q > 90 ? 10 : q > 40 ? 6 : q > 15 ? 4 : 2;
    targetAiMsg.content += globalPendingTokens.splice(0, batchSize).join('');
  } else if (streamEnded) {
    stopTypingLoop();
  }
}, 60);

// Export Markdown tanpa emoji (formal corporate standard)
const cleanContent = msg.content
  .replace(/\p{Extended_Pictographic}/gu, '')
  .replace(/[\u{FE00}-\u{FE0F}\u{200D}]/gu, '')
  .trim();
triggerBlobDownload(new Blob([md], { type: 'text/markdown;charset=utf-8;' }), `KMS-Tanya-Jawab-${dateStr}.md`);

// Citation routing (widget tetap terbuka agar user bisa membaca tab sambil melihat chat)
const handleCitationClick = async (cite: AiCitationDto) => {
  const query: Record<string, string> = {
    version_id: cite.version_id,
    version: cite.version_id,
    tab: cite.section_tab || 'about',
  };
  if (cite.reference_type === 'DOCUMENT' && cite.document_id) {
    query.tab = 'documents';
    query.highlight_doc = cite.document_id;
  }
  await router.push({ path: `/applications/${cite.application_id}`, query });
};
```

---

## 5. Sinkronisasi Tab Otomatis di Halaman Aplikasi

Di halaman [`frontend/app/pages/applications/[id].vue`](../../../frontend/app/pages/applications/[id].vue), pasang *watcher* query parameter `?tab=...` agar saat kartu sitasi diklik, halaman otomatis berganti tab ke seksi yang dimaksud:

```typescript
// Tambahkan di script setup pages/applications/[id].vue:
watch(
  () => route.query.tab,
  (newTab) => {
    if (newTab && typeof newTab === 'string') {
      activeTab.value = newTab;
    }
  },
  { immediate: true }
);
```

---

## 6. Standar Desain Tampilan (Pertamina Antislop Compliance)

Sesuai aturan desain korporat di [DESIGN.md](../../../DESIGN.md):
- **Warna Utama:** Pertamina Blue `#0066B3` (header & tombol aksi), Navy `#072B5E` (aksen gelap), dan Abu-abu `#F8FAFC` (latar belakang).
- **Tipografi:** `Geist` (UI / body) dan `Geist Mono` (kode, versi, hash, counter) sebagaimana dideklarasikan di `frontend/app/assets/css/main.css`, ukuran teks isi `13px–14px` agar hemat ruang namun tetap terbaca nyaman.
- **Kartu Sitasi (Citation Pills):**
  - Border tipis `#E2E8F0` dengan sudut membulat standar `rounded-lg` (`border border-slate-200 bg-white hover:border-[#0066B3]`).
  - Menampilkan nomor `[1]`, ikon tab/dokumen, label nama seksi/berkas, dan ikon panah eksternal kecil `↗`.
