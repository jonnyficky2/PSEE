# PSEE — TASK-0204 Implementation Plan: Project Workspace Dashboard

## 1. Executive Summary

Dokumen ini berisi rencana implementasi TASK-0204 — Project Workspace Dashboard. Dashboard ini berfungsi sebagai antarmuka utama pengawasan proyek, pemantauan status eksekusi tugas, dan visualisasi aktivitas lingkungan PSEE. Rencana ini disusun secara ketat berdasarkan investigasi source code aktual (`VERIFIED`), batasan backend yang ada (`PARTIALLY VERIFIED`), dan ketersediaan data aktual (`NOT AVAILABLE`).

---

## 2. Existing Architecture & Verification Audit

### A. API Contracts Audit

| Route & Method | Status Verifikasi | Request Schema | Response Schema | HTTP Status | Evidence Reference |
|---|---|---|---|---|---|
| `GET /api/projects` | **VERIFIED** | None | `Array<ProjectRecord>` (`id`, `name`, `canonicalPath`, `status`, `createdAt`, `updatedAt`) | `200 OK` | `src/api/http-server.ts:60-63` |
| `POST /api/projects` | **VERIFIED** | `{ name: string, path: string }` | `ProjectRecord` | `201 Created`, `400 Bad Request` | `src/api/http-server.ts:64-72` |
| `GET /api/tasks?taskId={id}` | **VERIFIED** (Per Task ID saja) | Query Param: `taskId` (string) | `OrchestrationResult` (`taskId`, `executionId`, `correlationId`, `status`, `error?`) | `200 OK`, `400 Bad Request`, `404 Not Found` | `src/api/http-server.ts:93-98` |
| `POST /api/tasks` | **VERIFIED** | `{ taskId, projectId?, title, role, instructions, dataSensitivity?, createdBy? }` | `OrchestrationResult` | `202 Accepted`, `422 Unprocessable`, `503 Service Unavailable` | `src/api/http-server.ts:75-92` |
| `POST /api/tasks/:id/cancel` | **VERIFIED** | Path Param: `taskId` | `OrchestrationResult` | `202 Accepted`, `404 Not Found`, `409 Conflict` | `src/api/http-server.ts:99-103` |
| `GET /api/tasks?projectId={id}` | **NOT AVAILABLE** | Filter `projectId` belum didukung oleh HTTP handler backend | N/A | `400 Bad Request` (`taskId is required`) | `src/api/http-server.ts:95` |

*Catatan penting API:*
- `GET /api/tasks` saat ini **Wajib** menyertakan query parameter `taskId` (`src/api/http-server.ts:95`). Memanggil `GET /api/tasks` tanpa `taskId` atau dengan `projectId` akan mengembalikan HTTP `400 Bad Request` (`taskId is required`).
- Oleh karena itu, listing seluruh task per proyek pada Dashboard **TIDAK TERSEDIA (NOT AVAILABLE)** dari backend HTTP API saat ini. Dashboard akan menampilkan `Task Monitoring (Limited / Per-Task Search)` atau membutuhkan penambahan endpoint `GET /api/projects/:id/tasks` yang tercatat sebagai **REQUIRES APPROVAL**.

---

### B. Project Workspace Status Audit

Data status proyek dikelola oleh `ProjectRegistryService` (`src/services/project-registry.service.ts:106-126`):

1. **Database Registration Status:** Status tersimpan di SQLite (`ACTIVE`, `UNAVAILABLE`, `ARCHIVED`). (`src/db/schema.ts:10`, `VERIFIED`)
2. **Filesystem Accessibility:** Setiap pemanggilan `GET /api/projects` secara otomatis memverifikasi keberadaan direktori di filesystem via `existsSync(canonicalPath)` dan `statSync(canonicalPath).isDirectory()`. Status otomatis di-update ke `UNAVAILABLE` jika direktori tidak ditemukan/dihapus. (`src/services/project-registry.service.ts:111-118`, `VERIFIED`)
3. **Workspace Reference Validity:** Path proyek divalidasi dari traversal & symlink security saat registrasi via `resolveCanonicalPath`. (`src/services/project-registry.service.ts:36-67`, `VERIFIED`)
4. **Project Execution Readiness:** Belum ada check khusus kualifikasi git worktree readiness per proyek secara agregat. (`PARTIALLY VERIFIED`)

