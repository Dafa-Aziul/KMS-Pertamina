# Flow 07 · Penugasan User & Hierarki Scoping Resource

## 1. Tujuan & Aktor
Menjelaskan bagaimana KMS membatasi proyek dan aplikasi yang bisa dilihat/diakses oleh setiap role (**4-Tier Hierarchy + Assignment-Driven Scoping**), serta 2 jalur untuk menugaskan user ke proyek/aplikasi:
1. **Dari halaman Manajemen User** oleh Admin (`POST /users/:userId/projects` & `POST /users/:userId/applications`).
2. **Dari halaman Detail Proyek / Aplikasi** oleh Team Leader / PIC / Manager (`POST /projects/:projectId/users` & `POST /applications/:appId/users`).

## 2. Aturan Scoping 4-Tier + Assignment-Driven

Backend (`ResourceScopeHelper` & `requireResourceAccess`) menerapkan aturan visibilitas berikut secara otomatis:

| Role / Level | Proyek yang Terlihat (`GET /projects`) | Aplikasi yang Terlihat (`GET /applications`) |
|---|---|---|
| `ROLE_SUPER_ADMIN` & `ROLE_VP` | **Semua proyek** lintas divisi | **Semua aplikasi** lintas divisi |
| `ROLE_MANAGER` | Semua proyek di **divisinya sendiri** (`function_id === user.functionId`) | Semua aplikasi di bawah proyek **divisinya sendiri** |
| `ROLE_TEAM_LEADER` | Proyek di mana ia menjadi `team_leader_id`, ditugaskan di `user_projects`, **atau** punya aplikasi yang menugaskan dirinya | Semua aplikasi di dalam proyek yang ia pimpin/ditugaskan, atau aplikasi yang menugaskan dirinya |
| `ROLE_PIC` & Role Custom (`ROLE_INTERN`, dll.) | Proyek induk dari aplikasi tempat ia menjadi `pic_id` atau anggota `user_applications` (**otomatis terlihat!**), serta proyek di `user_projects` | Hanya aplikasi tempat ia menjadi `pic_id`, anggota `user_applications`, atau proyek induknya menugaskan dirinya di `user_projects` |

> [!IMPORTANT]
> **Visibilitas Proyek Induk Otomatis (Assignment-Driven):**
> Jika seorang `ROLE_INTERN` (Anak Magang) hanya ditugaskan ke **Aplikasi X** (`user_applications`), ia **otomatis bisa melihat Proyek Induk dari Aplikasi X** di `GET /projects` dan `GET /projects/:projectId`. Namun di dalam halaman detail proyek tersebut, daftar aplikasi yang dikembalikan untuknya **hanya Aplikasi X** (aplikasi lain di proyek yang sama tetap disembunyikan!).

## 3. Diagram Alur Penugasan Dua Arah

```mermaid
sequenceDiagram
    actor TL as PIC / Team Leader / Admin
    participant FE as Frontend
    participant API as KMS Backend
    participant SSE as Target User (SSE)

    alt Jalur 1: Dari Halaman Detail Aplikasi (Tambah/Hapus Anggota)
        TL->>FE: Pilih user dari dropdown GET /users/options
        FE->>API: POST /api/v1/applications/:appId/users { user_ids: [...] }
        API->>API: Simpan ke tabel user_applications
        API-->>SSE: Push notifikasi APPLICATION_ASSIGNED
        API-->>FE: 200 OK (daftar members terbaru)
    else Jalur 2: Dari Halaman Edit User (Sinkronisasi Penuh)
        TL->>FE: Checklist daftar aplikasi untuk user
        FE->>API: POST /api/v1/users/:userId/applications { application_ids: [...] }
        API->>API: Replace user_applications milik user tersebut
        API-->>SSE: Push notifikasi APPLICATION_ASSIGNED (untuk app yang baru ditambah)
        API-->>FE: 200 OK (daftar aplikasi user terbaru)
    end
```

