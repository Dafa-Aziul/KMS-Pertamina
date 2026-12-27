# Flow 09 · Upload Media Publik, Dokumen Privat (SHA-256), & Download

## 1. Tujuan & Aktor
Menjelaskan perbedaan penyimpanan berkas **Publik** vs **Privat** di KMS, aturan upload `multipart/form-data` (nama field, ukuran maksimal, MIME type), verifikasi integritas berkas menggunakan **SHA-256 (`file_hash`)**, serta cara men-trigger download dokumen yang membutuhkan cookie autentikasi.

## 2. Peta Seluruh Endpoint Upload di KMS

| Fitur / Modul | Endpoint | Method | Nama Field `FormData` | Maks Ukuran | Format Diizinkan | Sifat Akses File |
|---|---|---|---|---|---|---|
| **Banner Proyek (Create / Update)** | `/projects` atau `/projects/:projectId` | `POST` / `PUT` | **`image`** | **10 MB** | JPEG, PNG, WEBP | **Publik** (`/storage/public/projects/:projectId/images/...`) |
| **Ikon Aplikasi (Create / Update)** | `/applications` atau `/applications/:appId` | `POST` / `PUT` | **`icon`** | **10 MB** | JPEG, PNG, WEBP | **Publik** (`/storage/public/applications/:appId/icon/...`) |
| **Use Case Diagram (S4)** | `/applications/:appId/versions/:versionId/role-usecases` | `POST` | **`files`** (maks. 10) | **15 MB/file** | PNG, JPG, WEBP, PDF | **Publik** (`/storage/public/applications/:appId/versions/:versionId/role-usecases/...`) |
| **Diagram Flow Fitur (S5)** | `/applications/:appId/versions/:versionId/features/:featureId/flows` | `POST` | **`image`** | **10 MB** | JPEG, PNG, WEBP | **Publik** (`/storage/public/applications/:appId/versions/:versionId/flows/...`) |
| **Mockup Screen Fitur (S5)** | `/applications/:appId/versions/:versionId/features/:featureId/screens` | `POST` | **`image`** | **10 MB** | JPEG, PNG, WEBP | **Publik** (`/storage/public/applications/:appId/versions/:versionId/screens/...`) |
| **Architecture / ERD Diagram (S6)** | `/applications/:appId/versions/:versionId/architecture-diagrams` | `POST` | **`files`** (maks. 10) | **15 MB/file** | PNG, JPG, WEBP, PDF | **Publik** (`/storage/public/applications/:appId/versions/:versionId/architecture-diagrams/...`) |
| **Dokumen Teknis (S10)** | `/applications/:appId/versions/:versionId/documents` | `POST` | **`file`** | **100 MB** | PDF, DOCX, DOC, XLSX, XLS, ZIP, PNG, JPEG | **Privat** (wajib lewat endpoint `/download`) |
| **Import SolDes (Temp Parse)** | `/applications/:appId/versions/:versionId/soldes/parse` | `POST` | **`file`** | **100 MB** | DOCX, PDF | **Privat (Temp)** (`/storage/private/_tmp/soldes/...`) |

> [!CAUTION]
> Perhatikan perbedaan nama field file di `FormData`:
> - Untuk **Application Icon** gunakan **`icon`**
> - Untuk **Project Banner, Feature Flow, dan Feature Screen** gunakan **`image`**
> - Untuk **Section 4 Use Case Diagrams dan Section 6 Architecture/ERD Diagrams** gunakan **`files`** (array, maks. 10 berkas per request)
> - Untuk **Section 10 Technical Document dan Import SolDes** gunakan **`file`**
> Jika nama field salah, Multer akan mengembalikan `400 UPLOAD_ERROR` (`Unexpected field`) atau `400 FILE_REQUIRED`.

## 3. Diagram Alur Upload & Download Dokumen (Section 10)

```mermaid
sequenceDiagram
    actor Dev as Developer / Intern
    participant FE as Frontend
    participant API as KMS Backend
    participant Disk as Disk Storage & SHA-256
    participant SSE as PIC Aplikasi (SSE)

    Note over Dev,SSE: Alur Upload Dokumen Teknis (Section 10)
    Dev->>FE: Pilih file PDF/DOCX + isi metadata (document_name, category, ...)
    FE->>API: POST .../versions/:versionId/documents (FormData: file, document_name, category)
    API->>Disk: Simpan ke storage/private/... & hitung streaming SHA-256
    Disk-->>API: file_hash (64 hex chars)
    API->>API: Simpan record application_documents
    opt Jika pengunggah bukan PIC Utama
        API-->>SSE: Push notifikasi DOCUMENT_UPLOADED_BY_MEMBER ke PIC
    end
    API-->>FE: 201 Created { id, file_name, file_hash, file_size, ... }

    Note over Dev,Disk: Alur Download Dokumen Privat
    Dev->>FE: Klik tombol Download pada baris dokumen
    FE->>API: GET .../versions/:versionId/documents/:docId/download (credentials: include)
    API->>API: Cek authGuard + VERSION_VIEW + requireResourceAccess('application')
    API->>Disk: Baca stream dari storage/private/...
    API-->>FE: 200 OK Binary Stream (Content-Disposition: attachment)
```

