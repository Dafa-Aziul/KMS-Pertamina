# 🎨 KMS Pertamina Design System Specification (`DESIGN.md`)

Dokumen ini adalah **Ground Truth** panduan visual dan antarmuka resmi untuk **Knowledge Management System (KMS) — PT Pertamina Patra Niaga**. Seluruh agen AI dan developer **WAJIB** mematuhi dokumen ini untuk mencegah hasil antarmuka bernuansa template AI (*Anti-Slop Compliance*).

---

## 1. Brand Identity & Karakter Visual

* **Kategori Produk**: Enterprise B2B Architecture & Knowledge Governance Platform.
* **Tone & Persona**: Otoritatif, rapi, fungsional, berstandar korporat kelas dunia (seperti Linear, GitHub Enterprise, atau dashboard internal Pertamina).
* **Prinsip Utama**:
  1. **Utamakan Fungsi & Data**: Hilangkan dekorasi berlebihan, fokus pada kejelasan tabel, diagram arsitektur, dan alur approval.
  2. **Hierarki Tegas**: Gunakan kontras ketebalan font dan ukuran, bukan membungkus semua elemen ke dalam kartu kotak berlapis-lapis.
  3. **Zero AI-Slop**: Dilarang menggunakan gradasi ungu-cyan neon, bayangan kabur berlebihan, border kapsul (pill) di semua tombol, dan teks puitis AI.

---

## 2. Palet Warna Resmi (Official Color Tokens)

| Peran | Hex Code | Tailwind Equivalent | Penggunaan |
|---|---|---|---|
| **Pertamina Blue (Primary)** | `#0066B3` | `bg-[#0066b3]` | Brand accent, link aktif, header highlight, focus rings |
| **Pertamina Red (Accent/CTA)** | `#C8102E` | `bg-[#c8102e]` | Tombol aksi utama (CTA), status penting, badge notifikasi darurat |
| **Pertamina Green (Success)** | `#00A859` | `bg-[#00a859]` | Status `PUBLISHED`, badge sukses, approved state |
| **Navy Deep (Sidebar)** | `#072B5E` ➔ `#12539A` | Gradient | Background navigasi sidebar utama |
| **Neutral Background** | `#F8FAFC` | `bg-slate-50` | Background canvas halaman (bukan putih silau) |
| **Card Surface** | `#FFFFFF` | `bg-white` | Kontainer data dengan border tipis `border-slate-200/80` |
| **Text Heading** | `#0F172A` | `text-slate-900` | Judul, angka metrik utama, label penting |
| **Text Body / Muted** | `#475569` / `#94A3B8` | `text-slate-600` / `400` | Deskripsi, timestamp, metadata |
| **Amber Warning** | `#D97706` / `#FEF3C7` | `text-amber-700 bg-amber-50` | Status `IN_REVIEW`, warning sesi habis |

---

## 3. Tipografi & Ukuran

* **Font Family**: `Inter`, ui-sans-serif, system-ui, sans-serif.
* **Skala & Weight**:
  * **H1 (Page Title)**: `text-2xl` / `text-3xl font-extrabold tracking-tight`
  * **H2 (Section Header)**: `text-lg` / `text-xl font-bold text-slate-800`
  * **H3 / Card Title**: `text-sm font-semibold text-slate-800`
  * **Body Teks**: `text-xs` / `text-sm text-slate-600 leading-relaxed`
  * **Badge & Metadata**: `text-[10px]` / `text-[11px] font-semibold tracking-wide uppercase`

---

## 4. Radii & Komponen Form

* **Tombol & Kolom Input**:
  * Gunakan **`rounded-xl` (12px)**.
  * **DILARANG** menggunakan `rounded-full` (kapsul) untuk tombol aksi utama form.
  * Input field menggunakan background lembut `bg-slate-50` dengan border `border-slate-200/80`, focus ring biru `#0066B3` atau merah `#C8102E`.
* **Card & Modal**:
  * Gunakan **`rounded-2xl` (16px)** atau **`rounded-3xl` (24px)** untuk modal besar.
  * Border halus `border border-slate-200/80`.
  * Bayangan lembut `shadow-sm` atau `shadow-[0_10px_35px_rgba(0,0,0,0.05)]`. Dilarang bayangan hitam tebal atau glow warna-warni.

---

## 5. Copywriting Antarmuka (Tone of Voice)

* **Bahasa**: Bahasa Indonesia lugas, profesional, dan to-the-point.
* **Contoh Kata Tombol**:
  * Gunakan: *"Masuk"*, *"Simpan Perubahan"*, *"Ajukan Review"*, *"Setujui Dokumen"*, *"Tolak Revisi"*.
  * Hindari: *"Ayo mulai petualangan bersama kami"*, *"Eksplorasi kemungkinan tanpa batas"*.
* **Empty State**:
  * Selalu sediakan teks ramah dan instruksi aksi: *"Belum ada project terdaftar. Klik tombol Tambah Project untuk memulai."*

---

## 6. Layout Rules (Tata Letak)

1. **Dashboard**:
   * Prioritaskan **Action Banner**: *"Ada X Dokumen Menunggu Persetujuan Anda"* di bagian atas.
   * Hindari 4 kartu metrik klise dengan persentase random (`+12.5% this month`).
2. **Detail Aplikasi**:
   * Gunakan navigasi tab yang bersih untuk 10 seksi dokumentasi (About, Roles, Features, Architecture, Documents, dll.).
   * Saat status `PUBLISHED`, seluruh form wajib terkunci (*read-only*) dengan banner status yang jelas.
