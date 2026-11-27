# PSEE Implementation Plan — TASK-0204: Project Workspace Dashboard

**Task ID:** TASK-0204  
**Title:** Project Workspace Dashboard  
**Status:** PLANNED  
**Priority:** High  
**Dependencies:** TASK-0202, TASK-0203  
**Preconditions:** TASK-0202 (Backend Multi-Project) dan TASK-0203 (React Foundation) telah selesai.  

---

## 1. Objective

Mengimplementasikan antarmuka kerja multi-project (Project Selector, Project List, Add Project modal, Task Submission, dan Task Monitor) di atas komponen React dan React Context yang telah disiapkan pada TASK-0203.

---

## 2. Scope & Non-Goals

- **Scope:**
  - Komponen `ProjectSelector` pada sidebar/header dengan indikator status proyek aktif.
  - Komponen `AddProjectModal` untuk pendaftaran direktori lokal baru dengan validasi input.
  - Re-implementasi formulir `TaskSubmission` (prompt, model selector, sensitivity selection) dengan pengikatan ke proyek aktif.
  - Re-implementasi `TaskMonitor` (real-time/polling task status, logs, checkpoint info, cancellation).
  - Tampilan visual status proyek (termasuk status `ACTIVE`, `UNAVAILABLE`, dan `MISSING`).
  - Penanganan tampilan task lama yang belum memiliki `project_id`.
- **Non-Goals:**
  - Pengubahan endpoint API backend (API sudah disediakan pada TASK-0202).
  - Cutover permanen menggantikan vanilla JS sebagai default root (dijalankan di TASK-0205).

---

## 3. Approved Architecture Decisions (U-02 Integration)

- **State Management via Context & Hooks:**
  - `useProject()` hook: mengakses daftar proyek, proyek yang dipilih saat ini, dan status ketersediaan filesystem.
  - `useTask()` hook: mengelola pengiriman task baru, polling status, filter task berdasarkan `project_id`, dan aksi pembatalan (`cancelTask`).
  - Tidak menggunakan external store library (Zustand/Redux).

---

## 4. Referenced Files

- `frontend/react/context/ProjectContext.tsx` (Context provider untuk proyek)
- `frontend/react/context/TaskContext.tsx` (Context provider untuk task)
- `frontend/react/components/ProjectSelector.tsx` (Komponen pemilihan & status proyek)
- `frontend/react/components/AddProjectModal.tsx` (Modal registrasi direktori lokal)
- `frontend/react/components/TaskSubmission.tsx` (Formulir pengajuan task)
- `frontend/react/components/TaskMonitor.tsx` (Monitoring status & logs task)
- `frontend/src/api-client.ts` (Klien komunikasi API backend)

---

## 5. Implementation Steps

1. **Integrasi Client API Multi-Project:**
   - Perbarui atau bungkus `api-client.ts` untuk memanggil `GET /api/projects` dan `POST /api/projects`.
2. **Implementasi `ProjectSelector` & `AddProjectModal`:**
   - Dropdown pemilihan proyek aktif di sidebar dengan indikator visual ketersediaan proyek.
   - Modal pendaftaran direktori dengan validasi path absolut.
3. **Penanganan Proyek Tidak Dapat Diakses / Unavailable di UI:**
   - Jika backend mengembalikan status proyek `UNAVAILABLE` (misal direktori fisik dihapus atau dipindahkan):
     - Tampilkan badge peringatan merah/oranye ("Directory Unavailable").
     - Nonaktifkan tombol submit task baru pada proyek tersebut dengan tooltip informatif.
     - Berikan opsi untuk menghapus atau memperbarui path proyek.
4. **Penanganan Task Lama (Legacy Tasks):**
   - Sediakan opsi filter proyek: "All Projects" dan "Unassigned Tasks" agar task lama yang tidak memiliki `project_id` tetap dapat dipantau dan diinspeksi.
5. **Re-implementasi Task Submission & Monitor:**
   - Menghubungkan input task ke `project_id` yang sedang aktif.
   - Visualisasi logs, status eksekusi, checkpoint recovery, dan tombol pembatalan task dengan aksen visual Amber Glow.
6. **Component & Interaction Testing:**
   - Uji pergantian proyek, penolakan submit saat proyek offline, dan rendering daftar task dengan Vitest.

---

## 6. Acceptance Criteria (Mandatory Clarifications)

1. **Project Switching & Filter:** Pengguna dapat beralih antar proyek dengan mulus; daftar task pada Task Monitor terfilter sesuai proyek yang dipilih atau menampilkan seluruh task saat opsi "All" dipilih.
2. **Penanganan Task Lama di UI:** Task yang tersimpan sebelum fitur multi-project diperkenalkan tetap muncul di antarmuka (misalnya di bawah kategori "Unassigned Tasks" atau filter global) tanpa menyebabkan error rendering.
3. **UI Graceful Degradation saat Proyek Tidak Dapat Diakses:**
   - Ketika direktori proyek yang dipilih di disk dihapus atau dipindahkan, UI menampilkan status `UNAVAILABLE` secara jelas.
   - Form submission task pada proyek tersebut otomatis di-disable agar pengguna tidak mengirim task ke direktori yang tidak valid.
4. **Kepatuhan Keputusan U-02:** Komponen murni memanfaatkan React Context dan custom hooks untuk seluruh sinkronisasi state.
5. **Pencegahan XSS & Sanitasi Error:** Seluruh output log dan pesan error yang ditampilkan ke antarmuka disanitasi secara aman.

---

## 7. Rollback Plan

Jika komponen React mengalami error fatal pada saat eksekusi, antarmuka vanilla JS di `frontend/index.html` tetap siap digunakan sebagai fallback tanpa gangguan.
