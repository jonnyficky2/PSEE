# PSEE Implementation Plan — TASK-0202: Multi-Project Backend Foundation

**Task ID:** TASK-0202  
**Title:** Multi-Project Backend Foundation  
**Status:** PLANNED  
**Priority:** High  
**Dependencies:** TASK-0201  
**Preconditions:** TASK-0201 selesai dan diverifikasi oleh operator.  

---

## 1. Objective

Membangun fondasi multi-project pada backend PSEE agar sistem dapat mengelola, mendaftarkan, mengisolasi, dan memvalidasi workspace proyek lokal secara aman melalui API dan registry service.

---

## 2. Scope & Non-Goals

- **Scope:**
  - Penambahan tabel `projects` ke DDL deterministik `src/db/database.ts` dan schema Drizzle `src/db/schema.ts`.
  - Penambahan kolom `project_id` (nullable untuk backward compatibility) pada tabel `tasks`.
  - Service `ProjectRegistryService` untuk pendaftaran, listing, validasi path, dan monitoring status proyek.
  - Endpoint REST API: `GET /api/projects` dan `POST /api/projects` pada `src/api/http-server.ts`.
  - Pengamanan API lokal terhadap DNS rebinding, origin tidak dipercaya, dan CSRF.
  - Validasi filesystem berbasis canonical path, deteksi symlink berbahaya, dan penanganan proyek yang hilang/dipindahkan.
- **Non-Goals:**
  - Auto-discovery folder proyek secara rekursif di disk pengguna (pendaftaran dilakukan eksplisit).
  - Pembuatan UI Project Selector (dikerjakan pada TASK-0204).

---

## 3. Approved Architecture & Design Decisions

- **DDL & Schema Integration (U-01 Alignment):**
  - DDL deterministik di `src/db/database.ts` diperbarui dengan `CREATE TABLE IF NOT EXISTS projects ...`.
  - Schema Drizzle `src/db/schema.ts` menyertakan definisi tabel `projects` dan relasi ke `tasks`.
- **Legacy Tasks Compatibility:**
  - Kolom `project_id` pada tabel `tasks` bersifat `NULLABLE` (dengan relasi `REFERENCES projects(id) ON DELETE SET NULL`).
  - Query dan task lama yang tidak memiliki `project_id` tetap valid dan dapat di-query tanpa error. Proyek default konseptual (`default` / unassigned) disediakan untuk pengelompokan task lama.

---

## 4. Referenced Files

- `src/db/database.ts` (Penambahan DDL `projects` dan kolom `tasks.project_id`)
- `src/db/schema.ts` (Definisi Drizzle schema `projects` & relasi `tasks`)
- `src/services/project-registry.service.ts` (File baru: Registry & validasi filesystem)
- `src/api/http-server.ts` (Penyediaan endpoint API baru & proteksi DNS rebinding/CSRF)
- `src/orchestration/orchestration.service.ts` (Integrasi validasi project saat eksekusi task)
- `test/project-registry.test.ts` (File baru: Unit & integration test multi-project)

---

## 5. Implementation Steps

1. **Skema Database Multi-Project:**
   - Tabel `projects`:
     - `id` (TEXT PRIMARY KEY)
     - `name` (TEXT NOT NULL)
     - `canonical_path` (TEXT UNIQUE NOT NULL)
     - `status` (TEXT CHECK(status IN ('ACTIVE', 'UNAVAILABLE', 'ARCHIVED')) NOT NULL DEFAULT 'ACTIVE')
     - `created_at` (TEXT NOT NULL DEFAULT (datetime('now')))
     - `updated_at` (TEXT NOT NULL DEFAULT (datetime('now')))
   - Kolom `project_id` pada tabel `tasks`:
     - Ditambahkan secara aman: `ALTER TABLE tasks ADD COLUMN project_id TEXT REFERENCES projects(id) ON DELETE SET NULL;` (diperiksa idempotensinya via DDL).
2. **Implementasi `ProjectRegistryService`:**
   - Metode `registerProject({ name, path })`:
     - Validasi keberadaan folder dengan `fs.existsSync`.
     - Resolusi canonical path menggunakan `fs.realpathSync` dan `path.resolve`.
     - Validasi tipe: memastikan target adalah direktori (`stat.isDirectory()`).
     - Deteksi symlink traversal: memastikan target bukan tautan siklik atau tautan ke luar scope yang tidak diizinkan.
   - Metode `verifyProjectAccess(projectId)`:
     - Memeriksa apakah direktori proyek masih ada dan dapat diakses (read/write).
     - Jika folder dihapus/dipindahkan/tidak memiliki izin, ubah status proyek menjadi `UNAVAILABLE` secara otomatis dan lempar error yang tersanitasi.
   - Metode `listProjects()` dan `getProjectById(id)`.
3. **Penyediaan HTTP API & Keamanan Jaringan Lokal:**
   - `GET /api/projects` — Mengembalikan daftar proyek beserta status ketersediaannya.
   - `POST /api/projects` — Mendaftarkan direktori proyek baru.
   - **DNS Rebinding & Host Validation:** Tolak request jika header `Host` bukan `localhost`, `127.0.0.1`, atau host terdaftar.
   - **CSRF & Origin Protection:** Periksa header `Origin` / `Sec-Fetch-Site` pada request mutasi (`POST`), tolak origin tidak dikenal.
4. **Pengujian Komprehensif (`test/project-registry.test.ts`):**
   - Uji registrasi valid dengan canonical path.
   - Uji penolakan path traversal (`../../../etc/passwd`).
   - Uji penolakan file biasa (bukan direktori).
   - Uji penanganan direktori proyek yang dihapus setelah registrasi.
   - Uji backward compatibility task lama tanpa `project_id`.

---

## 6. Acceptance Criteria (Mandatory Clarifications)

1. **Handling Task Lama:** Task yang sudah ada di database tanpa `project_id` tetap dapat diakses via `GET /api/tasks`, tetap dapat dieksekusi/diresume, dan tidak melanggar foreign key constraint.
2. **Validasi Filesystem Canonical Path:** Setiap path yang didaftarkan dinormalisasi ke format absolut kanonikal (`realpathSync`). Path relatif atau path dengan alias symlink disimpan dalam bentuk canonical path sebenarnya.
3. **Proteksi Path Traversal & Symlink:** Upaya mendaftarkan path dengan traversal karakter (`..`) atau symlink yang mengarah ke area terlarang sistem operasi ditolak dengan kode status 400 dan pesan error aman.
4. **Penanganan Proyek Tidak Dapat Diakses:** Jika direktori proyek di disk dihapus atau dipindahkan:
   - Registry mengklasifikasikan status proyek sebagai `UNAVAILABLE`.
   - API mengembalikan pesan yang jelas dan tersanitasi tanpa crash atau unhandled exception.
   - Eksekusi task baru pada proyek tersebut diblokir dengan aman.
5. **Keamanan API Lokal:**
   - Endpoint memvalidasi header `Host`; upaya akses dengan Host header asing (DNS rebinding attack) ditolak dengan 403 Forbidden.
   - Request mutasi dari origin web tidak terpercaya diblokir (CSRF protection).

---

## 7. Rollback Plan

Jika terjadi masalah pada layer multi-project, kembalikan rute di `http-server.ts` dan isolasi `ProjectRegistryService`. Kolom `project_id` pada tabel `tasks` bersifat nullable sehingga sistem lama dapat beroperasi tanpa perubahan logika task.
