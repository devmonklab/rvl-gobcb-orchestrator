// GOBCB sandbox — seed: events with pricing, settings and checker gate assignment.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Program 1 keeps the manual's 1st ODI published at Mirpur and a 2nd ODI as a draft,
// so Zahur Ahmed Chowdhury stays unlocked for the venue-layout demo. Program 2 has a
// published BPL match at Sylhet whose ticket-selling window is already open (venue
// answers has-running-events = true). Program 3 keeps two finished Tests as the
// "past" data for reports. Every published event carries eventSettings, priced
// eventVenueDetails and (through seedProgramVenuesDetails) priced programVenueDetails.

import { SandboxDb } from '../db';
import { seatCount } from '../rules/capacity';

type Row = any;

const T = (db: SandboxDb, name: string) => db.table(name);

// Stable GUID strings for the events (the portal uses them for settings, gallery
// details and the ticketing service); segments carry their own GUIDs.
const EVENTS: Array<{
  id: number;
  eventId: string;
  programId: number;
  venueId: number;
  name: string;
  startDateTime: string;
  endDateTime: string;
  isPublished: boolean;
  segmentName: string;
  team1Id: number | null;
  team2Id: number | null;
  cover: string;
}> = [
  {
    id: 1, eventId: 'e1b80d2a-4c11-4d3e-9a70-000000000001', programId: 1, venueId: 1,
    name: 'Bangladesh vs Sri Lanka · 1st ODI', startDateTime: '2027-01-22T12:00:00', endDateTime: '2027-01-22T20:00:00',
    isPublished: true, segmentName: 'Bangladesh vs Sri Lanka · 1st ODI', team1Id: 1, team2Id: 2, cover: 'eventcover-odi1.svg',
  },
  {
    id: 2, eventId: 'e1b80d2a-4c11-4d3e-9a70-000000000002', programId: 1, venueId: 2,
    name: 'Bangladesh vs Sri Lanka · 2nd ODI', startDateTime: '2027-01-25T12:00:00', endDateTime: '2027-01-25T20:00:00',
    isPublished: false, segmentName: 'Bangladesh vs Sri Lanka · 2nd ODI', team1Id: 1, team2Id: 2, cover: 'eventcover-odi2.svg',
  },
  {
    id: 3, eventId: 'b3f1c9d7-88a2-4f5b-b1c4-000000000003', programId: 2, venueId: 3,
    name: 'Fortune Barishal vs Comilla Victorians', startDateTime: '', endDateTime: '', // start = reset time + 2 days
    isPublished: true, segmentName: 'Match 1 · Fortune Barishal vs Comilla Victorians', team1Id: 3, team2Id: 4, cover: 'eventcover-bpl1.svg',
  },
  {
    id: 4, eventId: 'b3f1c9d7-88a2-4f5b-b1c4-000000000004', programId: 2, venueId: 1,
    name: 'Rangpur Riders vs Khulna Tigers', startDateTime: '2027-01-10T18:30:00', endDateTime: '2027-01-10T22:30:00',
    isPublished: false, segmentName: 'Match 2 · Rangpur Riders vs Khulna Tigers', team1Id: 5, team2Id: 6, cover: 'eventcover-bpl2.svg',
  },
  {
    id: 5, eventId: 'c9d4e7f2-1122-4a6b-8e55-000000000005', programId: 3, venueId: 1,
    name: 'Bangladesh vs West Indies · 1st Test', startDateTime: '2026-10-24T10:00:00', endDateTime: '2026-10-28T18:00:00',
    isPublished: true, segmentName: 'Bangladesh vs West Indies · 1st Test', team1Id: 11, team2Id: 12, cover: 'eventcover-test1.svg',
  },
  {
    id: 6, eventId: 'c9d4e7f2-1122-4a6b-8e55-000000000006', programId: 3, venueId: 2,
    name: 'Bangladesh vs West Indies · 2nd Test', startDateTime: '2026-11-06T10:00:00', endDateTime: '2026-11-10T18:00:00',
    isPublished: true, segmentName: 'Bangladesh vs West Indies · 2nd Test', team1Id: 11, team2Id: 12, cover: 'eventcover-test2.svg',
  },
];

