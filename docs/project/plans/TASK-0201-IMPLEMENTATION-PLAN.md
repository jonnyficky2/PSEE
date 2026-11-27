# PSEE Implementation Plan — TASK-0201: Drizzle ORM Foundation

**Task ID:** TASK-0201  
**Title:** Drizzle ORM Foundation  
**Status:** PLANNED (Awaiting Operator Approval to Start Implementation)  
**Priority:** High  
**Dependencies:** None  
**Preconditions:** SQLite schema and DDL verified in `src/db/database.ts`.  

---

## 1. Objective

Memperkenalkan Drizzle ORM untuk type-safe query dan schema definition berdampingan dengan `better-sqlite3`, tanpa mengubah atau membypass DDL deterministik dan konfigurasi PRAGMA SQLite yang sudah ada.

---

## 2. Scope & Non-Goals

- **Scope:**
  - Mendefinisikan schema Drizzle TypeScript yang mencakup seluruh 16 tabel eksisting secara akurat (1:1 terhadap DDL di `src/db/database.ts`).
  - Menyiapkan factory Drizzle client (`src/db/client.ts`) yang memanfaatkan instance koneksi `better-sqlite3` dari `PseeDatabase`.
  - Mengonfirmasi pengoperasian transaksi Drizzle dengan rollback otomatis saat terjadi kesalahan.
  - Menulis test suite komparatif (`test/drizzle.test.ts`) untuk memvalidasi interoperabilitas Drizzle dengan data yang dibuat melalui raw SQL / `PseeDatabase`.
- **Non-Goals:**
  - Tidak melakukan migrasi otomatis database pengguna via Drizzle Kit (keputusan U-01).
  - Tidak merefaktor seluruh query eksisting ke Drizzle (migrasi query dilakukan bertahap).
  - Tidak mengubah skema tabel di SQLite runtime pada task ini.

---

## 3. Approved Architecture Decisions (U-01)

- **Keputusan U-01 (APPROVED):**
  - Pertahankan mekanisme DDL deterministik di `src/db/database.ts` untuk Phase 2.
  - Drizzle schema (`src/db/schema.ts`) berfungsi sebagai sumber kebenaran tipe (type-safety layer), bukan eksekutor migrasi otomatis.
  - Inisialisasi database tetap dilakukan melalui `new PseeDatabase()` yang mengeksekusi DDL SQLite dan mengaktifkan PRAGMA penting (`WAL`, `foreign_keys = ON`, `busy_timeout = 5000`).

---

## 4. Referenced Files

- `src/db/database.ts` (Sumber kebenaran DDL 16 tabel dan PRAGMA)
- `src/persistence/execution.persistence.ts` (Typed boundary eksisting)
- `package.json` (Target penambahan dependensi Drizzle pada fase implementasi)
- `src/db/schema.ts` (File baru: Drizzle table definitions)
- `src/db/client.ts` (File baru: Drizzle client factory)
- `test/drizzle.test.ts` (File baru: Verifikasi interoperabilitas)

---

## 5. Implementation Steps

1. **Definisi Drizzle Schema (`src/db/schema.ts`):**
   - Petakan ke-16 tabel SQLite: `ai_providers`, `ai_accounts`, `provider_connections`, `ai_models`, `model_capabilities`, `model_health_checks`, `system_incidents`, `usage_records`, `routing_logs`, `tasks`, `agent_executions`, `execution_checkpoints`, `verification_records`, `model_benchmark_results`, `checkpoint_records`, `audit_events`.
   - Pastikan tipe kolom (`text`, `integer`), foreign key (`references`), `check` constraints, unique constraints, dan default timestamps (`datetime('now')`) tepat 1:1 dengan DDL.
2. **Factory Drizzle Client (`src/db/client.ts`):**
   - Implementasikan fungsi `createDrizzleClient(db: Database.Database)` menggunakan `drizzle-orm/better-sqlite3`.
   - Hindari inisialisasi koneksi baru yang terpisah; gunakan selalu instance `better-sqlite3` yang dikonfigurasi oleh `PseeDatabase`.
3. **Verifikasi Transaksi & Rollback:**
   - Implementasikan helper / pengujian transaksi dengan `db.transaction(...)` untuk memastikan atomisitas dan rollback berjalan semestinya saat terjadi exception.
4. **Test Suite Kompatibilitas (`test/drizzle.test.ts`):**
   - Uji persistensi data via Drizzle dan baca kembali via `better-sqlite3` raw query (dan sebaliknya).
   - Verifikasi penegakan foreign key cascade / restrict.
   - Verifikasi rollback transaksi saat salah satu operasi gagal.

---

## 6. Security & Integrity Considerations

- **PRAGMA Enforcement:** Pastikan Drizzle tidak menimpa atau menonaktifkan `foreign_keys = ON`, mode `WAL`, atau `busy_timeout`.
- **Secret Masking:** Kolom sensitif (seperti token/kunci) tidak boleh terekspos tanpa masking saat query Drizzle dilakukan.
- **Connection Isolation:** Menggunakan database memory atau berkas temporer terisolasi pada saat pengujian.

---

## 7. Acceptance Criteria (Mandatory Clarifications)

1. **Kompatibilitas 16 Tabel:** Seluruh 16 tabel yang tercatat di `src/db/database.ts` terdefinisi lengkap di `src/db/schema.ts` tanpa ada tabel atau relasi yang terlewat.
2. **Integritas Data, FK, Transaksi, WAL, dan Rollback:**
   - Drizzle client beroperasi di atas koneksi SQLite dengan mode `WAL` dan `foreign_keys = ON`.
   - Pelanggaran foreign key menghasilkan error terklasifikasi dari SQLite.
   - Transaksi Drizzle yang gagal mengembalikan state database ke kondisi awal (rollback terbukti bekerja).
3. **Coexistence dengan Existing Code:** Seluruh test suite eksisting (`npm test`) tetap 100% lulus tanpa regresi.
4. **No Auto-Migration:** Tidak ada proses Drizzle Kit push/migrate otomatis yang dijalankan terhadap file database pengguna (`.psee/psee_state.sqlite`).

---

## 8. Rollback Plan

Jika ditemukan inkompatibilitas atau isu lock pada Drizzle, hapus `src/db/schema.ts`, `src/db/client.ts`, dan `test/drizzle.test.ts`. Sistem runtime tetap berjalan normal menggunakan DDL dan API `better-sqlite3` eksisting.