---

### C. Task Lifecycle and State Mapping Audit

Enum status task pada database (`src/db/schema.ts:141`) vs runtime orchestration (`src/orchestration/orchestration.service.ts:7`):

| State Backend / DB | Meaning | Valid UI Mapping | Evidence |
|---|---|---|---|
| `QUEUED` | Task terdaftar, menunggu eksekusi worktree/adapter. | Badge Status: `Pending` | `src/orchestration/orchestration.service.ts:65` |
| `RUNNING` | Adapter sedang mengeksekusi instruksi di worktree. | Badge Status: `Executing` (`Spinner`) | `src/orchestration/orchestration.service.ts:105` |
| `DONE` / `SUCCESS` | Task selesai dieksekusi dan checkpoint dibuat. | Badge Status: `Completed` (Success) | `src/orchestration/orchestration.service.ts:146` |
| `FAILED` | Eksekusi gagal (policy, registry, adapter, atau checkpoint error). | Badge Status: `Failed` (Error) | `src/orchestration/orchestration.service.ts:125` |
| `CANCELLED` / `INTERRUPTED` | Eksekusi dibatalkan oleh request operator. | Badge Status: `Cancelled` (Warning) | `src/orchestration/orchestration.service.ts:130` |

*Ketersediaan Real-Time Metrics:*
- Progress Bar (%): **NOT AVAILABLE** (Backend tidak menyediakan byte/step progress stream).
- Detailed Error Message: **VERIFIED** (Tersedia dalam payload `OrchestrationResult.error.message`).
- Task Priority & Description: **NOT AVAILABLE** via `GET /api/tasks?taskId=...` (Payload `OrchestrationResult` hanya mengembalikan `taskId`, `executionId`, `status`, dan `error`).

---

### D. Frontend Architecture & Design System Audit

1. **Routing Strategy:** Saat ini React app menggunakan Single Page View di `frontend/react/src/main.tsx` tanpa router library. (`VERIFIED`)
   - *Rekomendasi:* Menggunakan Internal State-based Tab Routing (`activeTab: 'overview' | 'projects' | 'tasks'`) di dalam component shell tanpa menambah dependency third-party (seperti `react-router`), untuk mematuhi **NO NEW DEPENDENCIES** rule.
2. **Context & State Management:** `ProjectContext` & `TaskContext` telah di-remediasi pada TASK-0203 (`VERIFIED`).
3. **Design Tokens:** `@theme` Tailwind v4 terkonfigurasi di `styles.css` (`#0D1117`, `#161B22`, `#252A30`, `#F59E0B`, `#FBBF24`, `#FF8A24`). (`VERIFIED`)

---

## 3. Information Architecture & Page Structure

Dashboard akan menggunakan layout **Application Shell** berskala fleksibel:

```text
+-----------------------------------------------------------------------------------+
| Top Navigation Bar: PSEE System Status | Active Project Context | Correlation ID  |
+-------------------+---------------------------------------------------------------+
| Sidebar Nav:      | Main Workspace Content Area                                   |
| - Overview        |                                                               |
| - Projects        | [ Project Summary Cards: Active / Unavailable / Archived ]    |
| - Task Status     | [ Project Selection & Detail View ]                           |
| - System Info     | [ Task Search & Execution Status Inspector ]                  |
+-------------------+---------------------------------------------------------------+
```

---

## 4. Proposed File-Level Implementation Plan

Seluruh komponen baru akan diletakkan di bawah `frontend/react/src/`:

1. `frontend/react/src/components/layout/DashboardShell.tsx` (**New**)
   - Container utama layout (Sidebar + Header + Content Area).
2. `frontend/react/src/components/layout/Sidebar.tsx` (**New**)
   - Navigasi menu samping dan list pemilih proyek aktif.
3. `frontend/react/src/components/layout/Header.tsx` (**New**)
   - Top bar penunjuk status koneksi API, indikator proyek aktif, dan logo PSEE.
4. `frontend/react/src/components/workspace/ProjectOverview.tsx` (**New**)
   - Ringkasan statistik proyek (Active, Unavailable, Total) dan daftar kartu proyek.
