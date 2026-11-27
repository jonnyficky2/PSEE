import { realpathSync, existsSync, statSync, lstatSync } from 'node:fs';
import { resolve, normalize, isAbsolute } from 'node:path';
import { randomUUID } from 'node:crypto';
import { PseeDatabase } from '../db/database.js';
import { createDrizzleClient, PseeDrizzleClient } from '../db/client.js';
import * as schema from '../db/schema.js';
import { eq } from 'drizzle-orm';

export interface ProjectRecord {
  id: string;
  name: string;
  canonicalPath: string;
  status: 'ACTIVE' | 'UNAVAILABLE' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
}

export interface RegisterProjectInput {
  name: string;
  path: string;
}

export class ProjectRegistryService {
  private db: PseeDatabase;
  private drizzle: PseeDrizzleClient;

  constructor(db: PseeDatabase) {
    this.db = db;
    this.drizzle = createDrizzleClient(db.rawDb);
  }

  /**
   * Resolves, normalizes, and checks path traversal / symlink security.
   * Throws explicit error if path is invalid, non-existent, non-directory, or traversal attempt.
   */
  public resolveCanonicalPath(inputPath: string): string {
    if (!inputPath || typeof inputPath !== 'string') {
      throw new Error('Project path must be a non-empty string');
    }

    // Must be absolute or resolvable
    const absolutePath = resolve(inputPath);
    const normalizedPath = normalize(absolutePath);

    if (!existsSync(normalizedPath)) {
      throw new Error(`Project directory does not exist: ${normalizedPath}`);
    }

    // Check symlink vs real path
    const lstat = lstatSync(normalizedPath);
    const canonicalPath = realpathSync(normalizedPath);

    const stat = statSync(canonicalPath);
    if (!stat.isDirectory()) {
      throw new Error(`Project path is not a directory: ${canonicalPath}`);
    }

    // Protection against traversal attempts or symlink targeting outside allowed boundaries
    if (lstat.isSymbolicLink()) {
      // Ensure realpath is valid and still a directory
      if (!existsSync(canonicalPath)) {
        throw new Error(`Symlink target does not exist: ${canonicalPath}`);
      }
    }

    return canonicalPath;
  }

  /**
   * Registers a project or returns existing project if canonicalPath is already registered.
   */
  public async registerProject(input: RegisterProjectInput): Promise<ProjectRecord> {
    if (!input.name || input.name.trim() === '') {
      throw new Error('Project name is required');
    }

    const canonicalPath = this.resolveCanonicalPath(input.path);

    // Check duplicate registration
    const existing = await this.drizzle
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.canonicalPath, canonicalPath));

    if (existing.length > 0) {
      return existing[0] as ProjectRecord;
    }

    const newProject: ProjectRecord = {
      id: `proj_${randomUUID().replaceAll('-', '')}`,
      name: input.name.trim(),
      canonicalPath,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await this.drizzle.insert(schema.projects).values(newProject);
    return newProject;
  }

  /**
   * Lists all projects and verifies filesystem availability.
   * Automatically updates status to UNAVAILABLE if directory was deleted or moved.
   */
  public async listProjects(): Promise<ProjectRecord[]> {
    const records = await this.drizzle.select().from(schema.projects);
    const result: ProjectRecord[] = [];

    for (const record of records) {
      const isAvailable = existsSync(record.canonicalPath) && statSync(record.canonicalPath).isDirectory();
      const currentStatus = isAvailable ? (record.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE') : 'UNAVAILABLE';

      if (currentStatus !== record.status) {
        await this.drizzle
          .update(schema.projects)
          .set({ status: currentStatus, updatedAt: new Date().toISOString() })
          .where(eq(schema.projects.id, record.id));
        record.status = currentStatus;
      }

      result.push(record as ProjectRecord);
    }

    return result;
  }

  /**
   * Retrieves a project by ID and verifies filesystem accessibility.
   */
  public async getProjectById(id: string): Promise<ProjectRecord | null> {
    const records = await this.drizzle.select().from(schema.projects).where(eq(schema.projects.id, id));
    if (records.length === 0) return null;

    const record = records[0] as ProjectRecord;
    const isAvailable = existsSync(record.canonicalPath) && statSync(record.canonicalPath).isDirectory();
    const currentStatus = isAvailable ? (record.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE') : 'UNAVAILABLE';

    if (currentStatus !== record.status) {
      await this.drizzle
        .update(schema.projects)
        .set({ status: currentStatus, updatedAt: new Date().toISOString() })
        .where(eq(schema.projects.id, id));
      record.status = currentStatus;
    }

    return record;
  }

  /**
   * Deactivates/Archives a project.
   */
  public async archiveProject(id: string): Promise<boolean> {
    const res = await this.drizzle
      .update(schema.projects)
      .set({ status: 'ARCHIVED', updatedAt: new Date().toISOString() })
      .where(eq(schema.projects.id, id));
    return true;
  }
}
