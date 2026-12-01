# Flow 07 · Penugasan User, Contextual PIC, & Hierarki Scoping Resource

## 1. Tujuan & Aktor
Menjelaskan bagaimana KMS membatasi proyek dan aplikasi yang bisa dilihat/diakses oleh setiap role (**4-Tier Hierarchy + Assignment-Driven Scoping**), bagaimana **Contextual PIC (`app.pic_id`)** bekerja secara dinamis per aplikasi via objek `user_access`, serta 2 jalur untuk menugaskan anggota tim ke aplikasi:
1. **Dari halaman Manajemen User** oleh Admin (`POST /users/:userId/applications` atau `PUT /users/:userId`).
2. **Dari halaman Detail Aplikasi** oleh PIC Aplikasi / PIC Project / Manager (`POST /applications/:appId/users` & `DELETE /applications/:appId/users/:userId`).

> [!NOTE]
> **Tidak Ada Penugasan Anggota di Level Proyek (`user_projects` Dihapus):**
> Di level **Project**, sistem hanya menyimpan 3 pimpinan struktural (`pic_project_id`, `manager_id`, `vp_id`). Penugasan anggota tim teknis (developer / intern) dilakukan **murni per Aplikasi** (`user_applications`).

## 2. Aturan Scoping 4-Tier + Assignment-Driven

Backend (`ResourceScopeHelper` & `requireResourceAccess`) menerapkan aturan visibilitas berikut secara otomatis:

| Role / Level | Proyek yang Terlihat (`GET /projects`) | Aplikasi yang Terlihat (`GET /applications`) |
|---|---|---|
| `ROLE_SUPER_ADMIN` & `ROLE_VP` | **Semua proyek** lintas divisi | **Semua aplikasi** lintas divisi |
| `ROLE_MANAGER` | Semua proyek di **divisinya sendiri** (`function_id === user.functionId`) | Semua aplikasi di bawah proyek **divisinya sendiri** |
| `ROLE_PIC_PROJECT` | Proyek di mana ia menjadi `pic_project_id`, **atau** punya aplikasi yang menugaskan dirinya | Semua aplikasi di dalam proyek yang ia pimpin (`pic_project_id`), atau aplikasi yang menugaskan dirinya |
| `ROLE_DEVELOPER` & Role Custom (`ROLE_INTERN`, dll.) | Proyek induk dari aplikasi tempat ia menjadi `pic_id` atau anggota `user_applications` (**otomatis terlihat!**) | Hanya aplikasi tempat ia menjadi `pic_id` atau anggota `user_applications` |

> [!IMPORTANT]
> **1. Visibilitas Proyek Induk Otomatis (Assignment-Driven):**
> Jika seorang `ROLE_INTERN` (Anak Magang) atau `ROLE_DEVELOPER` hanya ditugaskan ke **Aplikasi X** (`user_applications`), ia **otomatis bisa melihat Proyek Induk dari Aplikasi X** di `GET /projects` dan `GET /projects/:projectId`. Namun di dalam halaman detail proyek tersebut, daftar aplikasi yang dikembalikan untuknya **hanya Aplikasi X** (aplikasi lain di proyek yang sama tetap disembunyikan!).
>
> **2. Contextual PIC vs Member per Aplikasi (`app.user_access`):**
> **PIC bukanlah role statis di akun user**, melainkan penunjukan kontekstual per aplikasi (`applications.pic_id`). Seorang `ROLE_DEVELOPER` yang ditunjuk sebagai `pic_id` di **Aplikasi A** otomatis menerima wewenang penuh PIC di Aplikasi A (`can_submit_version: true`, `can_create_version: true`, `can_delete_version: true`, `can_manage_members: true`, `can_update_application: true`). Di **Aplikasi B** tempat ia hanya menjadi anggota biasa (`user_applications`), ia berstatus `MEMBER` (dapat mengedit section dokumentasi sesuai permission role-nya dan **mengajukan review** via `can_submit_version: true`, tetapi tidak bisa tambah/hapus versi, ubah metadata aplikasi, atau kelola anggota). Gunakan objek `app.user_access` dari response API aplikasi untuk menampilkan/menyembunyikan tombol di UI!
>
> **3. Isolasi Ketat Divisi di Bawah VP:**
> `ROLE_MANAGER` terkunci penuh ke divisinya (`function_id === user.functionId`) baik pada detail maupun query list `GET /projects?function_id=...` (filter digabung dengan `AND` sehingga parameter `function_id` tidak bisa menimpa batas divisi). Semua role di bawah `ROLE_VP` juga dilarang membuat atau memindahkan proyek ke `function_id` divisi lain.

## 3. Diagram Alur Penugasan Dua Arah

```mermaid
sequenceDiagram
    actor TL as PIC Aplikasi / PIC Project / Admin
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

| Endpoint | Sifat Operasi | Permission / Wewenang | Kapan Dipakai di UI |
|---|---|---|---|
| [`POST /applications/:appId/users`](../endpoints/applications.md) | **Additive** (`skipDuplicates`) — menambah user ke aplikasi | `APPLICATION_ASSIGN_USER` atau **PIC Kontekstual (`app.pic_id`)** | Modal *"Tambah Anggota Tim / Intern"* di halaman Detail Aplikasi |
| [`DELETE /applications/:appId/users/:userId`](../endpoints/applications.md) | Hapus 1 anggota dari aplikasi (PIC utama tidak bisa dihapus dengan endpoint ini) | `APPLICATION_ASSIGN_USER` atau **PIC Kontekstual (`app.pic_id`)** | Tombol hapus di samping nama anggota aplikasi |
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
- [ ] Gunakan objek `app.user_access` (`can_manage_members`, `can_submit_version`, `can_create_version`, dll.) untuk menentukan tombol aksi di halaman Detail Aplikasi.
- [ ] Sembunyikan tombol *Remove Member* pada anggota yang merupakan `pic_id` aplikasi.
- [ ] Saat memanggil `POST /users/:userId/applications`, kirim **seluruh array ID yang dicentang** karena sifatnya replace.
