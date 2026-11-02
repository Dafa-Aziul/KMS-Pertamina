# Endpoints · Global Omnibox Search (`/api/v1/search`)

Modul pencarian global konkuren lintas 4 entitas (**Applications**, **Projects**, **Features**, **Documents**) yang otomatis di-scope berdasarkan hak akses pengguna (`ResourceScopeHelper`). Cocok untuk komponen Omnibox / Search Modal (`Cmd+K` / `Ctrl+K`) di navbar. Lihat panduan alur integrasi di [flows/11-search-mindmap-dashboard.md](../flows/11-search-mindmap-dashboard.md).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/search` | `authGuard` | Pencarian instan concurrent lintas 4 entitas dengan grouping kategori |

---

### `GET /search` — Omnibox Global Search

- **Tujuan:** Mencari data secara bersamaan di tabel aplikasi, proyek, fitur, dan dokumen yang berhak diakses user.
  - Untuk **Features** dan **Documents**, pencarian difilter hanya pada **versi aktif (`is_active: true`)** atau versi draft terbaru jika aplikasi belum pernah dipublikasikan.
- **Auth/Guard:** `authGuard` (ter-scope otomatis).

#### Query Parameters

| Nama | Tipe | Wajib? | Aturan / Default |
|---|---|---|---|
| `q` atau `search` | `string` | Tidak | Kata kunci pencarian (di-`trim()`). Jika kosong, mengembalikan hasil kosong dengan `total_matches: 0` |
| `limit` | `number` | Tidak | Batas hasil **per kategori** (min: `1`, maks: `20`, default: `5`) |

#### Contoh Request
```http
GET /api/v1/search?q=portal&limit=5
```

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Pencarian global berhasil dieksekusi.",
  "data": {
    "query": "portal",
    "limit_per_category": 5,
    "total_matches": 4,
    "results": {
      "applications": [
        {
          "id": "cccccccc-dddd-eeee-ffff-000000000000",
          "application_name": "KMS Enterprise Portal",
          "application_type": "WEB_APPLICATION",
          "development_status": "PRODUCTION",
          "description": "Platform dokumentasi arsitektur enterprise",
          "image_url": "/storage/public/applications/cccccccc-dddd-eeee-ffff-000000000000/icon/logo.png",
          "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
          "project_name": "Core ERP Modernization",
          "division": "IT Digital & Enterprise Architecture"
        }
      ],
      "projects": [
        {
          "id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
          "project_name": "Core ERP Modernization",
          "description": "Modernisasi modul portal keuangan dan logistik",
          "image_url": null,
          "function_id": "11111111-2222-3333-4444-555555555555",
          "division": "IT Digital & Enterprise Architecture"
        }
      ],
      "features": [
        {
          "id": "ft-1",
          "feature_name": "Portal Single Sign-On",
          "description": "Integrasi portal login terpadu",
          "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
          "application_name": "KMS Enterprise Portal",
          "version_id": "v1111111-2222-3333-4444-555555555555",
          "version_number": "1.0.0"
        }
      ],
      "documents": [
        {
          "id": "doc-1",
          "document_name": "User Guide Portal KMS",
          "category": "USER_GUIDE",
          "file_name": "manual_portal_v1.pdf",
          "file_extension": "pdf",
          "file_size": 1048576,
          "file_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
          "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
          "application_name": "KMS Enterprise Portal",
          "version_id": "v1111111-2222-3333-4444-555555555555",
          "version_number": "1.0.0"
        }
      ]
    }
  }
}
```

#### Catatan Frontend
- Pasang **debounce 300 ms** pada input omnibox sebelum mengirim request ke endpoint ini.
- Hasil pencarian sudah terkelompok rapi dalam 4 array (`applications`, `projects`, `features`, `documents`), sehingga frontend bisa langsung merender section autocomplete/list navigasi.