5. `frontend/react/src/components/workspace/TaskInspector.tsx` (**New**)
   - Panel pencarian dan verifikasi status tugas berdasarkan `taskId`.
6. `frontend/react/src/components/ui/StateViews.tsx` (**New**)
   - Komponen reusabel untuk Loading (`Spinner`), Error Banner (dengan tombol Retry), dan Empty State.
7. `frontend/react/src/main.tsx` (**Modify**)
   - Mengintegrasikan `DashboardShell` sebagai root component di dalam `ProjectProvider` dan `TaskProvider`.

---

## 5. Implementation Phases

### Phase 1: Application Shell & Design Tokens Integration
- **Objective:** Membangun layout `DashboardShell`, `Sidebar`, dan `Header` dengan token Dark Graphite & Amber Glow.
- **Expected Files:** `DashboardShell.tsx`, `Sidebar.tsx`, `Header.tsx`.
- **Verification:** `npm run build:react:types` & `npm run build`.

### Phase 2: Project Workspace Dashboard View
- **Objective:** Menampilkan kartu ringkasan proyek, status aksesibilitas filesystem (`ACTIVE` vs `UNAVAILABLE`), dan mekanisme seleksi proyek aktif.
- **Expected Files:** `ProjectOverview.tsx`, `ProjectContext.tsx` update jika diperlukan.
- **Verification:** Verify project selection state and empty states when 0 projects returned.

### Phase 3: Task Status Inspector View
- **Objective:** Menyediakan interface inspeksi tugas (`TaskInspector`) menggunakan `GET /api/tasks?taskId=...` dan trigger penanganan cancel/retry.
- **Expected Files:** `TaskInspector.tsx`, `StateViews.tsx`.
- **Verification:** Verification of loading, success, error, and empty search results.

---

## 6. Testing & Verification Strategy

1. **Typecheck Verification:** `npm run build:react:types` (menjamin tidak ada error TypeScript pada kode React baru).
2. **Build Verification:** `npm run build` (menjamin kompilasi backend, vanilla frontend, dan React frontend berhasil).
3. **Regression Testing:** `npm test` (memastikan 79/79 unit test backend & system tetap pass).
4. **Interactive State Verification:** Memastikan setiap komponen baru mengekspos state `Loading`, `Error`, dan `Empty` secara eksplisit tanpa mengasumsikan API selalu sukses.

---

## 7. Dependencies, Blockers, & Scope Boundaries

- **Blocker / Limitasi Backend:** Endpoint `GET /api/tasks` belum mendukung query `projectId` atau list seluruh task.
  - *Mitigasi Scope TASK-0204:* Dashboard pada TASK-0204 menyajikan **Task Status Inspector** (Lookup by Task ID) dan tidak menampilkan daftar task agregat per proyek sampai backend API diperbarui (**REQUIRES APPROVAL** untuk perubahan backend di masa depan).
- **Out of Scope untuk TASK-0204:**
  - Penambahan backend endpoint baru / database migration.
  - Model routing management / Provider configuration UI.
  - Progress bar berbasis persentase eksekusi (data stream belum ada).
  - Integrasi third-party router (`react-router-dom`).

---

## 8. Summary of Findings & Evidence References

- `GET /api/projects` — **VERIFIED** (`src/api/http-server.ts:60`)
- `POST /api/projects` — **VERIFIED** (`src/api/http-server.ts:64`)
- `GET /api/tasks?taskId={id}` — **VERIFIED** (`src/api/http-server.ts:93`)
- `GET /api/tasks?projectId={id}` — **NOT AVAILABLE** (`src/api/http-server.ts:95`)
- Drizzle SQLite Projects Schema — **VERIFIED** (`src/db/schema.ts:6-13`)
- React Context & Remediated Hooks — **VERIFIED** (`frontend/react/src/context/ProjectContext.tsx:20-49`)

---

## 9. Stop Condition Status

- `TASK-0204-IMPLEMENTATION-PLAN.md` telah diperbarui dengan bukti teknis dan verifikasi API lengkap.
- **TIDAK ADA** perubahan pada source code (`src/` atau `frontend/react/src/`).
- **TIDAK ADA** perubahan pada database, package.json, atau status task.
- Menunggu approval operator sebelum melanjutkan ke tahap implementasi.
