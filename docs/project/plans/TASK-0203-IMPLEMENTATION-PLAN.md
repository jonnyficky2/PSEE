# PSEE Implementation Plan — TASK-0203: React Frontend Foundation

**Task ID:** TASK-0203  
**Title:** React Frontend Foundation  
**Status:** PLANNED  
**Priority:** Medium  
**Dependencies:** None (dapat dikerjakan paralel atau setelah TASK-0201)  
**Preconditions:** Evaluasi struktur frontend eksisting selesai.  

---

## 1. Objective

Membangun fondasi frontend React berbasis Vite, Tailwind CSS, shadcn/ui primitives, dan React Context (U-02), sambil menjamin bahwa aplikasi frontend vanilla JS yang ada saat ini tetap berfungsi 100% sebagai fallback.

---

## 2. Scope & Non-Goals

- **Scope:**
  - Penyiapan toolchain React 19 + Vite + TypeScript di lingkungan frontend.
  - Konfigurasi Tailwind CSS dengan token tema "Amber Glow" (dark theme dengan aksen amber/warm orange).
  - Penyediaan komponen UI primitif (Button, Card, Input, Badge, Dialog) bergaya shadcn/ui.
  - Penyiapan State Management berbasis React Context + native hooks (U-02).
  - Konfigurasi Vitest untuk pengujian unit komponen React.
  - Pemisahan build bundle agar frontend vanilla JS eksisting (`frontend/index.html`, `frontend/src/app.ts`) tetap utuh dan dapat disajikan tanpa interupsi.
- **Non-Goals:**
  - Migrasi tampilan utuh (Overview, Task Submission, Task Monitor) — ini dikerjakan di TASK-0204.
  - Penggunaan library state management eksternal seperti Zustand atau Redux (keputusan U-02).
  - Penggantian langsung file entry point produksi sebelum verifikasi di TASK-0205.

---

## 3. Approved Architecture Decisions (U-02)

- **Keputusan U-02 (APPROVED): React Context + Native Hooks**
  - Gunakan `React.createContext`, `useContext`, `useReducer`, dan custom hooks untuk seluruh kebutuhan state sharing (seperti ProjectContext, TaskContext).
  - **No Zustand:** Tidak menginstal atau mengimpor Zustand atau state manager eksternal lainnya pada Phase 2. Arsitektur tetap ramping dan meminimalkan ketergantungan paket pihak ketiga.

---

## 4. Referenced Files

- `frontend/index.html` (Frontend vanilla JS eksisting — dijaga keutuhannya)
- `frontend/src/app.ts` (Aplikasi vanilla JS eksisting)
- `frontend/src/api-client.ts` (API client eksisting yang dapat dipakai bersama)
- `frontend/styles.css` (Style dasar eksisting)
- `tsconfig.frontend.json` (Konfigurasi TypeScript frontend)
- `package.json` (Target penambahan skrip build React pada fase implementasi)
- `frontend/react/` (Direktori baru untuk aplikasi React, komponen, dan context)
- `frontend/react/context/` (Pusat state management React Context)

---

## 5. Implementation Steps

1. **Struktur Direktori Terisolasi (`frontend/react/`):**
   - Buat direktori `frontend/react/` untuk menampung komponen React, hooks, dan styles agar tidak menimpa file vanilla JS yang sedang aktif melayani pengguna.
2. **Setup Konfigurasi Vite & Tailwind:**
   - Konfigurasi Vite untuk mem-bundle aplikasi React ke output terpisah (`frontend/dist/` atau `dist/frontend/react/`).
   - Konfigurasi Tailwind dengan Amber Glow color palette:
     - Background: dark zinc/slate (`#09090b`, `#18181b`).
     - Accent: amber glow (`#f59e0b`, `#d97706`, `#b45309`).
     - Text: high-contrast neutral (`#f4f4f5`, `#a1a1aa`).
3. **Penyusunan UI Primitives:**
   - Implementasikan komponen dasar: `Button`, `Card`, `Input`, `Badge`, `Spinner`, `Modal`.
   - Pastikan komponen mendukung aksesibilitas keyboard dan semantic HTML.
4. **Setup React Context (`frontend/react/context/`):**
   - Buat `ProjectContext` untuk mengelola active project ID dan daftar project.
   - Buat `TaskContext` untuk status polling dan task yang sedang aktif.
5. **Setup Vitest & Uji Komponen:**
   - Konfigurasi Vitest untuk component testing.
   - Buat uji render dasar untuk memastikan tema, hooks, dan komponen primitif bekerja tanpa error.

---

## 6. Acceptance Criteria (Mandatory Clarifications)

1. **Kelangsungan Frontend Lama (Backward Compatibility):**
   - Frontend vanilla JS eksisting (`frontend/index.html` dan `frontend/src/app.ts`) tetap berfungsi utuh.
   - Menjalankan `npm start` tetap menyajikan dashboard vanilla JS tanpa kendala sampai proses cutover resmi di TASK-0205.
2. **Kepatuhan Keputusan U-02:**
   - State management murni menggunakan React Context dan native hooks. Tidak ada dependensi Zustand yang diinstal ke `package.json`.
3. **Build & Typecheck Bersih:**
   - Skrip build frontend baru berhasil mengompilasi bundel React tanpa error TypeScript (`tsc -p tsconfig.frontend.json` atau skrip build baru).
4. **Amber Glow Theme Tokens:**
   - Desain visual mengadopsi palet warna gelap dengan aksen Amber Glow secara konsisten pada komponen primitif.

---

## 7. Rollback Plan

Jika toolchain React atau bundler mengalami konflik dengan sistem serving runtime, hapus direktori `frontend/react/` dan konfigurasi Vite terkait. File vanilla JS asli tidak diubah sehingga aplikasi frontend tetap 100% operasional.
