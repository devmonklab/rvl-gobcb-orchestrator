// GOBCB sandbox — the seed data, applied in order by db.reset().
// SANDBOX-ONLY file. Order matters: events use the users' checkers, bookings use
// the events' prices, issues use the bookings' orders.

import { resetDemoPasswords } from '../auth';
import { SandboxDb } from '../db';
import { seedBookings } from './bookings';
import { seedEvents } from './events';
import { seedPrograms } from './programs';
import { seedSite } from './site';
import { seedSupport } from './support';
import { seedUsers } from './users';
import { seedVenues } from './venues';

export function registerSeeds(db: SandboxDb): void {
  db.seed(() => resetDemoPasswords());
  db.seed(seedVenues);
  db.seed(seedPrograms);
  db.seed(seedUsers);
  db.seed(seedEvents);
  db.seed(seedBookings);
  db.seed(seedSupport);
  db.seed(seedSite);
}
