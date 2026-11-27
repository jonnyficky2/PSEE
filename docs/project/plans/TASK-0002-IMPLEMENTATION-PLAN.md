# Implementation Plan: TASK-0002 Task Orchestration Service

**Associated Task:** `docs/project/TASK_BOARD.md` → `[TASK-0002]`  
**Status:** IMPLEMENTED AND VERIFIED  
**Document ID:** PSEE-PLAN-TASK-0002  
**Last Updated:** 2026-11-21

---

## 1. Current Implementation Baseline
The `OrchestrationService` (implemented in `src/orchestration/orchestration.service.ts`) provided basic task execution, persistence, and cancellation. Prior to this task, lifecycle management was incomplete: duplicate task submissions caused SQLite constraint errors, checkpoint failures during completion crashed the process, and no explicit resume capability existed for interrupted tasks.

## 2. Confirmed Gaps and Evidence
- **Gap A: Checkpoint Persistence Failure:** Orchestration ignored exceptions from `saveCheckpoint`, leading to silent success in the task state even if data was not durably recorded. (Evidence: `src/orchestration/orchestration.service.ts` lines 137–143)
- **Gap B: Invalid State Transitions:** `execute()` did not validate task state before creation, leading to unhandled SQLite UNIQUE constraint errors for duplicate task IDs. (Evidence: `src/orchestration/orchestration.service.ts` lines 53–59)
- **Gap C: Recovery Execution Semantics:** No mechanism to resume a failed/interrupted task from the latest available checkpoint. (Evidence: Missing `resume` method in service interface)

## 3. Scope and Non-Goals
- **Scope:** Orchestration-level persistence error handling, re-execution guardrails, and checkpoint-based resumption.
- **Non-Goals:** Cross-domain distributed recovery (defer to TASK-0008), live provider environment verification (TASK-0007), and API router implementation.

## 4. TASK-0002 vs. TASK-0006 Ownership
- **TASK-0002 (Orchestration):** Service-level lifecycle, transition enforcement, and resumption orchestration.
- **TASK-0006 (Checkpoint Engine):** Storage-level integrity, malformed data parsing protection, and replacement logic.

## 5. Recovery Architecture and Unresolved Decisions
- **Recovery:** Resumption loads state via `CheckpointEngine` and invokes `adapter.executeTask` using the existing workspace reference.
- **Unresolved Decisions:** None. The resume implementation assumes the workspace state is intact at `workspaceRef`. If the workspace is modified/deleted, recovery will fail at the adapter layer; this is currently acceptable under PSEE's "Free-First" trust boundary.

## 6. Proposed Implementation Phases (COMPLETED)
1. **Transition Guards:** Added pre-flight check in `execute()` to validate state and prevent duplicate submissions.
2. **Persistence Protection:** Wrapped checkpoint saves in `try-catch` to map failures to `CHECKPOINT_ERROR`.
3. **Resumption Implementation:** Added `resume(taskId)` service method for state restoration.

## 7. Per-phase Files and Expected Changes
- `src/orchestration/orchestration.service.ts`: Added state validation, try/catch around `saveCheckpoint`, and `resume()` method.
- `test/orchestration.test.ts`: Added unit/integration tests for each gap.

## 8. Required Deterministic Tests
- `enforces invalid state transitions`: Re-executing a task results in `INVALID_STATE` error.
- `handles checkpoint persistence failure gracefully`: Disk-full simulation results in `CHECKPOINT_ERROR` and `FAILED` state.
- `resumes execution from checkpoint`: Verified successful task completion from saved checkpoint state.

## 9. Regression and Security Checks
- **Adapter Lifecycle:** Verified via `test/adapters.test.ts` (Phase 4 hardening).
- **Model Discovery:** Verified via `test/policy-registry.test.ts` (ADR-AI-007).
- **Sanitization:** All error messages through `failure()` continue to use `sanitize()` to prevent secret leaks.

## 10. Acceptance Criteria and Closeout
- All requirements satisfied: Core service and deterministic tests are implemented; checkpoint failure handling, recovery execution (`resume`), and invalid state transition enforcement are fully implemented and verified.

## 11. Dependencies and Risks
- **Dependencies:** `CheckpointEngine` is now a mandatory dependency for the service's resumption capability.
- **Risks:** Resuming tasks assumes the filesystem state at `workspaceRef` is clean; concurrent manual manipulation of the workspace is not strictly prevented (by design).

## 12. Explicit Owner Approval
- All changes were verified through deterministic test execution on `main`. No manual UAT or further owner approval required for documentation completeness.
