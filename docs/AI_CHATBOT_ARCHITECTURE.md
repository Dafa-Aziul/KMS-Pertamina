# 🤖 KMS AI Knowledge Assistant — Architecture & Integration Manual (`docs/AI_CHATBOT_ARCHITECTURE.md`)

**Target Systems:** Enterprise Knowledge Management System (KMS) Backend & Frontend  
**Technology Stack:** Google Gemini API (`@google/genai`) / OpenRouter / Local Fallback, LanceDB Embedded Vector Store (`@lancedb/lancedb`), Node.js Express, TypeScript, Vue 3 / Nuxt 4  
**Version:** 2.0.0-PROD  

---

## 1. Overview Sistem & Latar Belakang

Fitur **KMS AI Knowledge Assistant** adalah asisten cerdas berbasis **Hybrid RAG (Retrieval-Augmented Generation)** yang dirancang untuk menjawab:
1. **Pertanyaan Teknis & Arsitektur Aplikasi:** Berdasarkan dokumentasi sistem aplikasi berstatus `PUBLISHED` di lingkungan KMS.
2. **Tata Cara Penggunaan Fitur KMS (How-To / SOP):** Berdasarkan panduan resmi fitur platform KMS (`docs/platform-guide/*.md`), seperti cara melakukan persetujuan (approval), manajemen proyek, kloning versi (`addVersion`), upload berkas dokumen, dan hak akses.
3. **Interaksi Percakapan Sederhana (Conversational Pleasantries):** Merespons sapaan ramah ("halo", "selamat pagi"), ucapan terima kasih, dan identitas asisten secara instan (0 ms, hemat kuota token) tanpa memicu penolakan out-of-context.

Berbeda dengan chatbot umum, sistem ini memiliki karakteristik enterprise yang ketat:
1. **Dual Knowledge Base:** Menjawab data terstruktur dari tabel MySQL (10 Seksi Dokumentasi) dan teks berkas lampiran (`.pdf`, `.docx`) aplikasi berstatus PUBLISHED, **serta** panduan resmi fitur KMS (`SYSTEM_KMS`).
2. **Strict Zero-Trust RBAC & Role-Scoped Guides:** Pengguna **hanya** dapat memperoleh jawaban dari aplikasi yang menjadi hak akses resminya di KMS (mengikuti hierarki `ResourceScopeHelper`). Panduan fitur sensitif (misal: manajemen role) difilter agar hanya dapat dilihat oleh peran yang berwenang (misal: Super Admin).
3. **Immutability Principle (Hanya Versi `PUBLISHED`):** Pengetahuan AI aplikasi hanya bersumber dari versi yang sah dan telah disetujui pimpinan (*published*). Draf atau versi yang sedang ditinjau tidak pernah di-index.
4. **Interactive Deep-Linked Citations (`[1]`, `[2]`):** Setiap klaim jawaban menyertakan kartu sumber rujukan yang dapat diklik untuk berpindah langsung ke tab seksi, dokumen, atau rute fitur terkait (`target_route`).
5. **Real-Time Token Streaming (SSE):** Aliran kata demi kata menggunakan Server-Sent Events tanpa membebani browser dengan polling atau overhead WebSocket.

---

