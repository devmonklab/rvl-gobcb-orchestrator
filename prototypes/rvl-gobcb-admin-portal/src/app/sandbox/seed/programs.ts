// GOBCB sandbox — seed: programs (series/tournaments), their settings, venues and teams.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// A program is the tenant for its events. Names follow the examples in the user
// manual; teams, prefixes and charges are illustrative.

import { SandboxDb } from '../db';

/** A round badge with the short name — stands in for a logo/flag file in storage. */
export const badge = (label: string, color: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="46" fill="${color}" stroke="#ffffff" stroke-width="4"/><text x="48" y="58" font-family="Arial,Helvetica,sans-serif" font-size="${label.length > 2 ? 26 : 34}" font-weight="700" fill="#ffffff" text-anchor="middle">${label}</text></svg>`,
  )}`;

const settings = (programId: number, prefix: string) => ({
  id: programId,
  programId,
  paymentGateway: 2,
  limitedAvailabilityThreshold: 100,
  allowableMaximumOrderPerUser: 4,
  allowableMaximumSeatPerOrder: 4,
  ticketSellingStartFromHour: 240,
  ticketSellingStopFromHour: 6,
  ticketAvailableFromHour: 48,
  ticketNumberPrefix: prefix,
  vat: 15,
  isVatPercentage: true,
  serviceCharge: 5,
  isServiceChargePercentage: true,
  isVatInclusive: false,
});

const PROGRAMS = [
  { id: 1, name: 'Bangladesh vs Sri Lanka ODI Series 2027', shortName: 'BDSL', color: '#006A4E', startDateTime: '2027-01-22T12:00:00', endDateTime: '2027-01-31T22:00:00', venues: [1, 2], prefix: 'BDSL' },
  { id: 2, name: 'Bangladesh Premier League 2027', shortName: 'BPL', color: '#B5121B', startDateTime: '2027-01-06T18:30:00', endDateTime: '2027-02-10T23:00:00', venues: [1, 3], prefix: 'BPL' },
  { id: 3, name: 'Bangladesh vs West Indies Test Series 2026', shortName: 'BDWI', color: '#500778', startDateTime: '2026-10-20T10:00:00', endDateTime: '2026-11-15T18:00:00', venues: [1, 2], prefix: 'BDWI' },
];

const TEAMS: Record<number, [string, string, string][]> = {
  1: [['Bangladesh', 'BAN', '#006A4E'], ['Sri Lanka', 'SL', '#8D153A']],
  2: [
    ['Fortune Barishal', 'FBR', '#C62828'], ['Comilla Victorians', 'CV', '#F9A825'], ['Rangpur Riders', 'RR', '#1565C0'],
    ['Khulna Tigers', 'KT', '#EF6C00'], ['Chattogram Kings', 'CK', '#6A1B9A'], ['Dhaka Capitals', 'DC', '#00838F'], ['Sylhet Strikers', 'SS', '#2E7D32'],
  ],
  3: [['Bangladesh', 'BAN', '#006A4E'], ['West Indies', 'WI', '#6A1B9A']],
};

export function seedPrograms(db: SandboxDb): void {
  for (const program of PROGRAMS) {
    db.table('programs').insert({
      id: program.id,
      name: program.name,
      shortName: program.shortName,
      logo: badge(program.shortName, program.color),
      startDateTime: program.startDateTime,
      endDateTime: program.endDateTime,
      isActive: true,
      createdAt: '2026-11-02T10:00:00',
      updatedAt: '2026-11-02T10:00:00',
    });
    db.table('programSettings').insert(settings(program.id, program.prefix));
    program.venues.forEach((venueId, index) => {
      const venue = db.table('venues').get(venueId);
      db.table('programVenues').insert({
        id: program.id * 10 + index,
        programId: program.id,
        venueId,
        svgMapImage: venue?.svgMapImage ?? '',
        isSynced: true,
      });
    });
    for (const [name, shortName, color] of TEAMS[program.id] ?? []) {
      db.table('teams').insert({
        programId: program.id,
        name,
        shortName,
        logo: badge(shortName, color),
        isFlag: program.id !== 2,
        flag: badge(shortName, color),
        isActive: true,
      });
    }
  }
}
