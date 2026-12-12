// GOBCB sandbox — self-check harness: runs endpoints and seeds in Node, without a browser.
// SANDBOX-ONLY tool. See selfcheck.mjs for how it is bundled and run.
//
//   const list = await api('GET', '/admin/api/v1/venues?pageOffset=0&pageSize=10');
//   ok('venue list is paged', list.status === 200 && list.data.totalCount === 3, describe(list));

import { bootSandbox, resetSandbox } from '../src/app/sandbox/bootstrap';
import { db } from '../src/app/sandbox/db';
import { HttpError, invoke, Method, registeredRoutes } from '../src/app/sandbox/router';

let passed = 0;
let failed = 0;

/** Load routes and seed data (idempotent). */
export function boot(): void {
  bootSandbox();
}

/** Restore the seed, e.g. between independent scenarios. */
export function reset(): void {
  resetSandbox();
}

/** Call an endpoint as the given roles (default: admin). Never throws on HTTP errors. */
export async function api(method: Method, url: string, body?: unknown, roles: string[] = ['admin']): Promise<{ status: number; data: any }> {
  try {
    return { status: 200, data: await invoke(method, url, { body, roles }) };
  } catch (error) {
    if (error instanceof HttpError) return { status: error.status, data: { title: error.message, ...error.extra } };
    throw error;
  }
}

/** Record one assertion. */
export function ok(name: string, condition: boolean, detail: unknown = ''): void {
  if (condition) passed += 1;
  else failed += 1;
  console.log(`${condition ? '  ok   ' : '  FAIL '} ${name}${condition ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail).slice(0, 600)}`}`);
}

/** Number of rows per table — a quick view of what the seed produced. */
export function counts(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const name of db.tableNames()) out[name] = db.table(name).rows.length;
  return out;
}

/** Registered endpoint labels, optionally for one service. */
export function routes(service?: string): string[] {
  return registeredRoutes().filter(r => !service || r.service === service).map(r => r.label);
}

/** Print the totals; sets a failing exit code when anything failed. */
export function summary(): void {
  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
}