## 2. Diagram Arsitektur 7 Layer (Dual-Pipeline RAG)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER 1: CLIENT & PRESENTATION LAYER (Vue 3 / Nuxt 4 SPA)                    │
│ • Floating Chat Widget (Pertamina Blue #0066B3, Corporate UI)                │
│ • ReadableStream SSE Parser (fetch API + credentials: 'include')             │
│ • SessionStorage per-user (kms_ai_chat_history_v1_${userId}, AbortCtrl)    │
│ • Frontend-Driven Citation Router Resolver                                   │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │ HTTP POST /api/v1/ai/chat
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER 2: API GATEWAY & GUARDS LAYER (Express Middleware)                     │
│ • authGuard (Validasi HttpOnly JWT Cookie kms_token + 0ms Inactive Check)    │
│ • aiChatLimiter (Rate Limiter: Maks 15 request / menit per user)             │
│ • Input Validator Zod (message 2..500 karakter, history maks 6 item)         │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER 3: ACCESS CONTROL & SCOPING LAYER (Zero-Trust Authorization)           │
│ • ResourceScopeHelper: Resolusi daftar application_id milik req.user         │
│ • Injeksi klausa: WHERE app_id IN ('id1', 'id2', ...) pada query vector      │
└──────────────────┬───────────────────────────────────────┬───────────────────┘
                   │ (Read Path: Query Real-time)          │ (Write Path: Event)
                   ▼                                       ▼
┌────────────────────────────────────────┐ ┌───────────────────────────────────┐
│ LAYER 4A: RETRIEVAL & RAG ORCHESTRATOR │ │ LAYER 4B: INGESTION & ETL WORKER  │
│ • Contextual Query Rewriter            │ │ • Trigger saat Versi PUBLISHED    │
│ • RBAC-Scoped LRU Cache (TTL 15 menit) │ │ • In-Memory Sequential FIFO Queue │
│ • Cosine Similarity Search (Top-K = 5) │ │ • Serializer 10 Seksi Database    │
│ • Dynamic Live RBAC Context Injection  │ │ • Document Parser (unpdf/mammoth) │
│ • Similarity Gate (Score >= 0.40 cloud / >= 0.05 local)      │ │ • Text Chunker (600 chars, 80 ovl)│
│ • Deduplikasi Sumber & Indexing [1],[2]│ │ • Delete-Then-Insert per app_id   │
│ • 3-Layer Prompt Guardrails            │ │                                   │
└──────────────────┬─────────────────────┘ └───────────────┬───────────────────┘
                   │                                       │
                   └───────────────────┬───────────────────┘
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER 5: AI PROVIDER ABSTRACTION LAYER (`AiProvider`)                        │
│ • Adapter Unified: embedBatch(), embedQuery(), streamChat()                  │
│ • Cloud API: Google Gemini (gemini-embedding-001 & gemini-2.5-flash)         │
│ • Live RBAC Matrix Injection (Real-time DB query, bypasses LRU query cache)  │
│ • Fallback Otomatis: Local N-Gram Hashing Vectorizer jika API Key kosong     │
│ • Parameter deterministik: temperature = 0.1 (Anti-Halusinasi)               │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER 6: STORAGE & PERSISTENCE LAYER                                         │
│ • Relasional Utama: MySQL 8.0+ via Prisma ORM (26 Tabel KMS)                 │
│ • Vector Store: LanceDB Embedded (./storage/vectors/ - Zero Docker)          │
│ • File Storage: Local Disk (./storage/private/applications/{appId}/versions/{versionId}/documents/)      │
│ • Observability: Append-only JSONL Log (./storage/logs/ai-audit.jsonl)       │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Skema Penyimpanan Vektor LanceDB (`kms_knowledge_chunks`)

Vektor disimpan di direktori lokal `./storage/vectors` menggunakan Apache Arrow & LanceDB:

| Nama Kolom | Tipe Data | Deskripsi & Fungsi Teknis |
|---|---|---|
| `id` | `VARCHAR(36)` | UUID unik per potongan teks (*chunk*). |
| `vector` | `FLOAT32[768]` | Array 768 dimensi hasil embedding model Gemini / Local Fallback. |
| `text` | `TEXT` | Potongan teks (maks 600 karakter) dengan *Contextual Header*. |
| `project_id` | `VARCHAR(36)` | UUID Proyek induk untuk navigasi frontend. |
| `app_id` | `VARCHAR(36)` | UUID Aplikasi. Dipakai untuk **filter RBAC** dan **purge vector lama**. |
| `app_name` | `VARCHAR(150)` | Nama aplikasi untuk tampilan kartu sitasi. |
| `version_id` | `VARCHAR(36)` | UUID versi `PUBLISHED` aktif. |
| `version_number` | `VARCHAR(30)` | Label versi (contoh: `"1.0.0"`). |
| `source_type` | `'SECTION' \| 'DOCUMENT' \| 'PLATFORM_GUIDE'` | Membedakan data tabel seksi vs berkas lampiran vs panduan resmi fitur KMS. |
| `section_tab` | `VARCHAR(50)` | Kunci tab (`'about' \| ... \| 'documents'`) atau target rute (`/approvals`, `/projects`, dll) jika `PLATFORM_GUIDE`. |
| `document_id` | `VARCHAR(36)` | UUID berkas dokumen jika berasal dari Section 10 (kosong `''` jika seksi tabel). |
| `source_label` | `VARCHAR(200)` | Label manusiawi untuk tombol sitasi (misal: `"Portal HC — 7. Tech Stacks"`). |

---

## 4. Pipeline Ingestion & Sinkronisasi Vektor (Write Path)

```mermaid
flowchart TD
    Approve[Approver Tier Akhir Menyetujui Versi] --> SwitchPub[Prisma TX: Update Versi jadi PUBLISHED & is_active = true]
    SwitchPub --> TriggerQ[AiIngestionQueue.enqueueVersion: Masuk Antrean RAM]
    
    TriggerQ --> Worker[Sequential Worker: Ambil 1 App per waktu]
    Worker --> Purge[VectorStore.deleteAppChunks: Hapus Vektor Lama Aplikasi]
    Worker --> ExtractDB[Ekstrak Metadata & Seksi 1-9 dari MySQL]
    Worker --> ExtractFiles[Baca Berkas PDF/DOCX di Section 10 via unpdf/mammoth]
    Worker --> Chunk[Potong Teks: 600 Chars + 80 Overlap + Context Header]
    Worker --> BatchEmbed[Panggil Batch Embedding API: 50 chunks/batch]
    Worker --> SaveLance[Simpan ke LanceDB: replaceAppChunks]
    Worker --> ClearCache[AiQueryCache.invalidateByAppId: Reset Cache Aplikasi]
    Worker --> Cooldown[Jeda 500ms ──► Lanjut Aplikasi Berikutnya]
```

---

## 5. Pertahanan 3 Lapis Prompt AI (3-Layer Guardrails)

Untuk mencegah kebocoran data, halusinasi, dan perintah di luar konteks (*jailbreak* / *coding request*):

1. **Lapis 1: Similarity Score Gate & Contextual Application Fallbacks**
   - Jika pertanyaan user memiliki skor kemiripan tertinggi di bawah ambang batas (threshold), backend **langsung mengembalikan pesan penjelasan kontekstual tanpa memanggil API LLM (menghemat 100% token generasi)**:
     - **Inkuiri Langsung ("aplikasi saya apa saja?", "daftar aplikasi saya")**: Merespon instan (0 ms) daftar aplikasi dan memisahkan mana yang siap ditanyakan (`PUBLISHED`) dan yang masih dalam proses (`DRAFT` / `IN_REVIEW`).
     - **User belum ditugaskan ke aplikasi apa pun**: Menginformasikan secara sopan bahwa akun belum memiliki penugasan aplikasi di KMS.
     - **Aplikasi terdaftar namun belum ada versi `PUBLISHED`**: Menjelaskan secara transparan bahwa aplikasi user masih dalam tahap DRAFT/IN_REVIEW dan Asisten KMS hanya melayani dokumentasi dari versi PUBLISHED yang sah.
     - **Pertanyaan menyebut aplikasi spesifik yang belum dipublikasikan**: Memberitahukan langsung bahwa aplikasi yang disebut masih dalam tahap pengembangan.
     - **Pertanyaan tidak ditemukan pada aplikasi PUBLISHED**: Mengarahkan user dengan menyebutkan nama-nama aplikasi PUBLISHED yang dapat diaksesnya.
2. **Lapis 2: Closed-Book, High-Level Tone & Out-of-Scope Guardrails**
   - AI hanya diperbolehkan menjawab berdasarkan blok `<kms_context>`.
   - **Gaya Bahasa High-Level & Ramah Non-IT (Mandatory)**:
     - Larangan menyebutkan endpoint API internal (misal `GET /api/v1/...`), kode program/script, atau skema kueri database.
     - Fokus pada **kegunaan dan manfaat fitur** bagi pekerjaan operasional sehari-hari.
     - Penjelasan aplikasi disusun dengan pendekatan **alur kerja operasional nyata (workflow-driven)**: siapa yang menggunakan, langkah prosesnya, dan hasil akhirnya.
     - Istilah teknologi diterjemahkan menjadi **manfaat operasional & keandalan** (misal: sistem berbasis web, data tersimpan terpusat dan aman).
     - Panduan SOP disajikan dalam **langkah praktis berurutan** dengan nama menu yang jelas.
   - Jika user mencampur pertanyaan KMS dengan permintaan membuat script/kodingan baru, tugas luar/kuliah, esai, resep, atau obrolan non-KMS lainnya, AI menjawab bagian KMS-nya saja dan menolak secara tegas namun sopan seluruh topik di luar konteks KMS.
   - Larangan mutlak (*Strict Negative Constraint*): Asisten dilarang bertindak sebagai general assistant, pembuat cerita/esai, atau *coding assistant* untuk kode baru di luar dokumentasi resmi.
3. **Lapis 3: XML Sandboxing & Sandwich Defense**
   - Input user dibungkus dalam tag `<user_query>` dan diikuti pengingat sistem di baris terbawah.
   - Parameter model disetel ke `temperature: 0.1` agar jawaban deterministik dan faktual.

---

## 6. Protokol Komunikasi Streaming SSE (`POST /api/v1/ai/chat`)

Backend mengalirkan data menggunakan header `Content-Type: text/event-stream; charset=utf-8`:

```
Client ────────────────── POST /api/v1/ai/chat ─────────────────► Express Backend
       ◄─────────────── event: sources (Citations) ────────────── (Top-K Chunks deduplicated)
       ◄─────────────── event: chunk (Text token) ─────────────── (Token kata 1)
       ◄─────────────── event: chunk (Text token) ─────────────── (Token kata 2...)
       ◄─────────────── event: done { used_indices } ──────────── (Stream selesai)
```

Frontend cukup membaca stream menggunakan `response.body.getReader()` dan `TextDecoder('utf-8')`.

---

## 7. Konfigurasi Environment (`.env`)

Tambahkan variabel berikut pada file `backend/.env`:

```env
# AI & Vector Store Configuration
GEMINI_API_KEY="AIzaSy..."                        # Google AI Studio API Key
OPENROUTER_API_KEY="sk-or-..."                    # OpenRouter API Key (opsional jika AI_PROVIDER="openrouter")
OPENROUTER_BASE_URL="https://openrouter.ai/api/v1"
AI_PROVIDER="gemini"                              # 'gemini' | 'openrouter' | 'local'
AI_EMBEDDING_MODEL="gemini-embedding-001"         # Model Embedding 768 dimensi
AI_CHAT_MODEL="gemini-2.5-flash"                  # Model Chat LLM
VECTOR_STORAGE_PATH="./storage/vectors"           # Lokasi penyimpanan database LanceDB
AI_AUDIT_LOG_PATH="./storage/logs/ai-audit.jsonl" # Berkas log audit query & knowledge gap
```

> **Catatan Otorisasi Endpoint Re-index:** `POST /api/v1/ai/reindex` (full re-index) diproteksi **`requireSuperAdmin`** + `aiReindexLimiter` (5 req/15 menit), sedangkan `POST /api/v1/ai/reindex/:appId` diproteksi `requireResourceAccess('application')` + `requirePermission('APPLICATION_UPDATE')` + `aiReindexLimiter`.

---

## 8. Pemantauan & Deteksi Kesenjangan Pengetahuan (Observability)

Setiap interaksi dicatat secara *non-blocking* ke berkas `./storage/logs/ai-audit.jsonl`:

```json
{"ts":"2026-11-11T12:00:00Z","user_id":"u-101","query":"Bagaimana cara deploy Portal HC?","status":"ANSWERED","top_score":0.8412,"citations_count":2,"cached":false,"latency_ms":1120}
{"ts":"2026-11-11T12:05:00Z","user_id":"u-202","query":"Berapa port Redis aplikasi Payroll?","status":"KNOWLEDGE_GAP","top_score":0.4120,"citations_count":0,"cached":false,"latency_ms":180}
```

- Status `KNOWLEDGE_GAP` menandakan staf mencari informasi yang belum tertulis di dokumentasi KMS (bahan evaluasi tim PIC).
- Status `BLOCKED_OOT` menandakan pertanyaan di luar topik KMS yang berhasil dicegat.
- Status `NO_ACCESS` menandakan akun belum memiliki hak akses ke aplikasi terkait.