const SETTINGS: Record<number, { prefix: string }> = {
  1: { prefix: 'BDSL' },
  2: { prefix: 'BDSL' },
  3: { prefix: 'BPL' },
  4: { prefix: 'BPL' },
  5: { prefix: 'BDWI' },
  6: { prefix: 'BDWI' },
};

/** BDT price per level, keyed by gallery name (matches the venue seed names). */
const PRICES: Record<string, number | Record<string, number>> = {
  'Northern Gallery': 500,
  'Eastern Gallery': 400,
  'Southern Gallery': 300,
  'Grand Stand': { Upper: 1500, Lower: 2500 },
  'International Gallery North': { Lower: 3000 },
  'International Gallery South': { Lower: 5000 },
  'International Lounge North': { Upper: 8000 },
  'International Lounge South': { Upper: 8000 },
  'Club House North': 1200,
  'Club House South': 1200,
  'Club House Zero Waste Zone': 800,
  'Grand Stand East': { Default: 2500 },
  'Grand Stand West': { Default: 1500 },
  'Shaheed Abu Sayed Stand': 600,
  'Western Gallery': 700,
  'Club House East': 1200,
  'Club House West': 1200,
  'Roof Top': { East: 900, West: 700 },
  'Zero Waste Zone': 500,
  'Director Enclosures': { Upper: 5000 },
  'Club House': { 'A1 to E1': 3000 },
  'Turab Stand': 800,
  'Green Hill Area': 500,
};

const priceFor = (galleryName: string, levelName: string): number => {
  const entry = PRICES[galleryName];
  if (typeof entry === 'number') return entry;
  return (entry && entry[levelName]) ?? 0;
};

