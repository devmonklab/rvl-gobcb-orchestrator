// GOBCB sandbox — in-memory database standing in for the backend services.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// State lives in memory: a page reload (or "Reset demo data" in the profile menu)
// restores the seed. Tables are loose rows keyed by `id`; row shapes mirror the
// backend DTOs the portal already consumes, so handlers can return rows as-is.

/**
 * A stored row. Always has `id`. Untyped on purpose: rows mirror backend DTOs and the
 * project's `noPropertyAccessFromIndexSignature` would otherwise force `row['name']`
 * bracket access throughout the handlers.
 */
export type Row = any;

export class Table {
  rows: Row[] = [];
  private seq = 0;

  /** Next id in the table's own sequence (1, 2, 3 …). */
  nextId(): number {
    return ++this.seq;
  }

  all(): Row[] {
    return this.rows;
  }

  /** Find by id; accepts the string ids some resources use (event ids, user subs). */
  get(id: number | string | null | undefined): Row | undefined {
    if (id === null || id === undefined || id === '') return undefined;
    return this.rows.find(r => String(r.id) === String(id));
  }

  where(predicate: (row: Row) => boolean): Row[] {
    return this.rows.filter(predicate);
  }

  first(predicate: (row: Row) => boolean): Row | undefined {
    return this.rows.find(predicate);
  }

  some(predicate: (row: Row) => boolean): boolean {
    return this.rows.some(predicate);
  }

  /** Insert a row; gives it the next id unless the seed pins one. */
  insert(row: Row): Row {
    const full: Row = { ...row };
    if (full.id === undefined || full.id === null || full.id === 0) {
      full.id = this.nextId();
    } else {
      this.seq = Math.max(this.seq, Number(full.id));
    }
    this.rows.push(full);
    return full;
  }

  /** Insert many rows, keeping the given order. */
  insertMany(rows: Row[]): Row[] {
    return rows.map(r => this.insert(r));
  }

  update(id: number | string | null | undefined, patch: Record<string, any>): Row | undefined {
    const row = this.get(id);
    if (!row) return undefined;
    Object.assign(row, patch);
    return row;
  }

  remove(id: number | string | null | undefined): boolean {
    const index = this.rows.findIndex(r => String(r.id) === String(id));
    if (index < 0) return false;
    this.rows.splice(index, 1);
    return true;
  }

  removeWhere(predicate: (row: Row) => boolean): number {
    const before = this.rows.length;
    this.rows = this.rows.filter(r => !predicate(r));
    return before - this.rows.length;
  }
}

type Seeder = (db: SandboxDb) => void;

export class SandboxDb {
  private tables = new Map<string, Table>();
  private seeders: Seeder[] = [];

  /** Get a table, creating it on first use. */
  table(name: string): Table {
    let table = this.tables.get(name);
    if (!table) {
      table = new Table();
      this.tables.set(name, table);
    }
    return table;
  }

  /** Register a seed function; called in registration order by reset(). */
  seed(seeder: Seeder): void {
    this.seeders.push(seeder);
  }

  /** Drop everything and restore the seed data. */
  reset(): void {
    this.tables.clear();
    for (const seed of this.seeders) seed(this);
  }

  tableNames(): string[] {
    return [...this.tables.keys()].sort();
  }
}

export const db = new SandboxDb();

/** Append an entry to the global activity log (Admin service `activity-log`). */
export function logActivity(
  entry: {
    serviceName: string;
    entityName: string;
    action?: string;
    entityId?: number | string;
    programId?: number;
    details?: string;
    by?: string;
  },
): Row {
  const actor = entry.by ?? 'System';
  const now = new Date().toISOString();
  return db.table('activityLogs').insert({
    serviceName: entry.serviceName,
    entityName: entry.entityName,
    action: entry.action ?? `${entry.serviceName} ${entry.entityName}`.trim(),
    entityId: entry.entityId,
    programId: entry.programId ?? 0,
    details: entry.details ?? '',
    userName: actor,
    createdAt: now,
    createdBy: actor,
    updatedAt: now,
    updatedBy: actor,
  });
}
