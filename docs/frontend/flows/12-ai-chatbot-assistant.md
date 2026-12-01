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
    participant LS as LocalStorage (Browser)
    participant API as KMS Express Backend
    participant Lance as LanceDB (Vector Store)
    participant LLM as Google Gemini API

    U->>FW: Buka widget chat & ketik pertanyaan
    FW->>LS: Ambil 4 riwayat pesan terakhir (Sliding Window)
    FW->>API: POST /api/v1/ai/chat (message + history, credentials: 'include')
    
    API->>API: 1. authGuard & Rate Limiter (Maks 15 req/menit)<br/>2. ResourceScopeHelper (Resolve allowed_apps)
    API->>API: 3. Query Rewrite + Cek LRU Cache

    alt Cache Hit (Pertanyaan identik < 15 menit)
        API-->>FW: event: sources (Citations DTO)
        API-->>FW: event: chunk (Teks lengkap jawaban)
        API-->>FW: event: done { cached: true }
    else Cache Miss (Pencarian Vektor Baru)
        API->>Lance: vectorSearch(queryVector).where("app_id IN (...)")
        Lance-->>API: Top 5 Chunks (Filter score >= 0.55)
        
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

    FW->>LS: Simpan pesan baru (FIFO Prune maks 50 pesan)
    U->>FW: Klik salah satu kartu sitasi [1]
    FW->>U: Vue Router pindah ke tab aplikasi terkait (Widget tetap terbuka!)
```

---

## 3. Komponen Frontend yang Perlu Disiapkan

1. **Floating Action Button (FAB):** Tombol bundar di pojok kanan bawah (`bottom-6 right-6 z-50`) berwarna Pertamina Blue (`#0066B3`) dengan ikon pesan/robot.
2. **Chat Drawer / Modal Card:**
   - **Header:** Judul *"KMS Knowledge Assistant"*, tombol `📥 Export Markdown`, tombol `🗑️ Bersihkan Obrolan`, dan tombol tutup `✕`.
   - **Body (Scrollable Area):** Balon chat pengguna (kanan, warna `#0066B3`), balon chat AI (kiri, warna `#F1F5F9` teks `#0F172A`), indikator mengetik, serta daftar kartu sitasi sumber di bawah balon AI.
   - **Quick Chips:** Tombol saran pertanyaan cepat saat riwayat masih kosong (misal: *"Daftar aplikasi yang saya akses"*, *"Teknologi apa saja yang digunakan?"*).
   - **Footer (Input Area):** Input textarea teks (`min 2, max 500` karakter), penghitung karakter (`x / 500`), dan tombol kirim dengan status loading/spinner.

---

## 4. Cara Mengonsumsi SSE Stream di Frontend (`useAiChat.ts`)

Karena `axios` di browser secara bawaan menunggu seluruh respon selesai sebelum mengembalikan data, gunakan API `fetch` native dengan `response.body.getReader()`:

