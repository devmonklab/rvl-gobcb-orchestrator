// GOBCB sandbox — start-up and reset for the in-memory backend.
// SANDBOX-ONLY file: none of this exists in the real portal.

import { db } from './db';
import { registerAllRoutes } from './handlers';
import { registeredRoutes, requestLog, unsupportedCalls } from './router';
import { registerSeeds } from './seed';

let booted = false;

/** Register the routes and load the seed. Runs once, when the interceptor is first imported. */
export function bootSandbox(): void {
  if (booted) return;
  booted = true;
  registerAllRoutes();
  registerSeeds(db);
  db.reset();
  // Console access for anyone reviewing the prototype: the unanswered calls, the answered ones,
  // the route list, a reset.
  if (typeof window !== 'undefined') {
    (window as any).__gobcbSandbox = {
      /** Calls the sandbox has no route for — should stay empty while walking the in-scope journeys. */
      unsupported: unsupportedCalls,
      /** The last 500 answered calls: method, URL and status. */
      log: requestLog,
      routes: registeredRoutes,
      reset: resetSandbox,
    };
  }
}

/** "Reset demo data": restore the seed and the default passwords. */
export function resetSandbox(): void {
  db.reset();
}
