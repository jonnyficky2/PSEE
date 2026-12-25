import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { PseeDatabase } from '../src/db/database.js';
import { ExecutionPersistenceService } from '../src/persistence/execution.persistence.js';
import { OrchestrationService } from '../src/orchestration/orchestration.service.js';
import { ModelRegistryService } from '../src/registry/model.registry.js';
import type { AgentAdapter, TaskExecutionContext, TaskExecutionResult } from '../src/types/index.js';

describe('Orchestration service', () => {
  let db: PseeDatabase;
  let persistence: ExecutionPersistenceService;
  const dbPath = '.psee/orchestration-test.sqlite';

  beforeEach(() => {
    rmSync(dbPath, { force: true });
    rmSync(`${dbPath}-wal`, { force: true });
    rmSync(`${dbPath}-shm`, { force: true });
    db = new PseeDatabase({ dbPath });
    persistence = new ExecutionPersistenceService(db);
    db.rawDb.prepare(`INSERT INTO agent_definitions (id, agent_key, display_name, role_description, default_task_class, permission_profile) VALUES (?, ?, ?, ?, ?, ?)`)
      .run('fake-agent', 'fake-agent', 'Fake Agent', 'Test agent', 'implementation', 'test');
    db.rawDb.prepare(`INSERT INTO agent_definitions (id, agent_key, display_name, role_description, default_task_class, permission_profile) VALUES (?, ?, ?, ?, ?, ?)`)
      .run('failing-agent', 'failing-agent', 'Failing Agent', 'Test agent', 'implementation', 'test');
    db.rawDb.prepare(`INSERT INTO ai_providers (id, provider_key, display_name, provider_type, status) VALUES (?, ?, ?, ?, ?)`)
      .run('local', 'local', 'Local', 'local', 'ACTIVE');
    db.rawDb.prepare(`INSERT INTO ai_models (id, provider_id, model_key, display_name, status, source) VALUES (?, ?, ?, ?, ?, ?)`)
      .run('model-1', 'local', 'model-1', 'Model 1', 'QUALIFIED', 'verified');
  });

  afterEach(() => {
    db.close();
    rmSync(dbPath, { force: true });
    rmSync(`${dbPath}-wal`, { force: true });
    rmSync(`${dbPath}-shm`, { force: true });
  });

  test('executes a task with policy, persistence, worktree, and checkpoint handoff', async () => {
    const calls: string[] = [];
    let capturedContext: any = null;
    const adapter: AgentAdapter = {
      id: 'fake-agent', name: 'Fake', version: '1',
      isAvailable: async () => true,
      healthCheck: async () => ({ healthy: true, details: 'ok' }),
      executeTask: async (context: TaskExecutionContext): Promise<TaskExecutionResult> => {
        capturedContext = context;
        calls.push(`execute:${context.runId}:${context.worktreePath}`);
        return { taskId: context.taskId, runId: context.runId, status: 'SUCCESS', exitCode: 0,
          modifiedFiles: ['src/example.ts'], stdout: 'ok', stderr: '', sanitizedSummary: 'done', durationMs: 1 };
      },
      abortTask: async (runId) => calls.push(`abort:${runId}`),
    };
    const service = new OrchestrationService({
      persistence, adapter,
      selectRoute: () => ({ providerId: 'local', modelId: 'model-1', tier: 'TIER_0_LOCAL', reason: 'test' }),
      createWorktree: async (taskId) => ({ worktreePath: `/tmp/${taskId}`, branchName: `task/${taskId}`, baseSha: 'base' }),
      saveCheckpoint: (checkpoint) => { calls.push(`checkpoint:${checkpoint.checkpointNumber}`); },
    });

    const result = await service.execute({ taskId: 'task-1', title: 'Example', role: 'coder', instructions: 'do it',
      dataSensitivity: 'INTERNAL', availableLocalModels: ['model-1'], availableGatewayModels: [], createdBy: 'test' });

    assert.equal(result.status, 'SUCCESS');
    assert.equal(result.correlationId.length > 0, true);
    assert.equal(result.executionId.length > 0, true);
    assert.equal(capturedContext.modelId, 'model-1');
    assert.equal(capturedContext.providerId, 'local');
    assert.equal(capturedContext.allowNetwork, false);
    assert.deepStrictEqual(calls.map((call) => call.split(':')[0]), ['execute', 'checkpoint']);
    assert.equal(db.rawDb.prepare('SELECT status FROM tasks WHERE id = ?').get('task-1').status, 'DONE');
    assert.equal(db.rawDb.prepare('SELECT status FROM agent_executions WHERE id = ?').get(result.executionId).status, 'SUCCESS');
  });

  test('returns a policy rejection without invoking the adapter', async () => {
    let invoked = false;
    const service = new OrchestrationService({
      persistence, adapter: { executeTask: async () => { invoked = true; throw new Error('unexpected'); } } as AgentAdapter,
      selectRoute: () => { throw new Error('SECURITY VIOLATION: no local model'); },
      createWorktree: async () => { throw new Error('unexpected'); }, saveCheckpoint: () => {},
    });
    const result = await service.execute({ taskId: 'task-2', title: 'Secret', role: 'coder', instructions: 'secret',
      dataSensitivity: 'SECRET', availableLocalModels: [], availableGatewayModels: [], createdBy: 'test' });
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.error.code, 'POLICY_REJECTED');
    assert.equal(invoked, false);
  });

  test('returns a worktree error and marks the task FAILED when createWorktree throws', async () => {
    let invoked = false;
    const adapter: AgentAdapter = { executeTask: async () => { invoked = true; throw new Error('unexpected'); } } as AgentAdapter;
    const service = new OrchestrationService({
      persistence, adapter,
      selectRoute: () => ({ providerId: 'local', modelId: 'model-1', tier: 'TIER_0_LOCAL', reason: 'test' }),
      createWorktree: async () => { throw new Error('git worktree add failed'); },
      saveCheckpoint: () => {},
    });
    const result = await service.execute({ taskId: 'task-wt', title: 'Worktree fail', role: 'coder', instructions: 'run',
      availableLocalModels: ['model-1'], availableGatewayModels: [], createdBy: 'test' });
    assert.equal(result.status, 'FAILED');
    assert.equal(result.error?.code, 'WORKTREE_ERROR');
    assert.equal(invoked, false);
    assert.equal(db.rawDb.prepare('SELECT status FROM tasks WHERE id = ?').get('task-wt').status, 'FAILED');
  });

  test('returns the same result for a duplicate idempotency key', async () => {
    let executions = 0;
    const adapter: AgentAdapter = {
      id: 'fake-agent', name: 'Fake', version: '1',
      isAvailable: async () => true, healthCheck: async () => ({ healthy: true, details: 'ok' }),
      executeTask: async (context) => { executions++; return { taskId: context.taskId, runId: context.runId, status: 'SUCCESS', exitCode: 0, modifiedFiles: [], stdout: '', stderr: '', sanitizedSummary: 'done', durationMs: 1 }; },
      abortTask: async () => {},
    };
    const service = new OrchestrationService({ persistence, adapter,
      selectRoute: () => ({ providerId: 'local', modelId: 'model-1', tier: 'TIER_0_LOCAL', reason: 'test' }),
      createWorktree: async () => ({ worktreePath: '/tmp/task-idem', branchName: 'task/task-idem', baseSha: 'base' }), saveCheckpoint: () => {},
    });
    const request = { taskId: 'task-idem', title: 'Idempotent', role: 'coder' as const, instructions: 'run', availableLocalModels: ['model-1'], availableGatewayModels: [], createdBy: 'test', idempotencyKey: 'key-1' };
    const first = await service.execute(request);
    const second = await service.execute(request);
    assert.deepStrictEqual(second, first);
    assert.equal(executions, 1);
  });

  test('caches the ADAPTER_EXCEPTION result for idempotent replay after a spawn error', async () => {
    const adapter: AgentAdapter = {
      id: 'fake-agent', name: 'Fake', version: '1',
      isAvailable: async () => true, healthCheck: async () => ({ healthy: true, details: 'ok' }),
      executeTask: async () => { throw new Error('spawn exploded'); },
      abortTask: async () => {},
    };
    const service = new OrchestrationService({ persistence, adapter,
      selectRoute: () => ({ providerId: 'local', modelId: 'model-1', tier: 'TIER_0_LOCAL', reason: 'test' }),
      createWorktree: async () => ({ worktreePath: '/tmp/task-idem-err', branchName: 'task/task-idem-err', baseSha: 'base' }), saveCheckpoint: () => {},
    });
    const request = { taskId: 'task-idem-err', title: 'Idempotent Error', role: 'coder' as const, instructions: 'run', availableLocalModels: ['model-1'], availableGatewayModels: [], createdBy: 'test', idempotencyKey: 'key-err-1' };
    const first = await service.execute(request);
    assert.equal(first.status, 'FAILED');
    assert.equal(first.error?.code, 'ADAPTER_EXCEPTION');
    const second = await service.execute(request);
    assert.deepStrictEqual(second, first);
  });

  test('cancels a running task safely and prevents checkpoint creation', async () => {
    let releaseExecution: (() => void) | undefined;
    let abortedRun = '';
    let checkpointed = false;
    const adapter: AgentAdapter = {
      id: 'fake-agent', name: 'Fake', version: '1',
      isAvailable: async () => true, healthCheck: async () => ({ healthy: true, details: 'ok' }),
      executeTask: async (context) => {
        await new Promise<void>((resolve) => { releaseExecution = resolve; });
        return { taskId: context.taskId, runId: context.runId, status: 'SUCCESS', exitCode: 0, modifiedFiles: [], stdout: '', stderr: '', sanitizedSummary: 'done', durationMs: 1 };
      },
      abortTask: async (runId) => { abortedRun = runId; releaseExecution?.(); },
    };
    const service = new OrchestrationService({ persistence, adapter,
      selectRoute: () => ({ providerId: 'local', modelId: 'model-1', tier: 'TIER_0_LOCAL', reason: 'test' }),
      createWorktree: async () => ({ worktreePath: '/tmp/task-cancel', branchName: 'task/task-cancel', baseSha: 'base' }),
      saveCheckpoint: () => { checkpointed = true; },
    });
    const execution = service.execute({ taskId: 'task-cancel', title: 'Cancel', role: 'coder', instructions: 'run', availableLocalModels: ['model-1'], availableGatewayModels: [], createdBy: 'test' });
    await new Promise((resolve) => setImmediate(resolve));
    const cancelled = await service.cancel('task-cancel');
    const result = await execution;
    assert.equal(cancelled.status, 'CANCELLED');
    assert.equal(result.status, 'CANCELLED');
    assert.equal(abortedRun, result.executionId);
    assert.equal(checkpointed, false);
    assert.equal(db.rawDb.prepare('SELECT status FROM tasks WHERE id = ?').get('task-cancel').status, 'CANCELLED');
  });

  test('maps adapter timeout to TIMEOUT without a checkpoint', async () => {
    const service = new OrchestrationService({ persistence, adapter: { id: 'fake-agent', executeTask: async (context) => ({ taskId: context.taskId, runId: context.runId, status: 'TIMEOUT', exitCode: -1, modifiedFiles: [], stdout: '', stderr: 'timed out', sanitizedSummary: 'timeout', durationMs: 1 }) } as AgentAdapter,
      selectRoute: () => ({ providerId: 'local', modelId: 'model-1', tier: 'TIER_0_LOCAL', reason: 'test' }), createWorktree: async () => ({ worktreePath: '/tmp/task-timeout', branchName: 'task/task-timeout', baseSha: 'base' }), saveCheckpoint: () => { throw new Error('must not checkpoint'); },
    });
    const result = await service.execute({ taskId: 'task-timeout', title: 'Timeout', role: 'coder', instructions: 'run', availableLocalModels: ['model-1'], availableGatewayModels: [], createdBy: 'test' });
    assert.equal(result.status, 'TIMEOUT');
    assert.equal(result.error.code, 'TIMEOUT');
  });

  test('persists adapter failure and does not create a checkpoint', async () => {
    let checkpointed = false;
    const service = new OrchestrationService({
      persistence, adapter: { id: 'failing-agent', executeTask: async () => ({ taskId: 'task-3', runId: 'run', status: 'FAILED', exitCode: 1,
        modifiedFiles: [], stdout: '', stderr: 'failed', sanitizedSummary: 'failed', durationMs: 1 }) } as AgentAdapter,
      selectRoute: () => ({ providerId: 'local', modelId: 'model-1', tier: 'TIER_0_LOCAL', reason: 'test' }),
      createWorktree: async () => ({ worktreePath: '/tmp/task-3', branchName: 'task/task-3', baseSha: 'base' }),
      saveCheckpoint: () => { checkpointed = true; },
    });
    const result = await service.execute({ taskId: 'task-3', title: 'Fails', role: 'coder', instructions: 'fail',
      availableLocalModels: ['model-1'], availableGatewayModels: [], createdBy: 'test' });
    assert.equal(result.status, 'FAILED');
    assert.equal(result.error.code, 'ADAPTER_FAILED');
    assert.equal(checkpointed, false);
  });

  test('orchestration obtains candidates from ModelRegistryService and ignores client overrides', async () => {
    const modelRegistry = new ModelRegistryService(db);
    modelRegistry.registerProvider('p-gw', 'gw', 'Gateway', 'gateway');
    modelRegistry.registerModel({
      id: 'backend-gw-model', providerId: 'p-gw', modelKey: 'backend-gw-model', displayName: 'BGW',
      status: 'QUALIFIED', contextWindow: null, maxOutputTokens: null, enabled: true, source: 'verified',
    });

    let receivedCandidates: any = null;
    const adapter: AgentAdapter = {
      id: 'fake-agent', name: 'Fake', version: '1',
      isAvailable: async () => true, healthCheck: async () => ({ healthy: true, details: 'ok' }),
      executeTask: async (context) => ({ taskId: context.taskId, runId: context.runId, status: 'SUCCESS', exitCode: 0, modifiedFiles: [], stdout: '', stderr: '', sanitizedSummary: 'done', durationMs: 1 }),
      abortTask: async () => {},
    };
    const service = new OrchestrationService({
      persistence, adapter, modelRegistry,
      selectRoute: (req) => {
        receivedCandidates = { local: req.availableLocalModels, gateway: req.availableGatewayModels };
        return { providerId: 'p-gw', modelId: 'backend-gw-model', tier: 'TIER_1_GATEWAY', reason: 'test' };
      },
      createWorktree: async () => ({ worktreePath: '/tmp/t', branchName: 'b', baseSha: 's' }),
      saveCheckpoint: () => {},
    });

    const result = await service.execute({
      taskId: 'task-registry', title: 'Registry test', role: 'researcher', instructions: 'run',
      availableLocalModels: ['malicious-client-local'], availableGatewayModels: ['malicious-client-gw'],
      createdBy: 'test',
    });

    assert.equal(result.status, 'SUCCESS');
    assert.deepStrictEqual(receivedCandidates, {
      local: ['model-1'],
      gateway: ['backend-gw-model'],
    });
  });

  test('handles empty registry inventory with POLICY_REJECTED / ROUTING_EXHAUSTED', async () => {
    const emptyDbPath = '.psee/empty-reg.sqlite';
    rmSync(emptyDbPath, { force: true });
    const emptyDb = new PseeDatabase({ dbPath: emptyDbPath });
    const emptyPersistence = new ExecutionPersistenceService(emptyDb);
    const modelRegistry = new ModelRegistryService(emptyDb);

    const service = new OrchestrationService({
      persistence: emptyPersistence,
      adapter: { executeTask: async () => ({}) } as any,
      modelRegistry,
      selectRoute: (req) => {
        if (req.availableLocalModels.length === 0 && req.availableGatewayModels.length === 0) {
          throw new Error('ROUTING_EXHAUSTED: No free models available');
        }
        return { providerId: 'p', modelId: 'm', tier: 'TIER_0_LOCAL', reason: 'ok' };
      },
      createWorktree: async () => ({ worktreePath: '/tmp', branchName: 'b', baseSha: 's' }),
      saveCheckpoint: () => {},
    });

    const result = await service.execute({
      taskId: 'task-empty', title: 'Empty', role: 'researcher', instructions: 'run', createdBy: 'test',
    });

    assert.equal(result.status, 'REJECTED');
    assert.equal(result.error.code, 'POLICY_REJECTED');
    assert.match(result.error.message, /ROUTING_EXHAUSTED/);

    emptyDb.close();
    rmSync(emptyDbPath, { force: true });
  });

  test('handles registry/database errors as REGISTRY_ERROR operational failures', async () => {
    const failingRegistry = {
      getCandidateModels: () => { throw new Error('Database disk I/O error'); },
    } as any;

    const service = new OrchestrationService({
      persistence,
      adapter: { executeTask: async () => ({}) } as any,
      modelRegistry: failingRegistry,
      selectRoute: () => ({ providerId: 'p', modelId: 'm', tier: 'TIER_0_LOCAL', reason: 'ok' }),
      createWorktree: async () => ({ worktreePath: '/tmp', branchName: 'b', baseSha: 's' }),
      saveCheckpoint: () => {},
    });

    const result = await service.execute({
      taskId: 'task-reg-err', title: 'Err', role: 'researcher', instructions: 'run', createdBy: 'test',
    });

    assert.equal(result.status, 'FAILED');
    assert.equal(result.error.code, 'REGISTRY_ERROR');
    assert.match(result.error.message, /Database disk I\/O error/);
    assert.equal(persistence.getTask('task-reg-err')?.status, 'FAILED');
  });

  test('enforces invalid state transitions when attempting to re-execute tasks', async () => {
    const service = new OrchestrationService({
      persistence,
      adapter: { executeTask: async () => ({ status: 'SUCCESS', modifiedFiles: [] }) } as any,
      selectRoute: () => ({ providerId: 'p', modelId: 'm', tier: 'TIER_0_LOCAL', reason: 'ok' }),
      createWorktree: async () => ({ worktreePath: '/tmp', branchName: 'b', baseSha: 's' }),
      saveCheckpoint: () => {},
    });

    // Seed task as DONE
    persistence.createTask({
      id: 'task-done', title: 'Done task', status: 'DONE', priority: 0,
      workspaceRef: '/tmp', createdBy: 'test',
    });

    const result = await service.execute({
      taskId: 'task-done', title: 'Done again', role: 'coder', instructions: 're-run', createdBy: 'test',
    });

    assert.equal(result.status, 'FAILED');
    assert.equal(result.error.code, 'INVALID_STATE');
    assert.match(result.error.message, /already exists with status DONE/);
  });

  test('handles checkpoint persistence failure gracefully with CHECKPOINT_ERROR', async () => {
    const service = new OrchestrationService({
      persistence,
      adapter: { id: 'fake-agent', executeTask: async () => ({ status: 'SUCCESS', modifiedFiles: [] }) } as any,
      selectRoute: () => ({ providerId: 'local', modelId: 'model-1', tier: 'TIER_0_LOCAL', reason: 'ok' }),
      createWorktree: async () => ({ worktreePath: '/tmp', branchName: 'b', baseSha: 's' }),
      saveCheckpoint: () => { throw new Error('Disk full'); },
    });

    const result = await service.execute({
      taskId: 'task-cp-fail', title: 'CP Fail', role: 'coder', instructions: 'run', createdBy: 'test',
    });

    assert.equal(result.status, 'FAILED');
    assert.equal(result.error.code, 'CHECKPOINT_ERROR');
    assert.match(result.error.message, /Disk full/);
    assert.equal(persistence.getTask('task-cp-fail')?.status, 'FAILED');
  });

  test('resumes execution from checkpoint successfully', async () => {
    let resumedContext: any = null;
    const adapter: AgentAdapter = {
      id: 'fake-agent', name: 'Fake', version: '1',
      isAvailable: async () => true, healthCheck: async () => ({ healthy: true, details: 'ok' }),
      executeTask: async (context) => {
        resumedContext = context;
        return { taskId: context.taskId, runId: context.runId, status: 'SUCCESS', exitCode: 0, modifiedFiles: ['resumed.ts'], stdout: '', stderr: '', sanitizedSummary: 'resumed', durationMs: 1 };
      },
      abortTask: async () => {},
    };

    let savedCp: any = null;
    const checkpointEngine = {
      getLatestCheckpoint: (taskId: string) => ({
        taskId, checkpointNumber: 1, workspaceRef: '/tmp/worktree-1',
        gitBranch: 'task/1', gitCommitSha: 'sha1', completedSteps: ['execute'],
      }),
    };

    const service = new OrchestrationService({
      persistence, adapter, checkpointEngine: checkpointEngine as any,
      selectRoute: () => ({ providerId: 'p', modelId: 'm', tier: 'TIER_0_LOCAL', reason: 'ok' }),
      createWorktree: async () => ({ worktreePath: '/tmp', branchName: 'b', baseSha: 's' }),
      saveCheckpoint: (cp) => { savedCp = cp; },
    });

    persistence.createTask({
      id: 'task-resume', title: 'Resume me', status: 'FAILED', priority: 0,
      workspaceRef: '/tmp/worktree-1', createdBy: 'test',
    });

    const result = await service.resume('task-resume');
    assert.equal(result.status, 'SUCCESS');
    assert.equal(resumedContext.worktreePath, '/tmp/worktree-1');
    assert.equal(savedCp.checkpointNumber, 2);
    assert.equal(persistence.getTask('task-resume')?.status, 'DONE');
  });

  test('resume reuses the original routing model and local-only constraint', async () => {
    let resumedContext: any = null;
    const adapter: AgentAdapter = {
      id: 'fake-agent', name: 'Fake', version: '1',
      isAvailable: async () => true,
      healthCheck: async () => ({ healthy: true, details: 'ok' }),
      executeTask: async (context) => {
        resumedContext = context;
        return { taskId: context.taskId, runId: context.runId, status: 'SUCCESS', exitCode: 0, modifiedFiles: [], stdout: '', stderr: '', sanitizedSummary: 'resumed', durationMs: 1 };
      },
      abortTask: async () => {},
    };
    const checkpointEngine = {
      getLatestCheckpoint: (taskId: string) => ({
        taskId, checkpointNumber: 1, workspaceRef: '/tmp/worktree-1',
        gitBranch: 'task/1', gitCommitSha: 'sha1', completedSteps: ['execute'],
      }),
    };
    const service = new OrchestrationService({
      persistence, adapter, checkpointEngine: checkpointEngine as any,
      selectRoute: () => ({ providerId: 'ollama', modelId: 'model-1', tier: 'TIER_0_LOCAL', reason: 'ok' }),
      createWorktree: async () => ({ worktreePath: '/tmp', branchName: 'b', baseSha: 's' }),
      saveCheckpoint: () => {},
    });

    persistence.createTask({
      id: 'task-resume-model', title: 'Resume model', status: 'FAILED', priority: 0,
      workspaceRef: '/tmp/worktree-1', createdBy: 'test',
    });
    persistence.startExecution({
      id: 'exec-1', taskId: 'task-resume-model', agentId: 'fake-agent', runNumber: 1,
      status: 'SUCCESS', selectedModelId: 'model-1', correlationId: 'c',
    });

    const result = await service.resume('task-resume-model');
    assert.equal(result.status, 'SUCCESS');
    assert.equal(resumedContext.modelId, 'model-1');
    assert.equal(resumedContext.providerId, 'ollama');
    assert.equal(resumedContext.allowNetwork, false);
  });

  test('resume fails if task or checkpoint does not exist or task is running', async () => {
    const service = new OrchestrationService({
      persistence, adapter: {} as any,
      checkpointEngine: { getLatestCheckpoint: () => null } as any,
      selectRoute: () => ({ providerId: 'p', modelId: 'm', tier: 'TIER_0_LOCAL', reason: 'ok' }),
      createWorktree: async () => ({ worktreePath: '/tmp', branchName: 'b', baseSha: 's' }),
      saveCheckpoint: () => {},
    });

    const notFound = await service.resume('non-existent');
    assert.equal(notFound.status, 'FAILED');
    assert.equal(notFound.error?.code, 'NOT_FOUND');

    persistence.createTask({
      id: 'task-no-cp', title: 'No CP', status: 'FAILED', priority: 0,
      workspaceRef: '/tmp', createdBy: 'test',
    });
    const noCp = await service.resume('task-no-cp');
    assert.equal(noCp.status, 'FAILED');
    assert.equal(noCp.error?.code, 'NO_CHECKPOINT');
  });
});
