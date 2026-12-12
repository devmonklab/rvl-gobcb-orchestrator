// SANDBOX-ONLY: local configuration (see sandbox-config.ts).
import { sandboxConfig } from './sandbox-config';

export const environment = { ...sandboxConfig, production: false };
