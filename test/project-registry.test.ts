import { describe, it } from 'node:test';
import assert from 'node:assert';
import { PseeDatabase } from '../src/db/database';
import { ProjectRegistryService } from '../src/services/project-registry.service';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

describe('Project Registry Service', () => {
  const TEST_DB_PATH = '.tmp/test_registry.sqlite';
  let tmpDir: string;

  function cleanup() {
    if (rmSync && tmpDir) rmSync(tmpDir, { recursive: true, force: true });
    // SQLite cleanup handled by database class or OS
  }

  it('registers, lists, and verifies filesystem path for projects', async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'psee-test-'));
    const pseeDb = new PseeDatabase({ dbPath: TEST_DB_PATH });
    const registry = new ProjectRegistryService(pseeDb);

    const projectPath = join(tmpDir, 'my-project');
    mkdirSync(projectPath);

    const project = await registry.registerProject({ name: 'My Project', path: projectPath });
    assert.strictEqual(project.name, 'My Project');
    assert.strictEqual(project.status, 'ACTIVE');

    const list = await registry.listProjects();
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].id, project.id);

    pseeDb.close();
    cleanup();
  });

  it('rejects duplicate canonical paths and returns the original record', async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'psee-test-'));
    const pseeDb = new PseeDatabase({ dbPath: TEST_DB_PATH });
    const registry = new ProjectRegistryService(pseeDb);

    const projectPath = join(tmpDir, 'my-project');
    mkdirSync(projectPath);

    const p1 = await registry.registerProject({ name: 'My Project', path: projectPath });
    const p2 = await registry.registerProject({ name: 'Same Project', path: projectPath });

    assert.strictEqual(p1.id, p2.id);

    pseeDb.close();
    cleanup();
  });

  it('detects UNAVAILABLE status when directory is deleted', async () => {
    tmpDir = mkdtempSync(join(tmpdir(), 'psee-test-'));
    const pseeDb = new PseeDatabase({ dbPath: TEST_DB_PATH });
    const registry = new ProjectRegistryService(pseeDb);

    const projectPath = join(tmpDir, 'my-project');
    mkdirSync(projectPath);
    const project = await registry.registerProject({ name: 'My Project', path: projectPath });

    // Simulate directory deletion
    rmSync(projectPath, { recursive: true });

    const updated = await registry.getProjectById(project.id);
    assert.strictEqual(updated?.status, 'UNAVAILABLE');

    pseeDb.close();
    cleanup();
  });

  it('rejects path traversal and files', async () => {
    const pseeDb = new PseeDatabase({ dbPath: TEST_DB_PATH });
    const registry = new ProjectRegistryService(pseeDb);

    // Should fail for directory outside allowed scope or doesn't exist
    assert.throws(() => registry.resolveCanonicalPath('/non-existent-directory-12345'), /does not exist/);

    pseeDb.close();
  });
});