## 4. Perbandingan Endpoint Penugasan (Jangan Tertukar!)

| Endpoint | Sifat Operasi | Permission | Kapan Dipakai di UI |
|---|---|---|---|
| [`POST /projects/:projectId/users`](../endpoints/projects.md) | **Additive** (`skipDuplicates`) — menambah user ke proyek tanpa menghapus anggota lain | `PROJECT_ASSIGN_USER` + akses proyek | Modal *"Tambah Anggota Proyek"* di halaman Detail Proyek |
| [`DELETE /projects/:projectId/users/:userId`](../endpoints/projects.md) | Hapus 1 anggota dari proyek | `PROJECT_ASSIGN_USER` + akses proyek | Tombol hapus di samping nama anggota proyek |
| [`POST /applications/:appId/users`](../endpoints/applications.md) | **Additive** (`skipDuplicates`) — menambah user ke aplikasi | `APPLICATION_ASSIGN_USER` + akses aplikasi | Modal *"Tambah Anggota Tim / Intern"* di halaman Detail Aplikasi |
| [`DELETE /applications/:appId/users/:userId`](../endpoints/applications.md) | Hapus 1 anggota dari aplikasi (PIC utama tidak bisa dihapus dengan endpoint ini) | `APPLICATION_ASSIGN_USER` + akses aplikasi | Tombol hapus di samping nama anggota aplikasi |
| [`POST /users/:userId/projects`](../endpoints/users.md#post-usersuseridprojects--sinkronisasi-penugasan-proyek) | **Replace penuh** — mengganti seluruh daftar proyek milik user | `USER_UPDATE` | Tab *"Assigned Projects"* di halaman Edit User (Admin) |
| [`POST /users/:userId/applications`](../endpoints/users.md#post-usersuseridapplications--sinkronisasi-penugasan-aplikasi) | **Replace penuh** — mengganti seluruh daftar aplikasi milik user | `USER_UPDATE` | Tab *"Assigned Applications"* di halaman Edit User (Admin) |

## 5. Skenario Error & Edge Case di UI

- **Menghapus PIC dari Daftar Anggota Aplikasi (`400 CANNOT_REMOVE_PIC`)**:
  - Saat aplikasi dibuat (`POST /applications`) atau PIC-nya diganti (`PUT /applications/:appId`), `pic_id` otomatis dimasukkan ke tabel `user_applications`.
  - Jika user mencoba menghapus anggota yang saat ini menjabat sebagai `pic_id` lewat `DELETE /applications/:appId/users/:userId`, backend menolak dengan `400 CANNOT_REMOVE_PIC`.
  - **Solusi UI:** Di daftar anggota aplikasi, beri badge **"PIC Lead"** pada user yang `id === app.pic.id` dan **sembunyikan tombol Remove/Unassign** pada baris tersebut (arahkan untuk mengganti PIC via Edit Application terlebih dahulu).

## 6. Contoh Kode (`fetch`)

```ts
// 1. Ambil kandidat user untuk dropdown penugasan
const options = await api('/users/options', {
  query: { search: 'rina', function_id: currentProject.function_id }
});

// 2. Tambahkan user ke aplikasi (Additive)
await api(`/applications/${appId}/users`, {
  method: 'POST',
  body: { user_ids: [selectedUserId] }
});

// 3. Hapus anggota dari aplikasi (selain PIC)
await api(`/applications/${appId}/users/${memberUserId}`, {
  method: 'DELETE'
});
```

## 7. Checklist Implementasi FE
- [ ] Gunakan `GET /users/options` untuk dropdown pilih user (tidak butuh `USER_VIEW`).
- [ ] Sembunyikan tombol *Remove Member* pada anggota yang merupakan `pic_id` aplikasi.
- [ ] Saat memanggil `POST /users/:userId/projects` atau `/applications`, kirim **seluruh array ID yang dicentang** karena sifatnya replace.
