import { startPseeRuntime, type PseeRuntime } from './bootstrap.js';
import { PseeDatabase } from '../db/database.js';
import { ExecutionPersistenceService } from '../persistence/execution.persistence.js';
import { CheckpointEngine } from '../checkpoint/checkpoint.engine.js';
import { startMcpStdioServer } from '../mcp/server.js';

export function createShutdown(close: () => Promise<void>, exit: (code: number) => void = process.exit): () => Promise<void> {
  let promise: Promise<void> | undefined;
  return () => {
    if (!promise) {
      promise = close().catch((error) => {
        console.error('PSEE shutdown failed');
        exit(1);
        throw error;
      });
    }
    return promise;
  };
}

export async function runMcpCli(env: Record<string, string | undefined> = process.env): Promise<void> {
  const dbPath = env.PSEE_DB_PATH || '.psee/psee_state.sqlite';
  const db = new PseeDatabase({ dbPath });
  const persistence = new ExecutionPersistenceService(db);
  const checkpoints = new CheckpointEngine(db);
  try {
    await startMcpStdioServer({ persistence, checkpoints, repoRoot: process.cwd() });
  } finally {
    db.close();
  }
}

export async function runCli(env: Record<string, string | undefined> = process.env, argv: string[] = process.argv): Promise<PseeRuntime | void> {
  if (argv.includes('mcp')) {
    await runMcpCli(env);
    return;
  }
  let runtime: PseeRuntime;
  try {
    runtime = await startPseeRuntime(env);
  } catch (error) {
    console.error(`PSEE startup failed: ${error instanceof Error ? error.message : 'unknown error'}`);
    process.exitCode = 1;
    throw error;
  }

  const shutdown = createShutdown(async () => {
    await runtime.close();
    process.exitCode = 0;
  });
  process.once('SIGINT', () => { void shutdown(); });
  process.once('SIGTERM', () => { void shutdown(); });
  console.log(`PSEE listening on ${runtime.config.host}:${runtime.config.port}`);
  return runtime;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  void runCli().catch(() => undefined);
}
