// SANDBOX-ONLY: the production build is a sandbox build too (see sandbox-config.ts).
// Whichever configuration is compiled, the prototype can only talk to its own in-memory
// backend — never deploy it.
import { sandboxConfig } from './sandbox-config';

export const environment = { ...sandboxConfig, production: true };
