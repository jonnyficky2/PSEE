import { drizzle, BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema.js';

export type PseeDrizzleClient = BetterSQLite3Database<typeof schema>;

/**
 * Factory to create a Drizzle client from an existing better-sqlite3 instance.
 * Ensures we reuse the same connection and pragmas configured in PseeDatabase.
 */
export function createDrizzleClient(db: Database.Database): PseeDrizzleClient {
  return drizzle(db, { schema });
}
