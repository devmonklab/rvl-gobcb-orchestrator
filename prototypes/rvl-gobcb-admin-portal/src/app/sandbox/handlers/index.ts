// GOBCB sandbox — every endpoint group, registered once at start-up.
// SANDBOX-ONLY file. Each group registers its own routes.

import { registerProgramEventRoutes } from './program-event';
import { registerProgramRoutes } from './program';
import { registerSupportUsersSiteRoutes } from './support-users-site';
import { registerTicketsReportsRoutes } from './tickets-reports';
import { registerVenueRoutes } from './venue';

export function registerAllRoutes(): void {
  registerVenueRoutes();
  registerProgramRoutes();
  registerProgramEventRoutes();
  registerTicketsReportsRoutes();
  registerSupportUsersSiteRoutes();
}
