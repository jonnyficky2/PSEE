import { drizzle, BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema.js';
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

// 0. Projects
export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  canonicalPath: text('canonical_path').unique().notNull(),
  status: text('status', { enum: ['ACTIVE', 'UNAVAILABLE', 'ARCHIVED'] }).notNull().default('ACTIVE'),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
});

// 1. AI Providers
export const aiProviders = sqliteTable('ai_providers', {
  id: text('id').primaryKey(),
  providerKey: text('provider_key').unique().notNull(),
  displayName: text('display_name').notNull(),
  providerType: text('provider_type', { enum: ['cloud', 'local', 'gateway'] }).notNull(),
  status: text('status').notNull(),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
});

// 2. AI Accounts
export const aiAccounts = sqliteTable('ai_accounts', {
  id: text('id').primaryKey(),
  providerId: text('provider_id').notNull().references(() => aiProviders.id, { onDelete: 'cascade' }),
  accountRef: text('account_ref').notNull(),
  maskedLabel: text('masked_label').notNull(),
  status: text('status').notNull(),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
});

// 3. Provider Connections
export const providerConnections = sqliteTable('provider_connections', {
  id: text('id').primaryKey(),
  providerId: text('provider_id').notNull().references(() => aiProviders.id, { onDelete: 'cascade' }),
  accountId: text('account_id').references(() => aiAccounts.id, { onDelete: 'set null' }),
  adapterType: text('adapter_type', { enum: ['gateway', 'direct', 'local'] }).notNull(),
  configRef: text('config_ref').notNull(),
  baseUrlRef: text('base_url_ref'),
  status: text('status').notNull(),
  lastVerifiedAt: text('last_verified_at'),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
});

// 4. AI Models
export const aiModels = sqliteTable('ai_models', {
  id: text('id').primaryKey(),
  providerId: text('provider_id').notNull().references(() => aiProviders.id, { onDelete: 'cascade' }),
  modelKey: text('model_key').notNull(),
  displayName: text('display_name').notNull(),
  status: text('status', { enum: ['UNKNOWN', 'CONNECTIVITY_VERIFIED', 'QUALIFIED', 'QUARANTINED', 'DISABLED'] }).notNull(),
  contextWindow: integer('context_window'),
  maxOutputTokens: integer('max_output_tokens'),
  enabled: integer('enabled').notNull().default(1),
  source: text('source', { enum: ['user_reported', 'discovered', 'verified'] }).notNull(),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
});

// 5. Model Capabilities
export const modelCapabilities = sqliteTable('model_capabilities', {
  id: text('id').primaryKey(),
  modelId: text('model_id').notNull().references(() => aiModels.id, { onDelete: 'cascade' }),
  capabilityKey: text('capability_key').notNull(),
  status: text('status', { enum: ['unknown', 'pass', 'fail'] }).notNull(),
  benchmarkVersion: text('benchmark_version'),
  evidenceRef: text('evidence_ref'),
  testedAt: text('tested_at').notNull().default("datetime('now')"),
});

// 6. Model Health Checks
export const modelHealthChecks = sqliteTable('model_health_checks', {
  id: text('id').primaryKey(),
  modelId: text('model_id').notNull().references(() => aiModels.id, { onDelete: 'cascade' }),
  connectionId: text('connection_id').references(() => providerConnections.id, { onDelete: 'set null' }),
  status: text('status').notNull(),
  normalizedErrorCode: text('normalized_error_code'),
  sanitizedDetail: text('sanitized_detail'),
  latencyMs: integer('latency_ms'),
  evidenceSource: text('evidence_source'),
  testedAt: text('tested_at').notNull().default("datetime('now')"),
});

// 7. Provider Health Checks
export const providerHealthChecks = sqliteTable('provider_health_checks', {
  id: text('id').primaryKey(),
  providerId: text('provider_id').notNull().references(() => aiProviders.id, { onDelete: 'cascade' }),
  connectionId: text('connection_id').references(() => providerConnections.id, { onDelete: 'set null' }),
  status: text('status').notNull(),
  sanitizedDetail: text('sanitized_detail'),
  testedAt: text('tested_at').notNull().default("datetime('now')"),
});

// 8. Routing Policies
export const routingPolicies = sqliteTable('routing_policies', {
  id: text('id').primaryKey(),
  policyKey: text('policy_key').unique().notNull(),
  version: text('version').notNull(),
  description: text('description'),
  enabled: integer('enabled').notNull().default(1),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
});

// 9. Routing Rules
export const routingRules = sqliteTable('routing_rules', {
  id: text('id').primaryKey(),
  policyId: text('policy_id').notNull().references(() => routingPolicies.id, { onDelete: 'cascade' }),
  taskClass: text('task_class').notNull(),
  requiredCapabilities: text('required_capabilities'),
  allowedProviderIds: text('allowed_provider_ids'),
  dataClassificationMax: text('data_classification_max').notNull(),
  priorityConfig: text('priority_config'),
  approvalRequired: integer('approval_required').notNull().default(0),
  enabled: integer('enabled').notNull().default(1),
});

