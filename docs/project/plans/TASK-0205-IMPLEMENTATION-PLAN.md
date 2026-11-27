# PSEE Implementation Plan — TASK-0205: Integration & Verification

**Task ID:** TASK-0205  
**Title:** Integration & Verification  
**Status:** PLANNED  
**Priority:** Critical  
**Dependencies:** TASK-0201, TASK-0202, TASK-0203, TASK-0204  
**Preconditions:** Seluruh task Phase 2 telah selesai dan berstatus IMPLEMENTED.  

---

## 1. Objective

Melakukan verifikasi sistem menyeluruh, audit keamanan API lokal, serta penyelarasan final infrastruktur untuk memastikan transisi dari frontend vanilla JS ke React dan pengadopsian ORM berjalan aman, stabil, dan memenuhi 8 kriteria wajib Phase 2.

---

## 2. Scope & Non-Goals

- **Scope:**
  - Audit dan verifikasi final kompatibilitas schema Drizzle dengan ke-16 tabel SQLite eksisting.
  - Audit keamanan API lokal (DNS rebinding, CORS, CSRF, Host validation).
  - Verifikasi proteksi path traversal pada static server dan filesystem registry.
  - Konfigurasi final cutover `staticRoot` pada `src/runtime/bootstrap.ts` ke bundel React yang telah diverifikasi.
  - Eksekusi seluruh 75+ test suite regresi (system, adapter, persistence, orchestration, api, multi-project, react components).
  - Manual UAT (User Acceptance Testing) checklist pada browser Safari.
- **Non-Goals:**
  - Penambahan fitur baru di luar cakupan Phase 2.
  - Perubahan model/provider adapter (kecuali ditemukan regresi).

---

## 3. Approved Architecture & Security Decisions (Final Audit)

- **Cutover Policy:** Aplikasi vanilla JS hanya akan digantikan sebagai root serving jika dan hanya jika seluruh kriteria pengujian unit, integrasi, dan audit keamanan API pada TASK-0205 terpenuhi (PASS).
- **Security Autority:** Setiap kerentanan DNS Rebinding atau CSRF yang terdeteksi selama audit wajib diperbaiki sebelum sistem dideklarasikan sebagai Phase 2 COMPLETE.

---

## 4. Referenced Files

- `src/runtime/bootstrap.ts` (Konfigurasi final `staticRoot`)
- `src/api/http-server.ts` (Audit keamanan endpoint API)
- `docs/api/openapi.yaml` (Verifikasi kepatuhan kontrak API)
- `package.json` (Finalisasi build scripts)
- `docs/project/reports/PHASE2_PLANNING_REPORT.md` (Checklist final referensi)

---

## 5. Implementation Steps

1. **Audit Database & ORM (TASK-0201/0202 Verification):**
   - Jalankan `test/drizzle.test.ts` untuk memvalidasi integrasi Drizzle dengan database yang sudah berisi data nyata.
   - Periksa log untuk memastikan PRAGMA `WAL` dan `foreign_keys = ON` tetap aktif selama operasi ORM.
2. **Audit Keamanan API Lokal:**
   - **DNS Rebinding:** Simulasikan request dengan Host header non-localhost dan pastikan ditolak.
   - **CSRF:** Verifikasi bahwa endpoint `POST /api/projects` dan `POST /api/tasks` menolak request dari origin asing tanpa kredensial/token yang valid.
   - **CORS:** Periksa header `Access-Control-Allow-Origin` agar tidak terlalu permisif.
3. **Verifikasi Filesystem Isolation:**
   - Jalankan skrip uji coba yang mencoba mendaftarkan dan mengakses path di luar boundary proyek menggunakan traversal (`../`). Pastikan mekanisme `ProjectRegistryService` menangkap dan menolaknya.
4. **Final Cutover Static Serving:**
   - Perbarui `PSEE_STATIC_ROOT` di `src/runtime/bootstrap.ts` untuk mengarah ke direktori output React build.
   - Verifikasi mekanisme proteksi path traversal di static server tetap aktif pada direktori output yang baru.
5. **Eksekusi Regresi & UAT Checklist:**
   - Jalankan `npm test` (Seluruh 75+ test wajib PASS).
   - Jalankan manual UAT:
     - Login dan navigasi di browser Safari.
     - Pendaftaran proyek baru.
     - Perpindahan antar proyek (termasuk proyek yang sengaja di-rename foldernya di disk).
     - Pengiriman task dan monitor log.
     - Pembatalan task (SIGTERM/SIGKILL escalation check).
6. **Pembersihan (Cleanup):**
   - Hapus file sementara atau mockup yang digunakan selama pengembangan Phase 2.

---

## 6. Acceptance Criteria (Mandatory Clarifications)

1. **Integritas Data & Transaksi (End-to-End):** Transaksi database yang melibatkan multi-project dan task dikonfirmasi atomik dan aman di bawah Drizzle.
2. **Penanganan Task Lama:** Task pra-Phase 2 terbukti dapat diakses dan dikelola tanpa error di dashboard React.
3. **Keamanan API Lokal Teruji:** Proteksi terhadap Host spoofing (DNS Rebinding) dan CSRF terverifikasi bekerja melalui pengujian penetrasi mandiri sederhana.
4. **Proteksi Filesystem Teruji:** Mekanisme canonical path dan traversal protection terbukti memblokir akses file di luar direktori proyek yang terdaftar.
5. **Frontend Cutover Sukses:** Dashboard React melayani pengguna di root path `/` dengan performa optimal dan estetika Amber Glow, sementara fungsionalitas vanilla JS tetap terjaga di source tree sebagai cadangan historis.
6. **Regression Proof:** Seluruh test suite (75+ tests) lulus 100%.

---

## 7. Rollback Plan

Ubah kembali konfigurasi `PSEE_STATIC_ROOT` di `src/runtime/bootstrap.ts` ke direktori frontend vanilla JS asli. Karena database tetap menggunakan file SQLite yang sama dan skema baru bersifat backward compatible, sistem dapat segera kembali ke versi Phase 1 jika diperlukan.
