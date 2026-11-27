# PSEE Implementation Roadmap — Phase 2

**Status:** APPROVED FOR IMPLEMENTATION PREPARATION  
**Scope:** TASK-0201 through TASK-0205  
**Last Reviewed:** 2026-11-26  

---

## 1. Master Implementation Roadmap

| Phase | Task ID | Objective | Status | Priority | Dependencies |
|---|---|---|---|---|---|
| **Database** | [TASK-0201] | Drizzle ORM Foundation | PLANNED | High | None |
| **Backend** | [TASK-0202] | Multi-Project Backend Foundation | PLANNED | High | TASK-0201 |
| **Frontend** | [TASK-0203] | React Frontend Foundation | PLANNED | Medium | None |
| **UI/UX** | [TASK-0204] | Project Workspace Dashboard | PLANNED | High | TASK-0202, TASK-0203 |
| **Integrate** | [TASK-0205] | Integration & Verification | PLANNED | Critical | TASK-0201, TASK-0202, TASK-0203, TASK-0204 |

---

## 2. Dependency Graph

```mermaid
graph TD
    TASK_0201[TASK-0201: Drizzle Foundation] --> TASK_0202[TASK-0202: Multi-Project API]
    TASK_0202 --> TASK_0204[TASK-0204: Project Dashboard]
    TASK_0203[TASK-0203: React Foundation] --> TASK_0204
    TASK_0204 --> TASK_0205[TASK-0205: Integration & Verification]
    TASK_0201 -. Coexistence Check .-> TASK_0205
```

---

## 3. Approved Architecture & Strategy Decisions

- **U-01 (APPROVED): Deterministic DDL & Drizzle Schema Coexistence**
  - **Decision:** Pertahankan mekanisme DDL deterministik yang ada di `src/db/database.ts` untuk Phase 2.
  - **Drizzle Schema Alignment:** Schema Drizzle harus merefleksikan seluruh 16 tabel yang didefinisikan dalam DDL `database.ts` secara presisi 1:1.
  - **No Automatic Migration:** Drizzle Kit tidak boleh menjalankan migrasi otomatis terhadap database SQLite pengguna (`psee_state.sqlite`). Inisialisasi dan modifikasi skema tetap dikontrol oleh DDL deterministik di `src/db/database.ts`.

- **U-02 (APPROVED): Lightweight React State Management**
  - **Decision:** Gunakan React Context + hooks bawaan React untuk state management frontend.
  - **No Zustand:** Tidak menambahkan dependency Zustand atau state manager eksternal lain pada Phase 2 untuk menjaga bundle tetap ramping dan arsitektur tetap sederhana.

---

## 4. Mandatory Clarifications & Cross-Cutting Criteria

Phase 2 mencakup 8 kriteria wajib yang harus dipenuhi di seluruh task:

1. **Kompatibilitas 16 Tabel (TASK-0201):** Seluruh 16 tabel eksisting harus terpetakan lengkap ke schema Drizzle TypeScript tanpa penyimpangan tipe kolom, relasi, maupun batasan `CHECK`/`UNIQUE`.
2. **Integritas Data, FK, Transaksi, WAL, dan Rollback (TASK-0201, TASK-0202):** Penggunaan Drizzle tidak boleh membypass PRAGMA (`foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000`). Operasi multi-tabel wajib mendukung rollback transaksional atomik tanpa memicu lock.
3. **Penanganan Task Lama / Backward Compatibility (TASK-0202):** Penambahan kolom `project_id` pada tabel `tasks` harus `NULLABLE` (atau default ke proyek default) sehingga data task lama tetap valid dan API query eksisting tidak rusak.
4. **Validasi Filesystem Canonical Path (TASK-0202):** Registrasi dan akses path direktori proyek wajib divalidasi menggunakan canonical path (`fs.realpathSync` / `path.resolve`) dan memastikan direktori benar-benar eksis.
5. **Proteksi Path Traversal & Symlink (TASK-0202, TASK-0205):** Setiap operasi file dan workspace proyek harus memeriksa bahwa canonical path berada dalam boundary proyek yang diizinkan; tolak traversal (`../`) dan symlink liar ke luar direktori proyek.
6. **Penanganan Proyek Tidak Dapat Diakses (TASK-0202, TASK-0204):** Proyek yang dihapus dari disk, dipindahkan, atau kehilangan izin baca/tulis harus dideteksi secara graceful dengan status `UNAVAILABLE` / `MISSING`, menghasilkan error yang tersanitasi, dan mencegah eksekusi task pada direktori tersebut.
7. **Keamanan API Lokal (TASK-0202, TASK-0205):** Proteksi terhadap Host header spoofing / DNS rebinding (validasi `Host` harus localhost/127.0.0.1/domain terkonfigurasi), validasi CORS ketat, serta sanitasi payload/proteksi mutasi untuk mencegah CSRF dari origin tidak dipercaya.
8. **Kelangsungan Frontend Lama (TASK-0203, TASK-0204, TASK-0205):** Aplikasi vanilla JS (`frontend/index.html`, `frontend/src/app.ts`) tetap dipertahankan dan berfungsi penuh sebagai fallback sampai React bundle benar-benar siap dan diverifikasi pada TASK-0205.