// 10. Agent Definitions
export const agentDefinitions = sqliteTable('agent_definitions', {
  id: text('id').primaryKey(),
  agentKey: text('agent_key').unique().notNull(),
  displayName: text('display_name').notNull(),
  roleDescription: text('role_description').notNull(),
  defaultTaskClass: text('default_task_class').notNull(),
  permissionProfile: text('permission_profile').notNull(),
  enabled: integer('enabled').notNull().default(1),
});

// 11. Tasks
export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  descriptionRef: text('description_ref'),
  status: text('status').notNull(),
  priority: integer('priority').notNull().default(0),
  workspaceRef: text('workspace_ref').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull().default("datetime('now')"),
  updatedAt: text('updated_at').notNull().default("datetime('now')"),
});

// 12. Agent Executions
export const agentExecutions = sqliteTable('agent_executions', {
  id: text('id').primaryKey(),
  taskId: text('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  agentId: text('agent_id').notNull().references(() => agentDefinitions.id, { onDelete: 'restrict' }),
  runNumber: integer('run_number').notNull(),
  status: text('status').notNull(),
  selectedConnectionId: text('selected_connection_id').references(() => providerConnections.id),
  selectedModelId: text('selected_model_id').references(() => aiModels.id),
  startedAt: text('started_at').notNull().default("datetime('now')"),
  finishedAt: text('finished_at'),
  errorCode: text('error_code'),
  correlationId: text('correlation_id').notNull(),
});

// 13. Task Checkpoints
export const taskCheckpoints = sqliteTable('task_checkpoints', {
  id: text('id').primaryKey(),
  taskId: text('task_id').notNull().references(() => tasks.id, { onDelete: 'cascade' }),
  executionId: text('execution_id').references(() => agentExecutions.id, { onDelete: 'set null' }),
  checkpointNumber: integer('checkpoint_number').notNull(),
  workspaceRef: text('workspace_ref').notNull(),
  gitBranch: text('git_branch').notNull(),
  gitCommitSha: text('git_commit_sha').notNull(),
  dirtyWorktreeSummary: text('dirty_worktree_summary'),
  completedSteps: text('completed_steps'),
  pendingSteps: text('pending_steps'),
  changedFiles: text('changed_files'),
  testSummary: text('test_summary'),
  artifactRefs: text('artifact_refs'),
  createdAt: text('created_at').notNull().default("datetime('now')"),
});

// 14. Routing Logs
export const routingLogs = sqliteTable('routing_logs', {
  id: text('id').primaryKey(),
  executionId: text('execution_id').notNull().references(() => agentExecutions.id, { onDelete: 'cascade' }),
  modelId: text('model_id').references(() => aiModels.id),
  connectionId: text('connection_id').references(() => providerConnections.id),
  policyVersion: text('policy_version').notNull(),
  selectionReason: text('selection_reason').notNull(),
  fallbackFromLogId: text('fallback_from_log_id').references((): any => routingLogs.id),
  status: text('status').notNull(),
  createdAt: text('created_at').notNull().default("datetime('now')"),
});

// 15. Usage Records
export const usageRecords = sqliteTable('usage_records', {
  id: text('id').primaryKey(),
  executionId: text('execution_id').notNull().references(() => agentExecutions.id, { onDelete: 'cascade' }),
  providerId: text('provider_id').notNull().references(() => aiProviders.id),
  modelId: text('model_id').notNull().references(() => aiModels.id),
  inputTokens: integer('input_tokens'),
  outputTokens: integer('output_tokens'),
  totalTokens: integer('total_tokens'),
  estimatedCost: integer('estimated_cost'),
  currency: text('currency').default('USD'),
  measurementSource: text('measurement_source').notNull(),
  recordedAt: text('recorded_at').notNull().default("datetime('now')"),
});

// 16. Provider Incidents & Audit Events
export const providerIncidents = sqliteTable('provider_incidents', {
  id: text('id').primaryKey(),
  providerId: text('provider_id').notNull().references(() => aiProviders.id, { onDelete: 'cascade' }),
  connectionId: text('connection_id').references(() => providerConnections.id, { onDelete: 'set null' }),
  modelId: text('model_id').references(() => aiModels.id, { onDelete: 'set null' }),
  incidentType: text('incident_type').notNull(),
  severity: text('severity').notNull(),
  status: text('status').notNull(),
  openedAt: text('opened_at').notNull().default("datetime('now')"),
  resolvedAt: text('resolved_at'),
  sanitizedSummary: text('sanitized_summary').notNull(),
});

export const auditEvents = sqliteTable('audit_events', {
  id: text('id').primaryKey(),
  actorRef: text('actor_ref').notNull(),
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  correlationId: text('correlation_id').notNull(),
  sanitizedMetadata: text('sanitized_metadata'),
  createdAt: text('created_at').notNull().default("datetime('now')"),
});
