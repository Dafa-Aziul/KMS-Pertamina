# Endpoints · Virtual Mindmap (`/api/v1/applications/:appId/mindmap`)

Modul diagram visual pohon keterkaitan sistem (**Virtual Mindmap**). Fitur ini **tidak memiliki tabel fisik di database**, melainkan diagregasi secara *on-the-fly* dari 4 tabel seksi dokumentasi versi aktif:
1. **Users / Roles** (`application_roles`)
2. **Features** (`application_features` + `flows` + `screens` + relasi role)
3. **Technology** (`application_technology_stack`, otomatis dikelompokkan per kategori)
4. **Documents** (`application_documents` beserta sidik jari `file_hash`)

Tersedia dalam 2 rute URL:
1. `GET /applications/:appId/mindmap` (otomatis mengambil versi aktif `is_active: true`, atau fallback ke versi terbaru jika belum ada yang publish).
2. `GET /applications/:appId/versions/:versionId/mindmap` (melihat visualisasi mindmap dari versi spesifik tertentu).

## Ringkasan Endpoint

| Method | Path | Guard / Permission | Fungsi |
|---|---|---|---|
| `GET` | `/applications/:appId/mindmap` | `authGuard` · `APPLICATION_VIEW` · `requireResourceAccess('application')` | Mindmap dari versi aktif aplikasi |
| `GET` | `/applications/:appId/versions/:versionId/mindmap` | `authGuard` · `APPLICATION_VIEW` · `requireResourceAccess('application')` | Mindmap dari versi spesifik tertentu |

---

### `GET /applications/:appId/mindmap` — Agregasi Virtual Mindmap

- **Tujuan:** Menghasilkan struktur node graph JSON untuk dirender ke library visualisasi pohon mindmap (misal React Flow, D3.js, GoJS, atau Mermaid).
- **Auth/Guard:** `authGuard` · permission `APPLICATION_VIEW` · `requireResourceAccess('application')`

#### Contoh Response Sukses (`200 OK`)

```json
{
  "success": true,
  "message": "Virtual Mindmap aplikasi berhasil diagregasi.",
  "data": {
    "root": {
      "application_id": "cccccccc-dddd-eeee-ffff-000000000000",
      "application_name": "KMS Enterprise Portal",
      "application_type": "WEB_APPLICATION",
      "development_status": "PRODUCTION",
      "image_url": "/storage/public/applications/cccccccc-dddd-eeee-ffff-000000000000/icon/logo.png",
      "project_id": "77777777-8888-9999-aaaa-bbbbbbbbbbbb",
      "project_name": "Core ERP Modernization",
      "division": "IT Digital & Enterprise Architecture",
      "version": {
        "id": "v1111111-2222-3333-4444-555555555555",
        "version_number": "1.0.0",
        "status": "PUBLISHED",
        "is_active": true
      }
    },
    "branches": {
      "users": [
        {
          "id": "ar-1",
          "name": "Application Admin",
          "access_level": "Full Access",
          "description": "Mengelola master data di dalam aplikasi"
        },
        {
          "id": "ar-2",
          "name": "Auditor",
          "access_level": "Read Only",
          "description": "Melihat laporan audit"
        }
      ],
      "features": [
        {
          "id": "ft-1",
          "name": "Single Sign-On Integration",
          "description": "Autentikasi terintegrasi AD",
          "allowed_roles": [
            {
              "id": "ar-1",
              "name": "Application Admin"
            }
          ],
          "flows": [
            {
              "id": "fl-1",
              "flow_name": "SSO Sequence",
              "flow_type": "SEQUENCE_DIAGRAM",
              "preview_url": "/storage/public/applications/.../flows/seq.png",
              "source_url": "https://figma.com/..."
            }
          ],
          "screens": [
            {
              "id": "sc-1",
              "screen_name": "Login Screen",
              "image_url": "/storage/public/applications/.../screens/login.png",
              "description": "Mockup layar login SSO"
            }
          ]
        }
      ],
      "technology": [
        {
          "category": "Backend",
          "items": [
            { "id": "t-1", "name": "Node.js (Express)", "value": "v20 LTS" },
            { "id": "t-2", "name": "Prisma ORM", "value": "v5.x" }
          ]
        },
        {
          "category": "Database",
          "items": [
            { "id": "t-3", "name": "MySQL", "value": "8.0" }
          ]
        }
      ],
      "documents": [
        {
          "id": "doc-1",
          "name": "Functional Specification Document (FSD)",
          "category": "FSD",
          "version_number": "1.0.0",
          "file_name": "FSD_KMS_v1.0.pdf",
          "file_extension": "pdf",
          "file_size": 2458120,
          "file_hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        }
      ]
    }
  }
}
```

#### Catatan Frontend
- Node pusat (root) adalah metadata aplikasi & versi. Keempat cabang utama (`users`, `features`, `technology`, `documents`) terpancar dari node pusat.
- Pada cabang **features**, relasi role ditampilkan melalui `allowed_roles` (yang mereferensikan item di cabang `users`).
- Gambar preview flow dan screen dapat langsung dirender menggunakan helper `getPublicMediaUrl(item.preview_url || item.image_url)`.