---

## 5. Individual Task Plans (Summary)

### [TASK-0201] — Drizzle ORM Foundation
- **Objective:** Mengintegrasikan Drizzle ORM untuk type-safe database access berdampingan dengan `better-sqlite3` tanpa mengubah DDL deterministik.
- **Scope:** Definisi schema TypeScript Drizzle untuk seluruh 16 tabel, inisialisasi Drizzle client dengan instance `better-sqlite3` eksisting, pengujian CRUD dan rollback transaksi.
- **Dependencies:** None.
- **Status:** PLANNED (Approval pending for implementation start).

### [TASK-0202] — Multi-Project Backend Foundation
- **Objective:** Menyediakan backend registry dan API untuk isolasi workspace multi-proyek lokal.
- **Scope:** Tabel `projects`, service `ProjectRegistryService` dengan validasi canonical path & traversal check, endpoint `GET /api/projects`, `POST /api/projects`, penambahan `project_id` (nullable) pada tabel `tasks`.
- **Dependencies:** TASK-0201.
- **Status:** PLANNED.

### [TASK-0203] — React Frontend Foundation
- **Objective:** Menyusun struktur dasar frontend React menggunakan Vite, Tailwind CSS, shadcn/ui primitives, dan React Context.
- **Scope:** Toolchain Vite/React di `frontend/`, Amber Glow theme tokens, base components, dan setup test Vitest; tetap menjaga frontend vanilla JS aktif.
- **Dependencies:** None.
- **Status:** PLANNED.

### [TASK-0204] — Project Workspace Dashboard
- **Objective:** Mengimplementasikan Project Selector, Switcher, Task Submission, dan Task Monitor berbasis React Context + hooks.
- **Scope:** Komponen UI manajemen proyek, visualisasi status proyek (termasuk status `UNAVAILABLE`), integrasi dengan `api-client.ts`.
- **Dependencies:** TASK-0202, TASK-0203.
- **Status:** PLANNED.

### [TASK-0205] — Integration & Verification
- **Objective:** Pengujian integrasi menyeluruh, audit keamanan API lokal, verifikasi cutover static serving, dan uji regresi.
- **Scope:** Verifikasi fallback & cutover static serving, audit DNS rebinding & CORS, verifikasi seluruh 75+ test eksisting tetap green, manual UAT checklist.
- **Dependencies:** TASK-0201, TASK-0202, TASK-0203, TASK-0204.
- **Status:** PLANNED.

---

## 6. Execution Order & Operator Gate

1. **TASK-0201** (Database Foundation) — *Menunggu persetujuan operator untuk mulai.*
2. **TASK-0203** (Frontend Foundation) — *Mulai setelah TASK-0201 selesai atau saat diinstruksikan.*
3. **TASK-0202** (Multi-Project API & DB) — *Tergantung TASK-0201.*
4. **TASK-0204** (React Workspace UI) — *Tergantung TASK-0202 dan TASK-0203.*
5. **TASK-0205** (Final Integration & Verification) — *Tergantung seluruh task sebelumnya.*

> **PENTING:** Jangan memulai TASK-0202 sampai TASK-0205 secara otomatis. Setiap transisi task memerlukan verifikasi dan persetujuan operator.
