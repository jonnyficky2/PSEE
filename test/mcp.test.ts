import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PseeDatabase } from '../src/db/database.js';
import { ExecutionPersistenceService } from '../src/persistence/execution.persistence.js';
import { CheckpointEngine } from '../src/checkpoint/checkpoint.engine.js';
import { PseeMcpServer } from '../src/mcp/server.js';

function mkRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'psee-mcp-'));
  const git = (args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  git(['init']);
  git(['config', 'user.email', 'test@example.com']);
  git(['config', 'user.name', 'Test']);
  fs.writeFileSync(path.join(dir, 'a.txt'), 'one\n');
  git(['add', '.']);
  git(['commit', '-m', 'init']);
  const base = git(['rev-parse', 'HEAD']).trim();
  git(['checkout', '-b', 'task/test-1']);
  fs.writeFileSync(path.join(dir, 'a.txt'), 'two\n');
  git(['add', '.']);
  git(['commit', '-m', 'task change']);
  const head = git(['rev-parse', 'HEAD']).trim();
  git(['checkout', '-']);
  return { dir, base, head };
}

async function setup() {
  const { dir, base, head } = mkRepo();
  const dbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'psee-mcp-db-'));
  const db = new PseeDatabase({ dbPath: path.join(dbDir, 'state.sqlite') });
  const persistence = new ExecutionPersistenceService(db);
  const checkpoints = new CheckpointEngine(db);
  persistence.createTask({ id: 'task-1', title: 'T1', status: 'DONE', priority: 0, workspaceRef: dir, createdBy: 'tester' });
  checkpoints.saveCheckpoint({ taskId: 'task-1', checkpointNumber: 1, workspaceRef: dir, gitBranch: 'task/test-1', gitCommitSha: head, changedFiles: ['a.txt'] });
  const server = new PseeMcpServer({ persistence, checkpoints, repoRoot: dir });
  return { dir, db, server, base, head };
}

test('MCP server initializes and lists tools', async () => {
  const { db, server } = await setup();
  try {
    const init = await server.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) as any;
    assert.equal(init.result.serverInfo.name, 'psee-mcp');
    const tools = await server.handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) as any;
    const names = tools.result.tools.map((t: any) => t.name);
    assert(names.includes('psee_list_tasks'));
    assert(names.includes('psee_get_checkpoint_diff'));
    assert(names.includes('psee_approve_merge'));
  } finally { db.close(); }
});

test('MCP server lists and gets tasks', async () => {
  const { db, server } = await setup();
  try {
    const listed = await server.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'psee_list_tasks', arguments: {} } }) as any;
    const payload = JSON.parse(listed.result.content[0].text);
    assert.equal(payload.tasks[0].id, 'task-1');
    const got = await server.handle({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'psee_get_task', arguments: { taskId: 'task-1' } } }) as any;
    const detail = JSON.parse(got.result.content[0].text);
    assert.equal(detail.task.id, 'task-1');
    assert.equal(detail.latestCheckpoint.gitBranch, 'task/test-1');
  } finally { db.close(); }
});

test('MCP server shows checkpoint diff and guards merge', async () => {
  const { db, server, dir } = await setup();
  try {
    const diff = await server.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'psee_get_checkpoint_diff', arguments: { taskId: 'task-1' } } }) as any;
    assert.match(diff.result.content[0].text, /a\.txt/);
    assert.match(diff.result.content[0].text, /\+two/);

    const denied = await server.handle({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'psee_approve_merge', arguments: { taskId: 'task-1', confirm: false } } }) as any;
    assert.equal(denied.result.isError, true);

    // dirty tree blocks merge
    fs.writeFileSync(path.join(dir, 'dirty.txt'), 'x');
    const dirty = await server.handle({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'psee_approve_merge', arguments: { taskId: 'task-1', confirm: true } } }) as any;
    assert.equal(dirty.result.isError, true);
    assert.match(dirty.result.content[0].text, /not clean/);
  } finally { db.close(); }
});

test('MCP server merges approved task branch when clean', async () => {
  const { db, server, dir } = await setup();
  try {
    const merged = await server.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'psee_approve_merge', arguments: { taskId: 'task-1', confirm: true } } }) as any;
    assert.equal(merged.result.isError, undefined);
    const payload = JSON.parse(merged.result.content[0].text);
    assert.equal(payload.merged, true);
    const content = fs.readFileSync(path.join(dir, 'a.txt'), 'utf8');
    assert.equal(content, 'two\n');
  } finally { db.close(); }
});
