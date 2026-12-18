import { execFileSync } from 'node:child_process';
import type { ExecutionPersistenceService } from '../persistence/execution.persistence.js';
import type { CheckpointEngine } from '../checkpoint/checkpoint.engine.js';

type Json = Record<string, unknown>;
interface RpcReq { jsonrpc?: string; id?: string | number | null; method?: string; params?: Json; }

export interface McpDeps {
  persistence: ExecutionPersistenceService;
  checkpoints: CheckpointEngine;
  repoRoot?: string;
}

function textResult(text: string, isError = false) {
  return { content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) };
}

function runGit(args: string[], cwd: string): string {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function safeError(error: unknown): string {
  if (error instanceof Error) return error.message.replace(/(Bearer\s+)[^\s]+/gi, '$1[REDACTED]').slice(0, 500);
  return 'unknown error';
}

const TOOLS = [
  {
    name: 'psee_list_tasks',
    description: 'List PSEE tasks, optionally filtered by status or projectId.',
    inputSchema: { type: 'object', properties: { status: { type: 'string' }, projectId: { type: 'string' }, limit: { type: 'number' } }, additionalProperties: false },
  },
  {
    name: 'psee_get_task',
    description: 'Get a PSEE task and its latest checkpoint.',
    inputSchema: { type: 'object', properties: { taskId: { type: 'string' } }, required: ['taskId'], additionalProperties: false },
  },
  {
    name: 'psee_get_checkpoint_diff',
    description: 'Show git diff for a task checkpoint. Defaults to latest checkpoint; compares checkpoint commit against its parent, or against another checkpoint when baseCheckpointNumber is provided.',
    inputSchema: { type: 'object', properties: { taskId: { type: 'string' }, checkpointNumber: { type: 'number' }, baseCheckpointNumber: { type: 'number' } }, required: ['taskId'], additionalProperties: false },
  },
  {
    name: 'psee_approve_merge',
    description: 'Merge a task worktree branch into the current branch. Requires confirm=true. Refuses when the main worktree is dirty.',
    inputSchema: { type: 'object', properties: { taskId: { type: 'string' }, confirm: { type: 'boolean' } }, required: ['taskId', 'confirm'], additionalProperties: false },
  },
] as const;

export class PseeMcpServer {
  constructor(private readonly deps: McpDeps) {}

  async handle(msg: RpcReq): Promise<Json | null> {
    const { id, method, params } = msg;
    if (id === undefined) return null; // notification
    try {
      if (method === 'initialize') {
        return { jsonrpc: '2.0', id, result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'psee-mcp', version: '0.1.0' },
        } };
      }
      if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
      if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
      if (method === 'resources/list') return { jsonrpc: '2.0', id, result: { resources: [] } };
      if (method === 'prompts/list') return { jsonrpc: '2.0', id, result: { prompts: [] } };
      if (method === 'tools/call') {
        const name = String((params as Json | undefined)?.name ?? '');
        const args = ((params as Json | undefined)?.arguments ?? {}) as Json;
        return { jsonrpc: '2.0', id, result: await this.callTool(name, args) };
      }
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
    } catch (error) {
      return { jsonrpc: '2.0', id, error: { code: -32000, message: safeError(error) } };
    }
  }

  private async callTool(name: string, args: Json) {
    const repoRoot = this.deps.repoRoot ?? process.cwd();
    if (name === 'psee_list_tasks') {
      const tasks = this.deps.persistence.listTasks({
        status: typeof args.status === 'string' ? args.status : undefined,
        projectId: typeof args.projectId === 'string' ? args.projectId : undefined,
        limit: typeof args.limit === 'number' ? args.limit : undefined,
      });
      return textResult(JSON.stringify({ tasks }, null, 2));
    }
    if (name === 'psee_get_task') {
      const taskId = String(args.taskId ?? '');
      const task = this.deps.persistence.getTask(taskId);
      if (!task) return textResult(`Task not found: ${taskId}`, true);
      const checkpoint = this.deps.checkpoints.getLatestCheckpoint(taskId);
      return textResult(JSON.stringify({ task, latestCheckpoint: checkpoint }, null, 2));
    }
    if (name === 'psee_get_checkpoint_diff') {
      const taskId = String(args.taskId ?? '');
      const checkpoints = this.deps.checkpoints.listCheckpoints(taskId, 50);
      if (checkpoints.length === 0) return textResult(`No checkpoints for task: ${taskId}`, true);
      const requested = typeof args.checkpointNumber === 'number' ? args.checkpointNumber : checkpoints[0].checkpointNumber;
      const cp = checkpoints.find((c) => c.checkpointNumber === requested);
      if (!cp) return textResult(`Checkpoint ${requested} not found for task: ${taskId}`, true);
      const cwd = cp.workspaceRef && cp.workspaceRef !== '.' ? cp.workspaceRef : repoRoot;
      const base = typeof args.baseCheckpointNumber === 'number' ? checkpoints.find((c) => c.checkpointNumber === args.baseCheckpointNumber) : undefined;
      if (typeof args.baseCheckpointNumber === 'number' && !base) return textResult(`Base checkpoint ${args.baseCheckpointNumber} not found for task: ${taskId}`, true);
      let diff = '';
      try {
        diff = base
          ? runGit(['diff', `${base.gitCommitSha}..${cp.gitCommitSha}`], cwd)
          : runGit(['diff', `${cp.gitCommitSha}^..${cp.gitCommitSha}`], cwd);
      } catch {
        try { diff = runGit(['show', '--format=', cp.gitCommitSha], repoRoot); } catch (e) { return textResult(`Unable to read diff: ${safeError(e)}`, true); }
      }
      const meta = { taskId, checkpointNumber: cp.checkpointNumber, baseCheckpointNumber: base?.checkpointNumber ?? null, gitBranch: cp.gitBranch, gitCommitSha: cp.gitCommitSha, changedFiles: cp.changedFiles ?? [] };
      return textResult(JSON.stringify(meta, null, 2) + '\n\n' + (diff || '(no diff)'));
    }
    if (name === 'psee_approve_merge') {
      const taskId = String(args.taskId ?? '');
      if (args.confirm !== true) return textResult('Merge not approved: set confirm=true to proceed.', true);
      const cp = this.deps.checkpoints.getLatestCheckpoint(taskId);
      if (!cp) return textResult(`No checkpoint found for task: ${taskId}`, true);
      const status = runGit(['status', '--porcelain'], repoRoot);
      if (status) return textResult('Refusing merge: working tree is not clean.', true);
      const branch = cp.gitBranch;
      runGit(['rev-parse', '--verify', branch], repoRoot);
      const out = runGit(['merge', '--no-ff', '--no-edit', branch], repoRoot);
      return textResult(JSON.stringify({ merged: true, taskId, branch, gitCommitSha: cp.gitCommitSha, output: out }, null, 2));
    }
    return textResult(`Unknown tool: ${name}`, true);
  }
}

export async function startMcpStdioServer(deps: McpDeps): Promise<void> {
  const server = new PseeMcpServer(deps);
  let buffer = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    buffer += chunk;
    let idx: number;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      let msg: RpcReq;
      try { msg = JSON.parse(line) as RpcReq; } catch { continue; }
      const res = await server.handle(msg);
      if (res) process.stdout.write(JSON.stringify(res) + '\n');
    }
  }
  const tail = buffer.trim();
  if (tail) {
    try { const res = await server.handle(JSON.parse(tail) as RpcReq); if (res) process.stdout.write(JSON.stringify(res) + '\n'); } catch { /* ignore */ }
  }
}
