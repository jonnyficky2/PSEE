import { describe, it } from 'node:test';
import assert from 'node:assert';
import { PseeDatabase } from '../src/db/database';
import { createDrizzleClient } from '../src/db/client';
import * as schema from '../src/db/schema';
import { eq } from 'drizzle-orm';
import { unlinkSync, existsSync } from 'node:fs';

const TEST_DB_PATH = '.tmp/test_drizzle.sqlite';

describe('Drizzle ORM Foundation & Compatibility Tests', () => {
  function cleanup() {
    if (existsSync(TEST_DB_PATH)) unlinkSync(TEST_DB_PATH);
    if (existsSync(`${TEST_DB_PATH}-wal`)) unlinkSync(`${TEST_DB_PATH}-wal`);
    if (existsSync(`${TEST_DB_PATH}-shm`)) unlinkSync(`${TEST_DB_PATH}-shm`);
  }

  it('initializes Drizzle client on top of existing PseeDatabase instance with WAL and foreign keys', () => {
    cleanup();
    const pseeDb = new PseeDatabase({ dbPath: TEST_DB_PATH });
    const drizzleDb = createDrizzleClient(pseeDb.rawDb);

    // Verify pragmas preserved
    const walPragma = pseeDb.rawDb.pragma('journal_mode', { simple: true });
    const fkPragma = pseeDb.rawDb.pragma('foreign_keys', { simple: true });
    assert.strictEqual(walPragma, 'wal');
    assert.strictEqual(fkPragma, 1);

    pseeDb.close();
    cleanup();
  });

  it('performs type-safe CRUD operations using Drizzle without conflicting with better-sqlite3', async () => {
    cleanup();
    const pseeDb = new PseeDatabase({ dbPath: TEST_DB_PATH });
    const drizzleDb = createDrizzleClient(pseeDb.rawDb);

    // 1. Insert via Drizzle
    await drizzleDb.insert(schema.aiProviders).values({
      id: 'prov_test_1',
      providerKey: 'test_provider',
      displayName: 'Test Provider',
      providerType: 'local',
      status: 'active',
    });

    // 2. Read via Raw better-sqlite3 to confirm persistence and compatibility
    const row = pseeDb.rawDb.prepare('SELECT * FROM ai_providers WHERE id = ?').get('prov_test_1') as any;
    assert.ok(row);
    assert.strictEqual(row.provider_key, 'test_provider');
    assert.strictEqual(row.display_name, 'Test Provider');

    // 3. Read via Drizzle
    const drizzleRows = await drizzleDb.select().from(schema.aiProviders).where(eq(schema.aiProviders.id, 'prov_test_1'));
    assert.strictEqual(drizzleRows.length, 1);
    assert.strictEqual(drizzleRows[0].providerKey, 'test_provider');

    // 4. Update via Drizzle
    await drizzleDb.update(schema.aiProviders)
      .set({ displayName: 'Updated Provider' })
      .where(eq(schema.aiProviders.id, 'prov_test_1'));

    const updatedRow = pseeDb.rawDb.prepare('SELECT display_name FROM ai_providers WHERE id = ?').get('prov_test_1') as any;
    assert.strictEqual(updatedRow.display_name, 'Updated Provider');

    // 5. Delete via Drizzle
    await drizzleDb.delete(schema.aiProviders).where(eq(schema.aiProviders.id, 'prov_test_1'));
    const deletedRow = pseeDb.rawDb.prepare('SELECT * FROM ai_providers WHERE id = ?').get('prov_test_1');
    assert.strictEqual(deletedRow, undefined);

    pseeDb.close();
    cleanup();
  });

  it('enforces foreign key constraints in Drizzle operations', async () => {
    cleanup();
    const pseeDb = new PseeDatabase({ dbPath: TEST_DB_PATH });
    const drizzleDb = createDrizzleClient(pseeDb.rawDb);

    // Inserting an account pointing to a non-existent provider must fail
    await assert.rejects(
      async () => {
        await drizzleDb.insert(schema.aiAccounts).values({
          id: 'acc_orphan',
          providerId: 'non_existent_prov',
          accountRef: 'ref',
          maskedLabel: 'label',
          status: 'active',
        });
      },
      /FOREIGN KEY constraint failed/
    );

    pseeDb.close();
    cleanup();
  });

  it('supports transactions and rollbacks cleanly on failure', async () => {
    cleanup();
    const pseeDb = new PseeDatabase({ dbPath: TEST_DB_PATH });
    const drizzleDb = createDrizzleClient(pseeDb.rawDb);

    // Transaction that throws should rollback
    await assert.rejects(
      async () => {
        drizzleDb.transaction((tx) => {
          tx.insert(schema.aiProviders).values({
            id: 'prov_tx_1',
            providerKey: 'tx_provider',
            displayName: 'TX Provider',
            providerType: 'local',
            status: 'active',
          }).run();

          // Force an error
          throw new Error('Transaction deliberate rollback');
        });
      },
      /Transaction deliberate rollback/
    );

    // Verify row was rolled back
    const row = pseeDb.rawDb.prepare('SELECT * FROM ai_providers WHERE id = ?').get('prov_tx_1');
    assert.strictEqual(row, undefined);

    pseeDb.close();
    cleanup();
  });
});