/** A round badge standing in for an uploaded cover image. */
const coverBadge = (label: string, color: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><rect width="320" height="180" rx="12" fill="${color}"/><text x="160" y="100" font-family="Arial,Helvetica,sans-serif" font-size="26" font-weight="700" fill="#ffffff" text-anchor="middle">${label}</text></svg>`,
  )}`;

const COVERS: Record<number, string> = {
  1: coverBadge('BAN vs SL · 1st ODI', '#006A4E'),
  2: coverBadge('BAN vs SL · 2nd ODI', '#006A4E'),
  3: coverBadge('FBR vs CV · Sylhet', '#B5121B'),
  4: coverBadge('RR vs KT · Mirpur', '#B5121B'),
  5: coverBadge('BAN vs WI · 1st Test', '#500778'),
  6: coverBadge('BAN vs WI · 2nd Test', '#500778'),
};

/**
 * The program's own copy of each mapped venue's layout: one row per level with the
 * venue's active/sellable/seat-mapped flags, seats and an illustrative BDT price
 * (the portal sets these on the Program Venue Details page).
 */
function seedProgramVenuesDetails(db: SandboxDb): void {
  for (const pv of T(db, 'programVenues').rows) {
    for (const level of T(db, 'blockLevels').where(l => l.venueId === pv.venueId)) {
      const gallery = T(db, 'venueGalleries').get(level.venueGalleryId);
      const block = T(db, 'galleryBlocks').get(level.galleryBlockId);
      T(db, 'programVenueDetails').insert({
        programId: pv.programId,
        venueId: pv.venueId,
        venueGallaryId: gallery?.id,
        galleryBlockId: block?.id,
        blockLevelId: level.id,
        isGalleryActive: !!gallery?.isActive,
        isGallerySellable: gallery?.isSellable !== false,
        isSeatMappedInGallery: !!gallery?.isSeatMapped,
        isBlockActive: !!block?.isActive,
        isBlockSellable: block?.isSellable !== false,
        isSeatMappedInBlock: !!block?.isSeatMapped,
        isLevelActive: level.isActive !== false,
        isLevelSellable: level.isSellable !== false,
        isSeatMappedInLevel: !!level.isSeatMapped,
        seatingCapacity: seatCount(level),
        hasSeats: !!level.hasSeats,
        seats: level.seats ?? null,
        pricePerSeat: priceFor(gallery?.name ?? '', level.name ?? ''),
        isSynced: true,
      });
    }
  }
}

/**
 * Copy each sellable, active level of the program's venue copy into eventVenueDetails
 * (EventManager.CreateAsync → GenerateEventVenueDetails). Seeded published events get
 * the program copy's prices; drafts start at 0 like a fresh create.
 */
function seedEventVenueDetails(db: SandboxDb): void {
  for (const event of T(db, 'events').rows) {
    for (const detail of T(db, 'programVenueDetails').where(
      d => Number(d.programId) === Number(event.programId) && Number(d.venueId) === Number(event.venueId) && d.isGalleryActive && d.isBlockActive && d.isLevelActive && d.isLevelSellable,
    )) {
      const gallery = T(db, 'venueGalleries').get(detail.venueGallaryId);
      const block = T(db, 'galleryBlocks').get(detail.galleryBlockId);
      const level = T(db, 'blockLevels').get(detail.blockLevelId);
      T(db, 'eventVenueDetails').insert({
        eventId: event.eventId,
        venueId: event.venueId,
        venueGalleryId: detail.venueGallaryId,
        galleryBlockId: detail.galleryBlockId,
        blockLevelId: detail.blockLevelId,
        pricePerSeat: event.isPublished ? detail.pricePerSeat : 0,
        seatingCapacity: detail.seatingCapacity,
        hasSeats: detail.hasSeats,
        seats: detail.seats,
        galleryName: gallery?.name ?? '',
        blockName: block?.name ?? '',
        levelName: level?.name ?? '',
        isGalleryActive: detail.isGalleryActive,
        isGallerySellable: detail.isGallerySellable,
        isSeatMappedInGallery: detail.isSeatMappedInGallery,
        isBlockActive: detail.isBlockActive,
        isBlockSellable: detail.isBlockSellable,
        isSeatMappedInBlock: detail.isSeatMappedInBlock,
        isLevelActive: detail.isLevelActive,
        isLevelSellable: detail.isLevelSellable,
        isSeatMappedInLevel: detail.isSeatMappedInLevel,
      });
    }
  }
}

/** Two complimentary holds and one release on the 1st ODI, as the manual's demo shows. */
function seedSeatReservations(db: SandboxDb): void {
  const odi = T(db, 'events').get(1);
  if (!odi) return;
  const level = (galleryName: string): any =>
    T(db, 'eventVenueDetails').first(d => d.eventId === odi.eventId && d.galleryName === galleryName);
  const grandLower = level('Grand Stand') && T(db, 'eventVenueDetails').first(d => d.eventId === odi.eventId && d.galleryName === 'Grand Stand' && d.levelName === 'Lower');
  const northern = level('Northern Gallery');
  const seats = (prefix: string, from: number, to: number): string =>
    Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`).join(',');

  const rows = [];
  if (grandLower) {
    rows.push({
      publicId: 'a1c3e5b0-1111-4c2d-9e3f-00000000a001',
      eventId: odi.eventId,
      eventNumericId: odi.id,
      programId: odi.programId,
      galleryId: grandLower.venueGalleryId,
      blockId: grandLower.galleryBlockId,
      blockLevelId: grandLower.blockLevelId,
      type: 'Complimentary',
      reservationCategory: 'DigitalPrint',
      numberOfSeats: 20,
      action: 'Reserved',
      remainingReservedSeat: 20,
      hasSeats: true,
      seats: seats('A', 1, 20),
      availableSeats: seats('A', 1, 20).split(','),
      reservationNumber: 'RES-000001',
      createdAt: '2026-12-01T11:00:00',
      createdBy: 'Farhana Akter',
    });
  }
  if (northern) {
    rows.push({
      publicId: 'a1c3e5b0-2222-4c2d-9e3f-00000000a002',
      eventId: odi.eventId,
      eventNumericId: odi.id,
      programId: odi.programId,
      galleryId: northern.venueGalleryId,
      blockId: northern.galleryBlockId,
      blockLevelId: northern.blockLevelId,
      type: 'Partner',
      reservationCategory: 'Printing',
      numberOfSeats: 100,
      action: 'Reserved',
      remainingReservedSeat: 100,
      hasSeats: false,
      seats: null,
      availableSeats: [],
      reservationNumber: 'RES-000002',
      createdAt: '2026-12-02T14:30:00',
      createdBy: 'Farhana Akter',
    });
  }
  const inserted = rows.map(row => T(db, 'seatReservations').insert(row));
  // Part of the complimentary block was released back to the pool.
  if (inserted[0]) {
    T(db, 'seatReservations').insert({
      publicId: 'a1c3e5b0-3333-4c2d-9e3f-00000000a003',
      eventId: odi.eventId,
      eventNumericId: odi.id,
      programId: odi.programId,
      galleryId: inserted[0].galleryId,
      blockId: inserted[0].blockId,
      blockLevelId: inserted[0].blockLevelId,
      type: null,
      reservationCategory: null,
      releaseCategory: 'ReservedOnly',
      numberOfSeats: 5,
      action: 'Released',
      remainingReservedSeat: 0,
      hasSeats: true,
      seats: seats('A', 16, 20),
      availableSeats: seats('A', 16, 20).split(','),
      reservationId: inserted[0].id,
      reservationNumber: 'RES-000001',
      createdAt: '2026-12-03T09:15:00',
      createdBy: 'Farhana Akter',
    });
    inserted[0].remainingReservedSeat = 15;
    inserted[0].availableSeats = seats('A', 1, 15).split(',');
  }
}

/**
 * Gate assignment for the 1st ODI (Karim Hasan at Mirpur's Southern Entry Gate 1) and
 * the Sylhet match. Anchored on the seeded ticketCheckers rows when the users seed is
 * present; skipped silently otherwise.
 */
function seedCheckerGates(db: SandboxDb): void {
  const checkers = T(db, 'ticketCheckers').rows;
  if (!checkers.length) return;

  const assign = (event: any, gateName: string): void => {
    const gates = T(db, 'entryGates').where(g => Number(g.venueId) === Number(event.venueId) && g.name === gateName);
    if (!gates.length) return;
    const karim = checkers.find(c => String(c.name ?? '').toLowerCase().includes('karim')) ?? checkers[0];
    const galleries = [...new Set(gates.map(g => T(db, 'venueGalleries').get(g.venueGalleryId)?.name ?? ''))];
    if (T(db, 'ticketCheckerGates').some(g => g.eventId === event.eventId && g.gateName === gateName)) return;
    T(db, 'ticketCheckerGates').insert({
      eventId: event.eventId,
      eventNumericId: event.id,
      programId: event.programId,
      venueId: event.venueId,
      gateId: gates[0].id,
      gateIds: gates.map(g => g.id),
      gateName,
      galleryNames: galleries.join(','),
      checkerIds: [karim.userId],
      users: [{ userId: karim.userId, name: karim.name, phone: karim.phone, isActive: karim.isActive !== false, isDownloadEnable: false }],
      createdAt: '2026-12-05T10:00:00',
    });
  };

  const odi = T(db, 'events').get(1);
  if (odi) assign(odi, 'Southern Entry Gate 1');
  const bpl = T(db, 'events').get(3);
  if (bpl) {
    const gate = T(db, 'entryGates').first(g => g.venueId === bpl.venueId && g.isActive);
    if (gate) assign(bpl, gate.name);
  }
}

/** Ticket attributes (the on-ticket field list and its order) for programs 1 and 2. */
function seedTicketAttributes(db: SandboxDb): void {
  const attributes = (programId: number): Row => ({
    programId,
    ShowGallery: true,
    ShowBlock: true,
    ShowLevelRow: true,
    ShowEntryGate: true,
    ShowMiniGate: false,
    ShowVenueName: true,
    ShowSegmentDateTime: true,
    GalleryPriority: 1,
    BlockPriority: 2,
    LevelRowPriority: 3,
    EntryGatePriority: 4,
    MiniGatePriority: 5,
  });
  T(db, 'ticketAttributes').insert({ id: 1, ...attributes(1) });
  T(db, 'ticketAttributes').insert({ id: 2, ...attributes(2) });
}

/**
 * Ticket layouts for every (program, venue) pair a published event uses — publish
 * requires a published layout per active gallery. Sample PDFs from assets/sandbox/
 * ticket-layouts stand in for the uploaded template files.
 */
function seedTicketLayouts(db: SandboxDb): void {
  const ASSET = (file: string): string => `assets/sandbox/ticket-layouts/${file}`;
  const pairs: Array<{ programId: number; venueId: number }> = [];
  for (const event of T(db, 'events').rows) {
    if (!event.isPublished) continue;
    if (!pairs.some(p => p.programId === event.programId && p.venueId === event.venueId)) {
      pairs.push({ programId: event.programId, venueId: event.venueId });
    }
  }
  let id = 0;
  for (const pair of pairs) {
    for (const gallery of T(db, 'venueGalleries').where(g => g.venueId === pair.venueId)) {
      id += 1;
      const complimentary = id % 2 === 1;
      T(db, 'ticketLayouts').insert({
        id,
        ticketLayoutName: `${complimentary ? 'Complimentary' : 'Partner'} · ${gallery.name}`,
        programId: pair.programId,
        venueId: pair.venueId,
        venueGalleryId: gallery.id,
        ticketType: complimentary ? 'Complimentary' : 'Partner Sale',
        defaultText: complimentary ? 'Complimentary ticket. Not for sale.' : '',
        isPublished: true,
        singleSegmentUserTicketPreviewUrl: ASSET('ticket-default.pdf'),
        multipleSegmentUserTicketPreviewUrl: ASSET('user-portal.pdf'),
        singleSegmentPartnerTicketPreviewUrl: ASSET('ticket-default.pdf'),
        multipleSegmentPartnerTicketPreviewUrl: ASSET('complimentary-sale.pdf'),
        singleSegmentComplimentaryTicketPreviewUrl: ASSET('complimentary-default.pdf'),
        multipleSegmentComplimentaryTicketPreviewUrl: ASSET('complimentary-sale.pdf'),
        backPageTicketUrl: ASSET('backside.pdf'),
        createdAt: '2026-11-20T09:00:00',
      });
    }
  }
  // One unpublished draft for the ticket-layout demo (program 2 at Mirpur).
  const demoGallery = T(db, 'venueGalleries').first(g => g.venueId === 1);
  if (demoGallery) {
    T(db, 'ticketLayouts').insert({
      id: ++id,
      ticketLayoutName: `Complimentary · ${demoGallery.name} (Draft)`,
      programId: 2,
      venueId: 1,
      venueGalleryId: demoGallery.id,
      ticketType: 'Complimentary',
      defaultText: '',
      isPublished: false,
      singleSegmentUserTicketPreviewUrl: '',
      multipleSegmentUserTicketPreviewUrl: '',
      singleSegmentPartnerTicketPreviewUrl: '',
      multipleSegmentPartnerTicketPreviewUrl: '',
      singleSegmentComplimentaryTicketPreviewUrl: '',
      multipleSegmentComplimentaryTicketPreviewUrl: '',
      backPageTicketUrl: '',
      createdAt: '2026-12-08T15:00:00',
    });
  }
}

/** A handful of log entries so the global and per-event activity tabs are not empty. */
function seedActivityLogs(db: SandboxDb): void {
  const entries: Array<{
    serviceName: string; entityName: string; action: string; entityId: number | string; programId?: number;
    details?: string; by: string; at: string; newValues?: Record<string, unknown>; oldValues?: Record<string, unknown>;
    entityContext?: Record<string, unknown>;
  }> = [
    { serviceName: 'Program', entityName: 'Program', action: 'Program created', entityId: 1, programId: 1, details: 'Bangladesh vs Sri Lanka ODI Series 2027', by: 'Mahmudul Hasan', at: '2026-11-02T10:00:00', newValues: { Name: 'Bangladesh vs Sri Lanka ODI Series 2027', ShortName: 'BDSL' }, entityContext: { ProgramId: 1 } },
    { serviceName: 'ProgramVenueDetails', entityName: 'ProgramVenueDetails', action: 'Synced', entityId: 1, programId: 1, details: 'Mirpur Cricket Stadium synced for BDSL', by: 'Farhana Akter', at: '2026-11-21T09:30:00', entityContext: { ProgramId: 1, VenueId: 1 } },
    { serviceName: 'Events', entityName: 'Event', action: 'Event created', entityId: 1, programId: 1, details: 'Bangladesh vs Sri Lanka · 1st ODI', by: 'Farhana Akter', at: '2026-12-01T10:05:00', newValues: { Name: 'Bangladesh vs Sri Lanka · 1st ODI', StartDateTime: '2027-01-22T12:00:00', EndDateTime: '2027-01-22T20:00:00' }, entityContext: { EventId: 'e1b80d2a-4c11-4d3e-9a70-000000000001', ProgramId: 1 } },
    { serviceName: 'Events', entityName: 'Event', action: 'Event published', entityId: 1, programId: 1, details: 'Bangladesh vs Sri Lanka · 1st ODI published', by: 'Mahmudul Hasan', at: '2026-12-01T11:00:00', newValues: { IsPublished: true }, oldValues: { IsPublished: false }, entityContext: { EventId: 'e1b80d2a-4c11-4d3e-9a70-000000000001', ProgramId: 1 } },
    { serviceName: 'Booking', entityName: 'SeatReservation', action: 'Reserved', entityId: 1, programId: 1, details: 'RES-000001 · 20 Complimentary seats on Grand Stand Lower', by: 'Farhana Akter', at: '2026-12-01T11:00:00', newValues: { NumberOfSeats: 20, Type: 'Complimentary', Action: 'Reserved' }, entityContext: { EventId: 'e1b80d2a-4c11-4d3e-9a70-000000000001', ProgramId: 1 } },
    { serviceName: 'Booking', entityName: 'EventCapacityAdjustment', action: 'Allocated', entityId: 1, programId: 1, details: '150 seats allocated on Eastern Gallery', by: 'Farhana Akter', at: '2026-12-01T12:00:00', newValues: { TicketingCapacity: 150, Action: 'Allocate' }, entityContext: { EventId: 'e1b80d2a-4c11-4d3e-9a70-000000000001', ProgramId: 1 } },
    { serviceName: 'Events', entityName: 'EventSettings', action: 'Event settings updated', entityId: 1, programId: 1, details: 'Ticket selling window set to 10d', by: 'Mahmudul Hasan', at: '2026-12-02T08:20:00', newValues: { TicketSellingStartFromHour: 240 }, oldValues: { TicketSellingStartFromHour: 96 }, entityContext: { EventId: 'e1b80d2a-4c11-4d3e-9a70-000000000001', ProgramId: 1 } },
    { serviceName: 'TicketCheckerGate', entityName: 'TicketCheckerGateUser', action: 'Assigned', entityId: 1, programId: 1, details: 'Karim Hasan assigned to Southern Entry Gate 1', by: 'Mahmudul Hasan', at: '2026-12-05T10:00:00', newValues: { Name: 'Karim Hasan', IsDownloadEnable: false }, entityContext: { EventId: 'e1b80d2a-4c11-4d3e-9a70-000000000001', ProgramId: 1 } },
    { serviceName: 'RaffleDraw', entityName: 'RaffleDraw', action: 'Added', entityId: 1, programId: 1, details: 'Winner BDSL01-00000105 added', by: 'Mahmudul Hasan', at: '2026-12-06T17:45:00', newValues: { TicketNumber: 'BDSL01-00000105', TicketType: 'User' }, entityContext: { EventId: 'e1b80d2a-4c11-4d3e-9a70-000000000001', ProgramId: 1 } },
  ];
  const logs = T(db, 'activityLogs');
  for (const entry of entries) {
    logs.insert({
      serviceName: entry.serviceName,
      entityName: entry.entityName,
      action: entry.action,
      entityId: entry.entityId,
      programId: entry.programId ?? 0,
      details: entry.details ?? '',
      userName: entry.by,
      userId: entry.by === 'System' ? 'system' : entry.by,
      oldValues: entry.oldValues ? JSON.stringify(entry.oldValues) : null,
      newValues: entry.newValues ? JSON.stringify(entry.newValues) : null,
      entityContext: entry.entityContext ? JSON.stringify(entry.entityContext) : null,
      createdAt: entry.at,
      updatedAt: entry.at,
      createdBy: entry.by,
      updatedBy: entry.by,
    });
  }
}

/** A raffle winner on the 1st ODI, so the tab shows one record. */
function seedRaffleDraw(db: SandboxDb): void {
  const odi = T(db, 'events').get(1);
  if (!odi) return;
  T(db, 'raffleDraws').insert({
    eventId: odi.id,
    eventPublicId: odi.eventId,
    programId: odi.programId,
    ticketNumber: 'BDSL01-00000105',
    ticketHolderName: 'Rafiq Ahmed',
    ticketHolderIdentification: '+8801712345678',
    orderNumber: 'BDSL-2027-00001',
    ticketType: 'User',
    bookingOrderDateTime: '2026-12-05T18:24:00',
    createdAt: '2026-12-06T17:45:00',
  });
}

export function seedEvents(db: SandboxDb): void {
  const reset = new Date();
  const at = (hours: number): string => new Date(reset.getTime() + hours * 3600_000).toISOString().replace(/\.\d{3}Z$/, '');
  const teams = T(db, 'teams');

  for (const seed of EVENTS) {
    const start = seed.id === 3 ? at(48) : seed.startDateTime;
    const end = seed.id === 3 ? at(48 + 8) : seed.endDateTime;
    const prefix = SETTINGS[seed.id]?.prefix ?? 'TCK';
    const team1 = teams.get(seed.team1Id ?? 0);
    const team2 = teams.get(seed.team2Id ?? 0);
    const now = '2026-12-01T10:00:00';
    const event = T(db, 'events').insert({
      id: seed.id,
      eventId: seed.eventId,
      programId: seed.programId,
      venueId: seed.venueId,
      name: seed.name,
      startDateTime: start,
      endDateTime: end,
      eventCoverImage: COVERS[seed.id],
      minimumPrice: 0,
      isPublished: seed.isPublished,
      isActive: true,
      isVatInclusive: false,
      createdAt: now,
      updatedAt: now,
      segments: [
        {
          id: seed.id,
          segmentId: `${seed.eventId}-seg-1`,
          name: seed.segmentName,
          segmentType: 'Sport',
          startDateTime: start,
          endDateTime: end,
          team1Id: seed.team1Id,
          team1: team1 ? { id: team1.id, name: team1.name, shortName: team1.shortName, logo: team1.logo } : null,
          team2Id: seed.team2Id,
          team2: team2 ? { id: team2.id, name: team2.name, shortName: team2.shortName, logo: team2.logo } : null,
          bannerImage: COVERS[seed.id],
        },
      ],
    });
    T(db, 'eventSettings').insert({
      eventId: event.eventId,
      programId: event.programId,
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
  }

  seedProgramVenuesDetails(db);
  seedEventVenueDetails(db);

  // The event's minimum price is the lowest priced level.
  for (const event of T(db, 'events').rows) {
    const prices = T(db, 'eventVenueDetails').where(d => d.eventId === event.eventId).map(d => Number(d.pricePerSeat) || 0);
    event.minimumPrice = prices.length ? Math.min(...prices) : 0;
  }

  seedSeatReservations(db);
  seedCheckerGates(db);
  seedTicketAttributes(db);
  seedTicketLayouts(db);
  seedActivityLogs(db);
  seedRaffleDraw(db);
}