```typescript
// frontend/app/composables/useAiChat.ts
import { ref } from 'vue';
import { useRouter } from 'vue-router';

export interface AiCitationDto {
  index: number;
  reference_type: 'SECTION' | 'DOCUMENT' | 'PLATFORM_GUIDE';
  project_id: string;
  application_id: string;
  application_name: string;
  version_id: string;
  version_number: string;
  section_tab: string;
  document_id: string | null;
  label: string;
  target_route?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: AiCitationDto[];
  isStreaming?: boolean;
}

const STORAGE_KEY = 'kms_ai_chat_history_v1';
const MAX_MESSAGES = 50;
const SLIDING_WINDOW = 4;

export function useAiChat() {
  const router = useRouter();
  const messages = ref<ChatMessage[]>([]);
  const isGenerating = ref(false);
  const errorMessage = ref('');

  // 1. Muat riwayat dari LocalStorage saat pertama buka
  const loadHistory = () => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        messages.value = JSON.parse(saved);
      }
    } catch {}
  };

  // 2. Simpan riwayat dengan teknik FIFO Auto-Pruning (maks 50 pesan)
  const persistMessages = () => {
    if (typeof window === 'undefined') return;
    if (messages.value.length > MAX_MESSAGES) {
      messages.value = messages.value.slice(-MAX_MESSAGES);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.value));
  };

  // 3. Bersihkan riwayat chat
  const clearChat = () => {
    messages.value = [];
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  // 4. Unduh riwayat chat ke berkas Markdown (.md)
  const exportChatToMarkdown = () => {
    if (messages.value.length === 0) return;
    const dateStr = new Date().toISOString().split('T')[0];
    let md = `# KMS Knowledge Assistant — Chat Export (${dateStr})\n\n`;

    for (const msg of messages.value) {
      const sender = msg.role === 'user' ? '👤 Pengguna' : '🤖 Asisten KMS';
      md += `### ${sender}\n${msg.content}\n\n`;
      if (msg.citations && msg.citations.length > 0) {
        md += `**Sumber Referensi:**\n`;
        msg.citations.forEach((c) => {
          md += `- [${c.index}] ${c.label} (Tab: ${c.section_tab})\n`;
        });
        md += `\n`;
      }
    }

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `KMS-Chat-Export-${dateStr}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 5. Kirim pertanyaan dan baca aliran SSE
  const sendMessage = async (userText: string) => {
    const trimmed = userText.trim();
    if (!trimmed || isGenerating.value) return;

    errorMessage.value = '';
    const userMsgId = crypto.randomUUID();
    const aiMsgId = crypto.randomUUID();

    // Tambah pesan user ke layar
    messages.value.push({ id: userMsgId, role: 'user', content: trimmed });

    // Tambah pesan AI kosong yang akan diisi secara streaming
    messages.value.push({
      id: aiMsgId,
      role: 'assistant',
      content: '',
      citations: [],
      isStreaming: true
    });

    isGenerating.value = true;
    persistMessages();

    // Ambil maksimal 4 pesan terakhir sebagai konteks (Sliding Window)
    const historyPayload = messages.value
      .slice(0, -2) // Abaikan 2 pesan yang baru saja ditambahkan
      .slice(-SLIDING_WINDOW)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch('http://localhost:5000/api/v1/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream'
        },
        credentials: 'include', // WAJIB untuk mengirim HttpOnly Cookie kms_token
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload
        })
      });

      if (!res.ok) {
        const errorJson = await res.json().catch(() => ({}));
        throw new Error(errorJson.message || `Gagal memproses pertanyaan (${res.status})`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('ReadableStream tidak didukung browser ini.');

      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      const targetAiMsg = messages.value.find((m) => m.id === aiMsgId)!;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || ''; // Simpan sisa potongan yang belum lengkap

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine.startsWith('data:')) continue;

          const jsonStr = trimmedLine.replace(/^data:\s*/, '');
          try {
            const frame = JSON.parse(jsonStr);

            if (frame.type === 'sources') {
              targetAiMsg.citations = frame.citations || [];
            } else if (frame.type === 'chunk') {
              targetAiMsg.content += frame.text || '';
            } else if (frame.type === 'done') {
              targetAiMsg.isStreaming = false;
            } else if (frame.type === 'error') {
              errorMessage.value = frame.message || 'Terjadi kesalahan AI.';
              targetAiMsg.isStreaming = false;
            }
          } catch {}
        }
      }

      targetAiMsg.isStreaming = false;
      persistMessages();
    } catch (err: any) {
      errorMessage.value = err.message || 'Gagal menghubungi server KMS.';
      const targetAiMsg = messages.value.find((m) => m.id === aiMsgId);
      if (targetAiMsg) {
        targetAiMsg.content = targetAiMsg.content || 'Maaf, terjadi kesalahan saat menghubungi layanan AI.';
        targetAiMsg.isStreaming = false;
      }
    } finally {
      isGenerating.value = false;
    }
  };

  // 6. Router Redirect saat kartu sitasi diklik
  const handleCitationClick = async (cite: AiCitationDto) => {
    // 1. Jika sitasi adalah panduan resmi platform KMS (PLATFORM_GUIDE):
    if (cite.reference_type === 'PLATFORM_GUIDE') {
      const destination = cite.target_route || cite.section_tab || '/';
      await router.push(destination);
      return;
    }

    // 2. Alihkan halaman ke detail aplikasi & buka tab terkait
    await router.push({
      path: `/applications/${cite.application_id}`,
      query: {
        version: cite.version_id,
        tab: cite.section_tab,
        ...(cite.document_id ? { highlight_doc: cite.document_id } : {})
      }
    });
    // CATATAN: Jendela Floating Widget chat TETAP DIBIARKAN TERBUKA
    // agar pengguna bisa membaca isi tab sambil melihat penjelasan di chat!
  };

  return {
    messages,
    isGenerating,
    errorMessage,
    loadHistory,
    sendMessage,
    clearChat,
    exportChatToMarkdown,
    handleCitationClick
  };
}
```

---

## 5. Sinkronisasi Tab Otomatis di Halaman Aplikasi

Di halaman [`frontend/app/pages/applications/[id].vue`](file:///d:/Magang/KMS/frontend/app/pages/applications/%5Bid%5D.vue), pasang *watcher* query parameter `?tab=...` agar saat kartu sitasi diklik, halaman otomatis berganti tab ke seksi yang dimaksud:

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
- **Tipografi:** Sans-serif tegas (`Inter` / font sistem), ukuran teks isi `13px–14px` agar hemat ruang namun tetap terbaca nyaman.
- **Kartu Sitasi (Citation Pills):**
  - Border tipis `#E2E8F0` dengan sudut membulat standar `rounded-lg` (`border border-slate-200 bg-white hover:border-[#0066B3]`).
  - Menampilkan nomor `[1]`, ikon tab/dokumen, label nama seksi/berkas, dan ikon panah eksternal kecil `↗`.