## 4. Cara Menampilkan Media Publik vs Mengunduh Dokumen Privat

### A. Menampilkan Gambar Publik (`image_url` / `preview_url`)
Semua gambar pada Project, Application Icon, Feature Flows, dan Feature Screens disimpan di `/storage/public/...` yang di-mount statis oleh Express pada root server (tanpa `/api/v1`):

```ts
const BACKEND_ORIGIN = 'http://localhost:5000'; // tanpa /api/v1

export function getPublicMediaUrl(relativePath?: string | null): string | undefined {
  if (!relativePath) return undefined;
  if (relativePath.startsWith('http://') || relativePath.startsWith('https://')) {
    return relativePath;
  }
  return `${BACKEND_ORIGIN}${relativePath}`;
}
// Contoh hasil: "http://localhost:5000/storage/public/applications/.../icon/173000-abcd.png"
```

### B. Mengunduh Dokumen Privat (Section 10)
Folder `/storage/private/...` **tidak bisa** dibuka langsung via URL statis. Gunakan salah satu dari 2 cara berikut:

1. **Cara 1 — Navigasi Langsung / `<a href>` (Jika Satu Site / Same-Site Cookie):**
   Karena autentikasi memakai HttpOnly cookie `kms_token`, membuka URL endpoint download di tab baru atau `<a href>` akan otomatis mengirimkan cookie selama masih satu site:
   ```ts
   const downloadUrl = `${BASE_URL}/applications/${appId}/versions/${versionId}/documents/${docId}/download`;
   window.open(downloadUrl, '_blank');
   ```
2. **Cara 2 — Fetch Blob (Lebih Aman untuk Menangani Error `404 PHYSICAL_FILE_MISSING` / `403`):**
   ```ts
   export async function downloadVersionDocument(
     appId: string,
     versionId: string,
     docId: string,
     fallbackFileName: string
   ) {
     const res = await fetch(
       `${BASE_URL}/applications/${appId}/versions/${versionId}/documents/${docId}/download`,
       { method: 'GET', credentials: 'include' }
     );

     if (!res.ok) {
       const err = await res.json().catch(() => null);
       throw new Error(err?.message || 'Gagal mengunduh dokumen.');
     }

     const blob = await res.blob();
     const objectUrl = URL.createObjectURL(blob);
     const a = document.createElement('a');
     a.href = objectUrl;
     a.download = fallbackFileName;
     document.body.appendChild(a);
     a.click();
     a.remove();
     URL.revokeObjectURL(objectUrl);
   }
   ```

## 5. Menampilkan Informasi SHA-256 `file_hash` di UI
Setiap objek dokumen di Section 10 mengembalikan:
- `file_hash`: string 64 karakter hex SHA-256 (contoh: `"e3b0c44298fc1c14...b7852b855"`).
- `file_size`: ukuran dalam byte (Number).
- `file_extension`: ekstensi huruf kecil tanpa titik (contoh: `"pdf"`, `"docx"`).

**Rekomendasi UI:** Tampilkan potongan pendek `file_hash` (misal 8 karakter awal + `...` + 8 karakter akhir: `e3b0c442...7852b855`) lengkap dengan tombol **"Copy SHA-256"** agar auditor atau user dapat memverifikasi keaslian dokumen yang diunduh.

## 6. Skenario Error Upload & Download

| HTTP | `error` | Penyebab | Penanganan di UI |
|---|---|---|---|
| `400` | `FILE_TOO_LARGE` | Gambar > 10 MB, Diagram S4/S6 > 15 MB, atau Dokumen S10 / SolDes > 100 MB | Validasi `file.size` di frontend sebelum upload untuk menghemat bandwidth |
| `400` | `INVALID_FILE_FORMAT` | Tipe MIME tidak sesuai daftar putih | Pasang atribut `accept="..."` pada `<input type="file">` |
| `400` | `FILE_REQUIRED` / `IMAGE_REQUIRED` / `PREVIEW_REQUIRED` | File belum dipilih | Validasi wajib pilih file di form |
| `404` | `PHYSICAL_FILE_MISSING` | File fisik terhapus di server saat di-download | Tampilkan toast error dengan menggunakan Fetch Blob pada tombol download |

## 7. Checklist Implementasi FE
- [ ] Jangan pernah men-set header `'Content-Type': 'multipart/form-data'` secara manual pada `fetch` ketika mengirim `FormData`.
- [ ] Validasi ukuran file di sisi klien sebelum kirim: maks **10 MB** untuk gambar (JPEG/PNG/WEBP, tanpa SVG), maks **15 MB/file** (maks. 10 file) untuk diagram S4/S6, dan maks **100 MB** untuk dokumen Section 10 serta berkas SolDes.
- [ ] Gunakan helper `getPublicMediaUrl()` untuk menampilkan `image_url` / `preview_url`, dan gunakan endpoint `/documents/:docId/download` untuk dokumen Section 10.
