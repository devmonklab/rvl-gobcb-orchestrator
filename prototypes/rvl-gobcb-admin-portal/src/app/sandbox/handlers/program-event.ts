// GOBCB sandbox — program venue mapping, events and everything under a program's Events
// menu, mirroring the Admin service controllers/managers plus the Booking service
// capacity/reservation endpoints this area calls. SANDBOX-ONLY file.
//
// ProgramVenue, ProgramVenueDetails, ProgramSettings, Teams, Events, EventsVenueDetails,
// EventSettings, TicketAttributes, TicketLayout, TicketCheckerGate, RaffleDraw,
// ActivityLog, event-capacity-adjustment, seat-reservation.

import { db, logActivity, Row } from '../db';
import { badRequest, Ctx, fileDataUrl, HttpError, notFound, ROLES, route } from '../router';
import { seatsList, seatsToString, toBool, toNum, toStr } from '../rules/convert';
import { eventStatus } from '../rules/events';
import {
  activityLogView, buildEventTree, eventList, eventVenueDetailRows, eventView, findEvent,
  generateEventVenueDetails, newGuid, nextNumber, refreshMinimumPrice, reservationAvailableSeats,
  rowsForEvent, settingsFor,
} from './event-rules';

const T = (name: string) => db.table(name);
const nowIso = (): string => new Date().toISOString().replace(/\.\d{3}Z$/, '');

/** Form dates arrive as UTC ISO; the sandbox stores local, zone-less ISO strings. */
const asLocalIso = (value: unknown): string => {
  const date = new Date(String(value ?? ''));
  if (Number.isNaN(date.getTime())) return toStr(value);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const fileField = async (ctx: Ctx, name: string): Promise<string> => {
  if (ctx.file(name)) return fileDataUrl(name, ctx);
  return toStr(ctx.body?.[name]);
};

/** Uploaded image as a data URL; a JSON caller may pass the data URL as a text field. */
const readImage = async (ctx: Ctx, name: string): Promise<string> =>
  (ctx.file(name) ? await fileDataUrl(name, ctx) : '') || toStr(ctx.body?.[name]);

/**
 * Log an event-scoped action and tag the row with the event's GUID, so the per-event
 * activity tab filters it without colliding on numeric ids.
 */
const logEvent = (entry: Parameters<typeof logActivity>[0], event: Row): Row => {
  const log = logActivity(entry);
  log.entityContext = JSON.stringify({ EventId: event.eventId, ProgramId: entry.programId ?? event.programId });
  return log;
};

// ---- program venue mapping ---------------------------------------------------

function upsertProgramVenue(programId: number, venueId: number): Row {
  const program = T('programs').get(programId);
  if (!program) throw notFound('Program');
  const venue = T('venues').get(venueId);
  if (!venue) throw notFound('Venue');
  let row = T('programVenues').first(pv => Number(pv.programId) === programId && Number(pv.venueId) === venueId);
  if (!row) {
    row = T('programVenues').insert({ programId, venueId, svgMapImage: venue.svgMapImage ?? '', isSynced: false });
    logActivity({ serviceName: 'ProgramVenue', entityName: 'ProgramVenue', action: 'Venue mapped to program', entityId: row.id, programId, details: venue.name, by: undefined });
  }
  return row;
}

const programVenueView = (row: Row): Row => {
  const venue = T('venues').get(row.venueId);
  return {
    ...row,
    id: row.id,
    name: venue?.name ?? '',
    shortName: venue?.shortName ?? '',
    location: venue?.location ?? '',
    type: venue?.type ?? '',
    totalCapacity: venue?.totalCapacity ?? 0,
    venue: venue ? { ...venue, svgText: undefined } : undefined,
  };
};

async function createProgramVenue(ctx: Ctx): Promise<Row> {
  const row = upsertProgramVenue(toNum(ctx.body?.programId), toNum(ctx.body?.venueId));
  return programVenueView(row);
}

function programVenuesOf(ctx: Ctx): Row[] {
  return T('programVenues').where(pv => Number(pv.programId) === ctx.p('programId')).map(programVenueView);
}

/** One programVenueDetails row as the Program Venue Details tree reads it. */
function detailView(detail: Row): Row {
  const gallery = T('venueGalleries').get(detail.venueGallaryId);
  const block = T('galleryBlocks').get(detail.galleryBlockId);
  const level = T('blockLevels').get(detail.blockLevelId);
  const gates = (table: 'entryGates' | 'miniGates', id: number | undefined): Row[] =>
    id === undefined ? [] : T(table).where(g => g.blockLevelId === id).map(g => ({ id: g.id, name: g.name, isActive: !!g.isActive }));
  return {
    ...detail,
    venueGallery: {
      ...(gallery ?? {}),
      galleryBlocks: T('galleryBlocks').where(b => b.venueGalleryId === detail.venueGallaryId),
    },
    galleryBlock: {
      ...(block ?? {}),
      blockLevels: T('blockLevels').where(l => l.galleryBlockId === detail.galleryBlockId),
    },
    blockLevel: {
      ...(level ?? {}),
      blockLevelEntrieGates: gates('entryGates', detail.blockLevelId),
      blockLevelMiniGates: gates('miniGates', detail.blockLevelId),
    },
    currency: { id: 1, code: 'BDT' },
    isActive: detail.isLevelActive,
  };
}

const detailsOf = (programId: number, venueId?: number): Row[] =>
  T('programVenueDetails').where(d =>
    Number(d.programId) === programId && (venueId === undefined || Number(d.venueId) === venueId));

/**
 * Sync (SyncProgramVenueDetailsV2): refresh the program's copy of the venue from the
 * master layout — update existing snapshots, add new active levels, delete obsolete
 * ones — then mark the mapping synced.
 */
function syncProgramVenueDetails(programId: number, venueId: number): void {
  const venue = T('venues').get(venueId);
  if (!venue) throw notFound('Venue');
  const existing = detailsOf(programId, venueId);
  const masterLevels = T('blockLevels').where(l => l.venueId === venueId && l.isActive);
  const masterIds = new Set(masterLevels.map(l => l.id));
  for (const snapshot of existing) {
    if (!masterIds.has(snapshot.blockLevelId)) T('programVenueDetails').remove(snapshot.id);
  }
  for (const level of masterLevels) {
    const gallery = T('venueGalleries').get(level.venueGalleryId);
    const block = T('galleryBlocks').get(level.galleryBlockId);
    if (!gallery?.isActive || !block?.isActive) continue;
    const snapshot = existing.find(s => s.blockLevelId === level.id);
    const flags = {
      isGalleryActive: !!gallery.isActive,
      isGallerySellable: gallery.isSellable !== false,
      isSeatMappedInGallery: !!gallery.isSeatMapped,
      isBlockActive: !!block.isActive,
      isBlockSellable: block.isSellable !== false,
      isSeatMappedInBlock: !!block.isSeatMapped,
      isLevelActive: level.isActive !== false,
      isLevelSellable: level.isSellable !== false,
      isSeatMappedInLevel: !!level.isSeatMapped,
      seatingCapacity: Number(level.seatingCapacity) || 0,
      hasSeats: !!level.hasSeats,
      seats: level.seats ?? null,
    };
    if (snapshot) Object.assign(snapshot, flags, { isSynced: true });
    else T('programVenueDetails').insert({ programId, venueId, venueGallaryId: gallery.id, galleryBlockId: block.id, blockLevelId: level.id, pricePerSeat: 0, isSynced: true, ...flags });
  }
  for (const pv of T('programVenues').where(p => Number(p.programId) === programId && Number(p.venueId) === venueId)) pv.isSynced = true;
  logActivity({ serviceName: 'ProgramVenueDetails', entityName: 'ProgramVenueDetails', action: 'Synced', entityId: venueId, programId, details: venue.name, by: undefined });
}

function postProgramVenueDetails(ctx: Ctx): null {
  syncProgramVenueDetails(ctx.p('programId'), ctx.p('venueId'));
  return null;
}

function postProgramVenueDetailsAll(ctx: Ctx): null {
  const programId = ctx.p('programId');
  if (detailsOf(programId).length) throw badRequest('Data already in table.');
  for (const pv of T('programVenues').where(p => Number(p.programId) === programId)) {
    syncProgramVenueDetails(programId, pv.venueId);
  }
  return null;
}

function getProgramVenueDetails(ctx: Ctx): Row[] {
  return detailsOf(ctx.p('programId'), ctx.p('venueId')).map(detailView);
}

/** Gallery flags cascade to every level of the gallery (ProgramVenueDetailsManager.UpdateAsync). */
function updateProgramVenueDetail(ctx: Ctx): Row {
  const detail = T('programVenueDetails').get(ctx.p('id'));
  if (!detail) throw notFound('ProgramVenueDetails');
  const body = ctx.body ?? {};
  if (body.isGalleryActive !== undefined && toBool(body.isGalleryActive) !== detail.isGalleryActive) {
    for (const row of detailsOf(detail.programId, detail.venueId)) {
      if (row.venueGallaryId === detail.venueGallaryId) row.isGalleryActive = toBool(body.isGalleryActive);
    }
  }
  const merge = {
    isGalleryActive: body.isGalleryActive !== undefined ? toBool(body.isGalleryActive) : detail.isGalleryActive,
    isGallerySellable: body.isGallerySellable !== undefined ? toBool(body.isGallerySellable) : detail.isGallerySellable,
    isSeatMappedInGallery: body.isSeatMappedInGallery !== undefined ? toBool(body.isSeatMappedInGallery) : detail.isSeatMappedInGallery,
    isBlockActive: body.isBlockActive !== undefined ? toBool(body.isBlockActive) : detail.isBlockActive,
    isBlockSellable: body.isBlockSellable !== undefined ? toBool(body.isBlockSellable) : detail.isBlockSellable,
    isSeatMappedInBlock: body.isSeatMappedInBlock !== undefined ? toBool(body.isSeatMappedInBlock) : detail.isSeatMappedInBlock,
    isLevelActive: body.isLevelActive !== undefined ? toBool(body.isLevelActive) : detail.isLevelActive,
    isLevelSellable: body.isLevelSellable !== undefined ? toBool(body.isLevelSellable) : detail.isLevelSellable,
    isSeatMappedInLevel: body.isSeatMappedInLevel !== undefined ? toBool(body.isSeatMappedInLevel) : detail.isSeatMappedInLevel,
    pricePerSeat: body.pricePerSeat !== undefined ? toNum(body.pricePerSeat, detail.pricePerSeat) : detail.pricePerSeat,
    seatingCapacity: body.seatingCapacity !== undefined ? toNum(body.seatingCapacity, detail.seatingCapacity) : detail.seatingCapacity,
    seats: body.seats !== undefined ? seatsToString(body.seats) || null : detail.seats,
  };
  if (body.seats !== undefined) merge.seatingCapacity = seatsList(body.seats).length;
  Object.assign(detail, merge);
  logActivity({ serviceName: 'ProgramVenueDetails', entityName: 'ProgramVenueDetails', action: 'Updated', entityId: detail.id, programId: detail.programId, details: detail.levelName ?? '', by: undefined });
  return detailView(detail);
}

function getVenueDetailsByProgram(ctx: Ctx): Row[] {
  return detailsOf(ctx.p('programId')).map(detailView);
}

/** The venue's active galleries as programVenueDetails rows, each carrying its venueGallery (the layout form reads gallery.venueGallery). */
function getVenueGalleries(ctx: Ctx): Row[] {
  const seen: number[] = [];
  const rows: Row[] = [];
  for (const detail of detailsOf(ctx.p('programId'), ctx.p('venueId'))) {
    if (!detail.isGalleryActive || seen.includes(detail.venueGallaryId)) continue;
    seen.push(detail.venueGallaryId);
    rows.push(detailView(detail));
  }
  return rows;
}

function syncStatus(ctx: Ctx): Row {
  const mapping = T('programVenues').first(pv => Number(pv.programId) === ctx.p('programId') && Number(pv.venueId) === ctx.p('venueId'));
  const hasDetails = detailsOf(ctx.p('programId'), ctx.p('venueId')).length > 0;
  return { NeedsSync: !mapping || mapping.isSynced !== true || !hasDetails };
}

// ---- program settings --------------------------------------------------------

function getProgramSettings(ctx: Ctx): Row {
  const settings = T('programSettings').first(s => Number(s.programId) === ctx.p('programId'));
  if (!settings) throw notFound('Program settings');
  return { ...settings };
}

function updateProgramSettings(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  const settings = T('programSettings').first(s => Number(s.programId) === toNum(body.programId));
  if (!settings) throw notFound('Program settings');
  Object.assign(settings, body, { id: settings.id, programId: settings.programId });
  logActivity({ serviceName: 'ProgramSettings', entityName: 'ProgramSettings', action: 'Updated', entityId: settings.programId, programId: settings.programId, by: undefined });
  return { ...settings };
}

// ---- teams -------------------------------------------------------------------

const teamEditable = (programId: number): void => {
  // ProgramTeamManager: no team edits once a program event is published or has ended.
  const blocked = T('events').some(e => Number(e.programId) === programId && (e.isPublished || new Date(e.endDateTime) < new Date()));
  if (blocked) throw badRequest('Program team cannot be edited because one or more events are published or expired.');
};

const teamUnique = (programId: number, name: string, shortName: string, skipId: number): void => {
  const clash = T('teams').some(t =>
    Number(t.programId) === programId && Number(t.id) !== skipId &&
    (t.name?.toLowerCase() === name.toLowerCase() || t.shortName?.toLowerCase() === shortName.toLowerCase()));
  if (clash) throw badRequest('Team Name or Short Name must be unique for a program.');
};

async function createTeam(ctx: Ctx): Promise<Row> {
  const programId = toNum(ctx.body.programId);
  const name = toStr(ctx.body.name);
  const shortName = toStr(ctx.body.shortName);
  if (!name) throw badRequest('Name is required.');
  teamUnique(programId, name, shortName, 0);
  const row = T('teams').insert({
    programId,
    name,
    shortName,
    logo: await fileField(ctx, 'logo'),
    isFlag: toBool(ctx.body.isFlag),
    flag: await fileField(ctx, 'flag'),
    isActive: true,
    createdAt: nowIso(),
  });
  logActivity({ serviceName: 'ProgramTeam', entityName: 'ProgramTeam', action: 'Team created', entityId: row.id, programId, details: name, by: undefined });
  return { ...row };
}

async function updateTeam(ctx: Ctx): Promise<Row> {
  const team = T('teams').get(ctx.p('id'));
  if (!team) throw notFound('Team');
  teamEditable(team.programId);
  const name = toStr(ctx.body.name) || team.name;
  const shortName = toStr(ctx.body.shortName) || team.shortName;
  teamUnique(Number(team.programId), name, shortName, Number(team.id));
  Object.assign(team, {
    name,
    shortName,
    logo: (await fileField(ctx, 'logo')) || team.logo,
    isFlag: ctx.body.isFlag !== undefined ? toBool(ctx.body.isFlag) : team.isFlag,
    flag: (await fileField(ctx, 'flag')) || team.flag,
  });
  logActivity({ serviceName: 'ProgramTeam', entityName: 'ProgramTeam', action: 'Team updated', entityId: team.id, programId: team.programId, details: team.name, by: undefined });
  return { ...team };
}

function listTeams(ctx: Ctx): Row {
  const rows = T('teams').rows.filter(t => !ctx.q('search') || t.name?.toLowerCase().includes(ctx.q('search').toLowerCase()));
  return { items: rows, totalCount: rows.length };
}

function toggleTeam(ctx: Ctx): Row {
  const team = T('teams').get(ctx.p('id'));
  if (!team) throw notFound('Team');
  team.isActive = !team.isActive;
  return { ...team };
}

function deleteTeam(ctx: Ctx): null {
  const team = T('teams').get(ctx.p('id'));
  if (!team) throw notFound('Team');
  T('teams').remove(team.id);
  logActivity({ serviceName: 'ProgramTeam', entityName: 'ProgramTeam', action: 'Team deleted', entityId: team.id, programId: team.programId, details: team.name, by: undefined });
  return null;
}

// ---- events ------------------------------------------------------------------

interface SegmentInput {
  id?: number;
  name?: string;
  segmentType?: string;
  startDateTime?: string;
  endDateTime?: string;
  team1Id?: number | null;
  team2Id?: number | null;
  bannerImage?: string;
}

/** "segments[0].name" multipart keys → [{name, …}] (JSON bodies pass through). */
function readSegments(ctx: Ctx): SegmentInput[] {
  const body = ctx.body ?? {};
  if (Array.isArray(body.segments)) return body.segments;
  const segments: SegmentInput[] = [];
  for (const [key, value] of Object.entries(body)) {
    const match = key.match(/^segments\[(\d+)\]\.(.+)$/);
    if (!match) continue;
    const index = Number(match[1]);
    segments[index] = segments[index] ?? {};
    (segments[index] as Record<string, unknown>)[match[2]] = value;
  }
  return segments;
}

const EVENT_NAMES = {
  name: 'Name is required.',
  nameLong: 'Name must not exceed 60 characters.',
  program: 'Program ID is required.',
  venue: 'Venue ID is required.',
  start: 'StartDateTime must be greater than or equal to the current date and time.',
  end: 'EndDateTime must be greater than StartDateTime.',
  cover: 'EventCoverImageFile is required.',
  teams: (type: string): string => `${type} has no team 1 id`,
  sameTeams: 'Team1Id and Team2Id cannot be the same.',
};

function validateEvent(input: { programId: number; venueId: number; name: string; startDateTime: string; endDateTime: string; hasCover: boolean; segments: SegmentInput[] }): void {
  if (input.programId <= 0 || !T('programs').get(input.programId)) throw badRequest(`Program with ID ${input.programId} does not exist.`);
  if (input.venueId <= 0 || !T('venues').get(input.venueId)) throw badRequest(`Venue with ID ${input.venueId} does not exist.`);
  if (!input.name) throw badRequest(EVENT_NAMES.name);
  if (input.name.length > 60) throw badRequest(EVENT_NAMES.nameLong);
  if (new Date(input.startDateTime) < new Date()) throw badRequest(EVENT_NAMES.start);
  if (new Date(input.endDateTime) <= new Date(input.startDateTime)) throw badRequest(EVENT_NAMES.end);
  for (const segment of input.segments) {
    if (!toStr(segment.name)) throw badRequest(EVENT_NAMES.name);
    if (toStr(segment.name).length > 60) throw badRequest(EVENT_NAMES.nameLong);
    if (segment.segmentType === 'Concert') {
      segment.team1Id = null;
      segment.team2Id = null;
    }
    if (segment.segmentType === 'Sport') {
      if (!toNum(segment.team1Id)) throw badRequest(EVENT_NAMES.teams(segment.segmentType ?? 'Sport'));
      if (!toNum(segment.team2Id)) throw badRequest(EVENT_NAMES.teams(segment.segmentType ?? 'Sport'));
      if (toNum(segment.team1Id) === toNum(segment.team2Id)) throw badRequest(EVENT_NAMES.sameTeams);
    }
    if (segment.startDateTime && new Date(segment.endDateTime ?? '') <= new Date(segment.startDateTime)) throw badRequest(EVENT_NAMES.end);
  }
}

const segmentTeam = (teamId: number | null): Row | null => {
  const team = teamId ? T('teams').get(teamId) : undefined;
  return team ? { id: team.id, name: team.name, shortName: team.shortName, logo: team.logo } : null;
};

async function createEvent(ctx: Ctx): Promise<Row> {
  const body = ctx.body ?? {};
  const input = {
    programId: toNum(body.programId),
    venueId: toNum(body.venueId),
    name: toStr(body.name),
    startDateTime: asLocalIso(body.startDateTime),
    endDateTime: asLocalIso(body.endDateTime),
    hasCover: !!ctx.file('eventCoverImageFile') || !!toStr(body.eventCoverImageFile),
    segments: readSegments(ctx),
  };
  validateEvent(input);
  const cover = await readImage(ctx, 'eventCoverImageFile');
  const now = nowIso();
  const programSettings = T('programSettings').first(s => Number(s.programId) === input.programId);
  const segments: Row[] = [];
  for (const [index, segment] of input.segments.entries()) {
    segments.push({
      id: index + 1,
      segmentId: newGuid(),
      name: toStr(segment.name),
      segmentType: toStr(segment.segmentType),
      startDateTime: asLocalIso(segment.startDateTime),
      endDateTime: asLocalIso(segment.endDateTime),
      team1Id: toNum(segment.team1Id) || null,
      team1: segmentTeam(toNum(segment.team1Id) || null),
      team2Id: toNum(segment.team2Id) || null,
      team2: segmentTeam(toNum(segment.team2Id) || null),
      bannerImage: await readImage(ctx, `segments[${index}].bannerImageFile`),
    });
  }
  const event = T('events').insert({
    eventId: newGuid(),
    programId: input.programId,
    venueId: input.venueId,
    name: input.name,
    startDateTime: input.startDateTime,
    endDateTime: input.endDateTime,
    eventCoverImage: cover,
    minimumPrice: 0,
    isPublished: false,
    isActive: true,
    isVatInclusive: programSettings ? !!programSettings.isVatInclusive : false,
    createdAt: now,
    updatedAt: now,
    segments,
  });
  // CreateAsync copies the program settings into the new event's settings.
  T('eventSettings').insert({
    eventId: event.eventId,
    programId: event.programId,
    paymentGateway: programSettings?.paymentGateway ?? 1,
    limitedAvailabilityThreshold: programSettings?.limitedAvailabilityThreshold ?? 60,
    allowableMaximumOrderPerUser: programSettings?.allowableMaximumOrderPerUser ?? 4,
    allowableMaximumSeatPerOrder: programSettings?.allowableMaximumSeatPerOrder ?? 4,
    ticketSellingStartFromHour: programSettings?.ticketSellingStartFromHour ?? 72,
    ticketSellingStopFromHour: programSettings?.ticketSellingStopFromHour ?? 1,
    ticketAvailableFromHour: programSettings?.ticketAvailableFromHour ?? 48,
    ticketNumberPrefix: programSettings?.ticketNumberPrefix ?? 'TCK',
    vat: programSettings?.vat ?? 15,
    isVatPercentage: programSettings?.isVatPercentage ?? true,
    serviceCharge: programSettings?.serviceCharge ?? 0,
    isServiceChargePercentage: programSettings?.isServiceChargePercentage ?? true,
    isVatInclusive: programSettings?.isVatInclusive ?? true,
  });
  generateEventVenueDetails(event.programId, event.venueId, event);
  logEvent({ serviceName: 'Events', entityName: 'Event', action: 'Event created', entityId: event.id, programId: event.programId, details: event.name }, event);
  return eventView(event);
}

/** A published event only takes end date, VAT inclusivity, cover and segment ends/teams. */
async function updateEvent(ctx: Ctx): Promise<Row> {
  const event = T('events').get(ctx.p('id'));
  if (!event) throw notFound('Event');
  const body = ctx.body ?? {};
  const segments = readSegments(ctx);
  const cover = await readImage(ctx, 'eventCoverImageFile');
  if (event.isPublished) {
    if (body.endDateTime) event.endDateTime = asLocalIso(body.endDateTime);
    if (body.isVatInclusive !== undefined) event.isVatInclusive = toBool(body.isVatInclusive);
    if (cover) event.eventCoverImage = cover;
    (event.segments ?? []).forEach((segment: Row, index: number) => {
      const input = segments[index];
      if (!input) return;
      if (input.endDateTime) segment.endDateTime = asLocalIso(input.endDateTime);
      if (toNum(input.team1Id)) {
        segment.team1Id = toNum(input.team1Id);
        segment.team1 = segmentTeam(segment.team1Id);
      }
      if (toNum(input.team2Id)) {
        segment.team2Id = toNum(input.team2Id);
        segment.team2 = segmentTeam(segment.team2Id);
      }
      if (ctx.file(`segments[${index}].bannerImageFile`) || toStr(input.bannerImage)) {
        segment.bannerImage = toStr(input.bannerImage) || segment.bannerImage;
      }
    });
    event.updatedAt = nowIso();
    return eventView(event);
  }
  const name = toStr(body.name) || event.name;
  const venueId = toNum(body.venueId) || event.venueId;
  const startDateTime = asLocalIso(body.startDateTime) || event.startDateTime;
  const endDateTime = asLocalIso(body.endDateTime) || event.endDateTime;
  const venueChanged = Number(event.venueId) !== Number(venueId);
  validateEvent({
    programId: Number(event.programId), venueId, name, startDateTime, endDateTime,
    hasCover: true,
    segments: segments.length ? segments : event.segments ?? [],
  });
  Object.assign(event, { name, venueId, startDateTime, endDateTime, updatedAt: nowIso() });
  if (cover) event.eventCoverImage = cover;
  (event.segments ?? []).forEach((segment: Row, index: number) => {
    const input = segments[index];
    if (!input) return;
    segment.name = toStr(input.name) || segment.name;
    segment.segmentType = toStr(input.segmentType) || segment.segmentType;
    if (input.startDateTime) segment.startDateTime = asLocalIso(input.startDateTime);
    if (input.endDateTime) segment.endDateTime = asLocalIso(input.endDateTime);
    if (toNum(input.team1Id)) {
      segment.team1Id = toNum(input.team1Id);
      segment.team1 = segmentTeam(segment.team1Id);
    }
    if (toNum(input.team2Id)) {
      segment.team2Id = toNum(input.team2Id);
      segment.team2 = segmentTeam(segment.team2Id);
    }
  });
  // A venue change regenerates the event's gallery copies.
  if (venueChanged || !eventVenueDetailRows(event).length) {
    generateEventVenueDetails(Number(event.programId), Number(venueId), event);
    refreshMinimumPrice(event);
  }
  logEvent({ serviceName: 'Events', entityName: 'Event', action: 'Event updated', entityId: event.id, programId: event.programId, details: event.name }, event);
  return eventView(event);
}

function deleteEvent(ctx: Ctx): null {
  const event = T('events').get(ctx.p('id'));
  if (!event) throw notFound('Event');
  for (const table of ['eventVenueDetails', 'eventSettings', 'ticketCheckerGates', 'eventCapacityAdjustments']) {
    T(table).removeWhere(r => String(r.eventId) === String(event.eventId) || r.eventNumericId === event.id);
  }
  T('seatReservations').removeWhere(r => String(r.eventId) === String(event.eventId) || r.eventNumericId === event.id);
  T('events').remove(event.id);
  logEvent({ serviceName: 'Events', entityName: 'Event', action: 'Event deleted', entityId: event.id, programId: event.programId, details: event.name }, event);
  return null;
}

function publishEvent(ctx: Ctx): Row {
  const event = T('events').get(ctx.p('id'));
  if (!event) throw notFound('Event');
  if (event.isPublished) throw badRequest(`Event with ID ${event.id} already published.`);
  // PublishEventAsync: every active gallery of the event needs a published ticket layout.
  const activeGalleries = [...new Set(eventVenueDetailRows(event).filter(d => d.isGalleryActive).map(d => d.venueGalleryId))];
  const publishedGalleries = new Set(
    T('ticketLayouts')
      .where(l => Number(l.programId) === Number(event.programId) && Number(l.venueId) === Number(event.venueId) && l.isPublished)
      .map(l => Number(l.venueGalleryId)),
  );
  if (activeGalleries.some(id => !publishedGalleries.has(id))) {
    throw badRequest('Ticket layout is not configured for all active galleries.');
  }
  event.isPublished = true;
  event.updatedAt = nowIso();
  logEvent({ serviceName: 'Events', entityName: 'Event', action: 'Event published', entityId: event.id, programId: event.programId, details: event.name }, event);
  return eventView(event);
}

function unpublishEvent(ctx: Ctx): Row {
  const event = T('events').get(ctx.p('id'));
  if (!event) throw notFound('Event');
  if (!event.isPublished) throw badRequest(`Event with ID ${event.id} is not published yet.`);
  const settings = settingsFor(event);
  const sellingStart = new Date(new Date(event.startDateTime).getTime() - (Number(settings?.ticketSellingStartFromHour) || 0) * 3600_000);
  if (sellingStart < new Date()) throw badRequest("Event can't unpublished after start ticket selling.");
  event.isPublished = false;
  event.updatedAt = nowIso();
  logEvent({ serviceName: 'Events', entityName: 'Event', action: 'Event unpublished', entityId: event.id, programId: event.programId, details: event.name }, event);
  return eventView(event);
}

function toggleEvent(ctx: Ctx): Row {
  const event = T('events').get(ctx.p('id'));
  if (!event) throw notFound('Event');
  if (!event.isPublished) throw badRequest(`Event with ID ${event.id} is not published yet.`);
  event.isActive = !event.isActive;
  logEvent({ serviceName: 'Events', entityName: 'Event', action: 'Event status toggled', entityId: event.id, programId: event.programId, details: `${event.name} ${event.isActive ? 'active' : 'inactive'}` }, event);
  return eventView(event);
}

/** DuplicateAsync: "<name> - Copy", a new GUID, unpublished, same settings/segments/gates. */
function duplicateEvent(ctx: Ctx): Row {
  const original = T('events').get(ctx.p('id'));
  if (!original) throw notFound('Event');
  const now = nowIso();
  const { id: _ignored, ...rest } = JSON.parse(JSON.stringify(original));
  const copy = T('events').insert({
    ...rest,
    eventId: newGuid(),
    name: `${original.name} - Copy`,
    isPublished: false,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });
  const settings = settingsFor(original);
  if (settings) {
    const { id: _settingsId, ...settingsRest } = settings;
    T('eventSettings').insert({ ...settingsRest, eventId: copy.eventId });
  }
  generateEventVenueDetails(Number(copy.programId), Number(copy.venueId), copy);
  refreshMinimumPrice(copy);
  for (const gate of rowsForEvent('ticketCheckerGates', original)) {
    T('ticketCheckerGates').insert({
      ...gate,
      id: undefined,
      eventId: copy.eventId,
      eventNumericId: copy.id,
      users: (gate.users ?? []).map((user: Row) => ({ ...user, isDownloadEnable: false })),
    });
  }
  logEvent({ serviceName: 'Events', entityName: 'Event', action: 'Event duplicated', entityId: copy.id, programId: copy.programId, details: copy.name }, copy);
  return eventView(copy);
}

function eventsOfProgram(ctx: Ctx): Row[] {
  return T('events').rows.filter(e => Number(e.programId) === ctx.p('programId')).map(eventView);
}

function publishedEvents(ctx: Ctx): Row[] {
  return T('events').rows.filter(e => e.isPublished && e.isActive).map(eventView);
}

function filteredEvents(ctx: Ctx): Row[] {
  const status = ctx.params['status'];
  const count = ctx.p('count');
  return T('events').rows
    .filter(e => eventStatus(e) === status)
    .slice(0, count > 0 ? count : 10)
    .map(eventView);
}

function eventsInWindow(ctx: Ctx): Row[] {
  const start = new Date(ctx.params['startDatetime']);
  const end = new Date(ctx.params['endDateTime']);
  const exclude = ctx.params['eventId'];
  return T('events').rows
    .filter(e => {
      if (String(e.id) === String(exclude) || String(e.eventId) === String(exclude)) return false;
      const eventStart = new Date(e.startDateTime);
      const eventEnd = new Date(e.endDateTime);
      return eventStart <= end && eventEnd >= start;
    })
    .map(eventView);
}

function eventByPublicId(ctx: Ctx): Row {
  const event = findEvent(ctx.params['eventId']);
  if (!event) throw notFound('Event');
  return eventView(event);
}

function getEvent(ctx: Ctx): Row {
  const event = T('events').get(ctx.p('id'));
  if (!event) throw notFound('Event');
  return eventView(event);
}

function searchEvents(ctx: Ctx): Row[] {
  return eventList({ pageOffset: 0, pageSize: 100, search: ctx.q('search') }).items.map(eventView);
}

function listEvents(ctx: Ctx): Row[] {
  const programId = ctx.n('programId');
  return T('events').rows.filter(e => !programId || Number(e.programId) === programId).map(eventView);
}

function pagedEvents(ctx: Ctx): Row {
  const page = eventList({
    pageOffset: ctx.n('pageOffset'),
    pageSize: ctx.n('pageSize', 100),
    search: ctx.q('search') || ctx.q('searchText'),
    sortBy: ctx.q('sortBy', 'id'),
    sortOrder: ctx.q('sortOrder', 'desc'),
    programId: ctx.n('programId') || undefined,
  });
  return { ...page, items: page.items.map(eventView) };
}

// ---- eventsVenueDetails ------------------------------------------------------

function getEventTree(ctx: Ctx): Row[] {
  const event = findEvent(ctx.params['eventId']);
  if (!event) throw notFound('Event');
  return buildEventTree(event, toBool(ctx.query.get('isForTicket')));
}

function getEventLevel(ctx: Ctx): Row {
  const event = findEvent(ctx.params['eventId']);
  const detail = event && eventVenueDetailRows(event).find(d => d.blockLevelId === ctx.p('levelId'));
  if (!event || !detail) throw notFound('Event venue details');
  const gallery = T('venueGalleries').get(detail.venueGalleryId);
  const venue = T('venues').get(detail.venueId);
  const entryGate = T('entryGates').first(g => g.blockLevelId === detail.blockLevelId && g.isActive);
  const miniGates = T('miniGates').where(g => g.blockLevelId === detail.blockLevelId && g.isActive);
  return {
    venueId: detail.venueId,
    galleryId: detail.venueGalleryId,
    blockId: detail.galleryBlockId,
    levelId: detail.blockLevelId,
    isGalleryActive: detail.isGalleryActive,
    isGallerySellable: detail.isGallerySellable,
    isBlockActive: detail.isBlockActive,
    isBlockSellable: detail.isBlockSellable,
    isLevelActive: detail.isLevelActive,
    isLevelSellable: detail.isLevelSellable,
    pricePerSeat: detail.pricePerSeat,
    venueName: venue ? `${venue.name}, ${venue.location ?? ''}` : '',
    gallery: gallery?.name ?? '',
    block: detail.blockName,
    level: detail.levelName,
    entryGate: entryGate?.name ?? '',
    entryGateId: entryGate?.id ?? 0,
    miniGate: miniGates.map(g => g.name).join(', '),
    ticketColor: gallery?.ticketColor ?? '',
  };
}

function updateEventLevelPrice(ctx: Ctx): boolean {
  const event = findEvent(ctx.params['eventId']);
  if (!event) throw notFound('Event');
  const detail = eventVenueDetailRows(event).find(d => d.blockLevelId === ctx.p('levelId'));
  if (!detail) throw notFound('Level');
  detail.pricePerSeat = ctx.p('price');
  T('eventVenueDetails').update(detail.id, { pricePerSeat: detail.pricePerSeat });
  refreshMinimumPrice(event);
  logEvent({ serviceName: 'EventsVenueDetails', entityName: 'EventVenueDetails', action: 'Price updated', entityId: detail.id, programId: event.programId, details: `${detail.galleryName} > ${detail.blockName} > ${detail.levelName}: ${detail.pricePerSeat}` }, event);
  return true;
}

function galleriesByEventIds(ctx: Ctx): Row[] {
  const ids: string[] = Array.isArray(ctx.body) ? ctx.body.map(String) : [];
  const out = new Map<number, Row>();
  for (const id of ids) {
    const event = findEvent(id);
    if (!event) continue;
    for (const detail of eventVenueDetailRows(event)) {
      if (out.has(detail.venueGalleryId)) continue;
      const gallery = T('venueGalleries').get(detail.venueGalleryId);
      if (gallery) out.set(gallery.id, { ...gallery });
    }
  }
  return [...out.values()];
}

// ---- event settings ----------------------------------------------------------

function getEventSettings(ctx: Ctx): Row {
  const event = findEvent(ctx.params['eventId']);
  const settings = event ? settingsFor(event) : undefined;
  if (!settings) throw new HttpError(404, 'No event settings found', { responseMessage: 'No event settings found' });
  return { ...settings };
}

function updateEventSettings(ctx: Ctx): Row {
  const event = findEvent(ctx.params['eventId']);
  const settings = event ? settingsFor(event) : undefined;
  if (!settings) throw new HttpError(404, 'No event settings found', { responseMessage: 'No event settings found' });
  const body = ctx.body ?? {};
  // UpdateAsync: VAT and service charge are frozen while the event is published.
  if (event.isPublished) {
    const vatChanged = Number(settings.vat) !== toNum(body.vat, settings.vat) || !!settings.isVatPercentage !== toBool(body.isVatPercentage, settings.isVatPercentage);
    const chargeChanged = Number(settings.serviceCharge) !== toNum(body.serviceCharge, settings.serviceCharge) || !!settings.isServiceChargePercentage !== toBool(body.isServiceChargePercentage, settings.isServiceChargePercentage);
    if (vatChanged || chargeChanged) throw badRequest('Cannot update VAT and Service Charge while events are published.');
  }
  Object.assign(settings, {
    ticketSellingStartFromHour: toNum(body.ticketSellingStartFromHour, settings.ticketSellingStartFromHour),
    ticketSellingStopFromHour: toNum(body.ticketSellingStopFromHour, settings.ticketSellingStopFromHour),
    ticketAvailableFromHour: toNum(body.ticketAvailableFromHour, settings.ticketAvailableFromHour),
    allowableMaximumOrderPerUser: toNum(body.allowableMaximumOrderPerUser, settings.allowableMaximumOrderPerUser),
    allowableMaximumSeatPerOrder: toNum(body.allowableMaximumSeatPerOrder, settings.allowableMaximumSeatPerOrder),
    ticketNumberPrefix: toStr(body.ticketNumberPrefix) || settings.ticketNumberPrefix,
    limitedAvailabilityThreshold: toNum(body.limitedAvailabilityThreshold, settings.limitedAvailabilityThreshold),
    isVatInclusive: body.isVatInclusive !== undefined ? toBool(body.isVatInclusive) : settings.isVatInclusive,
    paymentGateway: toNum(body.paymentGateway, settings.paymentGateway) || 1,
    vat: toNum(body.vat, settings.vat),
    isVatPercentage: body.isVatPercentage !== undefined ? toBool(body.isVatPercentage) : settings.isVatPercentage,
    serviceCharge: toNum(body.serviceCharge, settings.serviceCharge),
    isServiceChargePercentage: body.isServiceChargePercentage !== undefined ? toBool(body.isServiceChargePercentage) : settings.isServiceChargePercentage,
  });
  if (body.isVatInclusive !== undefined) event.isVatInclusive = toBool(body.isVatInclusive);
  logEvent({ serviceName: 'EventSettings', entityName: 'EventSettings', action: 'Event settings updated', entityId: settings.id, programId: event.programId, details: event.name }, event);
  return { ...settings };
}

// ---- ticket attributes -------------------------------------------------------

const DEFAULT_ATTRIBUTES = (): Row => ({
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

function getTicketAttributes(ctx: Ctx): Row {
  const programId = ctx.p('programId');
  let row = T('ticketAttributes').first(a => Number(a.programId) === programId);
  // Sandbox convenience: a program without attributes gets the defaults so the dialog can save.
  if (!row) row = T('ticketAttributes').insert({ programId, ...DEFAULT_ATTRIBUTES() });
  return { ...row };
}

function updateTicketAttributes(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  let row = toNum(ctx.p('id')) > 0 ? T('ticketAttributes').get(ctx.p('id')) : undefined;
  if (!row) row = T('ticketAttributes').insert({ programId: toNum(body.programId) || 0, ...DEFAULT_ATTRIBUTES() });
  Object.assign(row, body, { id: row.id, programId: row.programId });
  logActivity({ serviceName: 'TicketAttributes', entityName: 'TicketAttributes', action: 'Updated', entityId: row.id, programId: row.programId, by: undefined });
  return { ...row };
}

// ---- ticket layouts ----------------------------------------------------------

const LAYOUT_FILE_FIELDS: Record<number, string> = {
  0: 'singleSegmentUserTicketPreviewUrl',
  1: 'multipleSegmentUserTicketPreviewUrl',
  2: 'singleSegmentPartnerTicketPreviewUrl',
  3: 'multipleSegmentPartnerTicketPreviewUrl',
  4: 'singleSegmentComplimentaryTicketPreviewUrl',
  5: 'multipleSegmentComplimentaryTicketPreviewUrl',
  6: 'backPageTicketUrl',
};

/** A published, active, un-ended event at the layout's venue freezes layout edits. */
const layoutLocked = (layout: Row): boolean =>
  T('events').some(e =>
    Number(e.programId) === Number(layout.programId) && Number(e.venueId) === Number(layout.venueId)
    && e.isActive && e.isPublished && new Date(e.endDateTime) >= new Date());

/** A layout as the API returns it: the row plus the Program / Venue / VenueGallery the entity carries (the lists show their names). */
const namedRef = (table: string, id: unknown): Row | null => {
  const row = id === null || id === undefined || id === '' ? undefined : T(table).get(Number(id));
  return row ? { id: row.id, name: row.name } : null;
};
const layoutView = (layout: Row): Row => ({
  ...layout,
  program: namedRef('programs', layout.programId),
  venue: namedRef('venues', layout.venueId),
  venueGallery: namedRef('venueGalleries', layout.venueGalleryId),
});

function createTicketLayout(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  const row = T('ticketLayouts').insert({
    ticketLayoutName: toStr(body.ticketLayoutName),
    programId: toNum(body.programId),
    venueId: toNum(body.venueId),
    venueGalleryId: toNum(body.venueGalleryId),
    ticketType: toStr(body.ticketType),
    defaultText: toStr(body.defaultText),
    isPublished: false,
    singleSegmentUserTicketPreviewUrl: '',
    multipleSegmentUserTicketPreviewUrl: '',
    singleSegmentPartnerTicketPreviewUrl: '',
    multipleSegmentPartnerTicketPreviewUrl: '',
    singleSegmentComplimentaryTicketPreviewUrl: '',
    multipleSegmentComplimentaryTicketPreviewUrl: '',
    backPageTicketUrl: '',
    createdAt: nowIso(),
  });
  logActivity({ serviceName: 'TicketLayoutConfigs', entityName: 'TicketLayoutConfig', action: 'Layout created', entityId: row.id, programId: row.programId, details: row.ticketLayoutName, by: undefined });
  return layoutView(row);
}

function updateTicketLayout(ctx: Ctx): Row {
  const layout = T('ticketLayouts').get(ctx.p('id'));
  if (!layout) throw notFound('Ticket layout');
  if (layoutLocked(layout)) throw badRequest(`Ticket Layout Config with ID ${layout.id} cannot be updated due to active events.`);
  const body = ctx.body ?? {};
  Object.assign(layout, {
    ticketLayoutName: toStr(body.ticketLayoutName) || layout.ticketLayoutName,
    programId: toNum(body.programId) || layout.programId,
    venueId: toNum(body.venueId) || layout.venueId,
    venueGalleryId: toNum(body.venueGalleryId) || layout.venueGalleryId,
    ticketType: toStr(body.ticketType) || layout.ticketType,
    defaultText: body.defaultText !== undefined ? toStr(body.defaultText) : layout.defaultText,
  });
  logActivity({ serviceName: 'TicketLayoutConfigs', entityName: 'TicketLayoutConfig', action: 'Layout updated', entityId: layout.id, programId: layout.programId, details: layout.ticketLayoutName, by: undefined });
  return layoutView(layout);
}

function deleteTicketLayout(ctx: Ctx): null {
  const layout = T('ticketLayouts').get(ctx.p('id'));
  if (!layout) throw notFound('Ticket layout');
  if (layoutLocked(layout)) throw badRequest(`Ticket Layout Config with ID ${layout.id} cannot be deleted due to active events.`);
  T('ticketLayouts').remove(layout.id);
  logActivity({ serviceName: 'TicketLayoutConfigs', entityName: 'TicketLayoutConfig', action: 'Layout deleted', entityId: layout.id, programId: layout.programId, details: layout.ticketLayoutName, by: undefined });
  return null;
}

function duplicateTicketLayout(ctx: Ctx): Row {
  const layout = T('ticketLayouts').get(ctx.p('id'));
  if (!layout) throw notFound('Ticket layout');
  const copy = T('ticketLayouts').insert({ ...layout, id: undefined, isPublished: false, createdAt: nowIso() });
  return layoutView(copy);
}

function publishTicketLayout(ctx: Ctx): Row {
  const layout = T('ticketLayouts').get(ctx.p('id'));
  if (!layout) throw notFound('Ticket layout');
  if (layout.isPublished) throw badRequest(`Ticket Layout Config with ID ${layout.id} already published.`);
  if (T('ticketLayouts').some(l => l.id !== layout.id && Number(l.programId) === Number(layout.programId) && Number(l.venueId) === Number(layout.venueId) && Number(l.venueGalleryId) === Number(layout.venueGalleryId) && l.isPublished)) {
    throw badRequest('Ticket Layout Config Already Published for same gallary');
  }
  layout.isPublished = true;
  return layoutView(layout);
}

function unpublishTicketLayout(ctx: Ctx): Row {
  const layout = T('ticketLayouts').get(ctx.p('id'));
  if (!layout) throw notFound('Ticket layout');
  if (layoutLocked(layout)) throw badRequest(`Ticket Layout Config with ID ${layout.id} not unpublishable due to active events.`);
  if (!layout.isPublished) throw badRequest(`Ticket Layout Config with ID ${layout.id} already unpublished.`);
  layout.isPublished = false;
  return layoutView(layout);
}

async function uploadTicketLayout(ctx: Ctx): Promise<Row> {
  const layout = T('ticketLayouts').get(ctx.p('id'));
  if (!layout) throw notFound('Ticket layout');
  const type = ctx.path.includes('back-page') ? 6 : ctx.n('ticketLayoutType');
  const field = LAYOUT_FILE_FIELDS[type] ?? LAYOUT_FILE_FIELDS[0];
  layout[field] = await readImage(ctx, 'file') || layout[field];
  logActivity({ serviceName: 'TicketLayoutConfigs', entityName: 'TicketLayoutConfig', action: 'Layout file uploaded', entityId: layout.id, programId: layout.programId, details: field, by: undefined });
  return layoutView(layout);
}

function deleteTicketLayoutFile(ctx: Ctx): null {
  const layout = T('ticketLayouts').get(ctx.p('id'));
  if (!layout) throw notFound('Ticket layout');
  const type = ctx.path.includes('back-page') ? 6 : ctx.n('ticketLayoutType');
  layout[LAYOUT_FILE_FIELDS[type] ?? LAYOUT_FILE_FIELDS[0]] = '';
  return null;
}

function layoutsByVenue(ctx: Ctx): Row[] {
  return T('ticketLayouts')
    .where(l => Number(l.programId) === ctx.p('programId') && Number(l.venueId) === ctx.p('venueId'))
    .map(layoutView);
}

function layoutsByProgram(ctx: Ctx): Row[] {
  return T('ticketLayouts').where(l => Number(l.programId) === ctx.p('programId')).map(layoutView);
}

function getTicketLayout(ctx: Ctx): Row {
  const layout = T('ticketLayouts').get(ctx.p('id'));
  if (!layout) throw notFound('Ticket layout');
  return layoutView(layout);
}

function listTicketLayouts(ctx: Ctx): Row {
  const rows = T('ticketLayouts').rows;
  const offset = ctx.n('pageOffset');
  const size = ctx.n('pageSize', 100) > 0 ? ctx.n('pageSize', 100) : 100;
  return { items: rows.slice(offset * size, offset * size + size).map(layoutView), totalCount: rows.length };
}

/** The published back page PDF of the event's first gallery, fetched from the assets. */
async function downloadBackPage(ctx: Ctx): Promise<Blob> {
  const event = findEvent(ctx.params['eventId']);
  if (!event) throw notFound('Event');
  const layout = T('ticketLayouts').first(l =>
    Number(l.programId) === Number(event.programId) && Number(l.venueId) === Number(event.venueId) && l.isPublished && !!l.backPageTicketUrl);
  const url = layout?.backPageTicketUrl || 'assets/sandbox/ticket-layouts/backside.pdf';
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(String(response.status));
    return await response.blob();
  } catch {
    // Node (self-check) has no asset server: answer a minimal PDF placeholder instead.
    return new Blob(['%PDF-1.4 sandbox back page'], { type: 'application/pdf' });
  }
}

// ---- ticket checker gate assignment -----------------------------------------

interface GateUser {
  userId: string;
  name: string;
  phone?: string;
  isActive?: boolean;
  isDownloadEnable: boolean;
}

const gateUsers = (gate: Row): Row[] => (gate.users ?? []).map((user: GateUser) => ({ ...user }));

const gateGroup = (event: Row): Row[] => {
  const galleryIds = new Set(eventVenueDetailRows(event).map(d => d.venueGalleryId));
  const gates = T('entryGates').where(g => Number(g.venueId) === Number(event.venueId) && galleryIds.has(g.venueGalleryId));
  const byName = new Map<string, Row[]>();
  for (const gate of gates) {
    const list = byName.get(gate.name) ?? [];
    list.push(gate);
    byName.set(gate.name, list);
  }
  return [...byName.entries()].map(([name, group]) => {
    const stored = T('ticketCheckerGates').first(g => String(g.eventId) === String(event.eventId) && g.gateName === name);
    return {
      id: stored?.id ?? 0,
      eventId: event.id,
      venueId: event.venueId,
      entryGateName: name,
      entryGateId: group.map(g => g.id).join(','),
      galleryNames: [...new Set(group.map(g => T('venueGalleries').get(g.venueGalleryId)?.name ?? ''))].join(','),
      ticketCheckerGateUsers: stored ? gateUsers(stored) : [],
    };
  });
};

function getCheckerGates(ctx: Ctx): Row[] {
  const event = findEvent(ctx.params['eventId']);
  if (!event) throw badRequest('Invalid Event Id');
  return gateGroup(event);
}

const downloadEnabledElsewhere = (userIds: string[], eventId: string): Row[] =>
  T('ticketCheckerGates')
    .where(g => String(g.eventId) !== String(eventId))
    .filter(g => (g.users ?? []).some((user: GateUser) => userIds.includes(user.userId) && user.isDownloadEnable))
    .flatMap(g => (g.users ?? []).filter((user: GateUser) => userIds.includes(user.userId) && user.isDownloadEnable).map((user: GateUser) => ({ ...user, gateName: g.gateName })));

/** POST: replace the gate's checker list (AddOrRemoveAsync semantics). */
function assignCheckerGate(ctx: Ctx): Row {
  const payload = ctx.body ?? {};
  const event = findEvent(payload.eventId);
  if (!event) throw badRequest('Invalid Event Id');
  const users: GateUser[] = (payload.ticketCheckerUsers ?? []).map((user: Row) => ({
    userId: toStr(user.userId),
    name: toStr(user.name),
    phone: toStr(user.phone),
    isActive: true,
    isDownloadEnable: toBool(user.isEnabled),
  }));
  const enabledElsewhere = downloadEnabledElsewhere(users.map(u => u.userId), String(event.eventId));
  for (const user of users) {
    if (user.isDownloadEnable && enabledElsewhere.some(other => other.userId === user.userId)) {
      throw badRequest('Please disable the ticket checker from other event');
    }
  }
  const gateName = toStr(payload.entryGateName);
  const gates = T('entryGates').where(g => Number(g.venueId) === Number(event.venueId) && g.name === gateName);
  if (!gates.length) throw notFound('Entry gate');
  let gate = T('ticketCheckerGates').first(g => String(g.eventId) === String(event.eventId) && g.gateName === gateName);
  if (!gate) {
    gate = T('ticketCheckerGates').insert({
      eventId: event.eventId,
      eventNumericId: event.id,
      programId: event.programId,
      venueId: event.venueId,
      gateId: gates[0].id,
      gateIds: gates.map(g => g.id),
      gateName,
      galleryNames: [...new Set(gates.map(g => T('venueGalleries').get(g.venueGalleryId)?.name ?? ''))].join(','),
      checkerIds: [],
      users: [],
      createdAt: nowIso(),
    });
  }
  const duplicate = users.find(user => T('ticketCheckerGates').some(other =>
    String(other.eventId) === String(event.eventId) && other.id !== gate!.id && (other.users ?? []).some((u: GateUser) => u.userId === user.userId)));
  if (duplicate) throw badRequest('User duplicate found');
  gate.users = users;
  gate.checkerIds = users.map(u => u.userId);
  logEvent({ serviceName: 'TicketCheckerGate', entityName: 'TicketCheckerGateUser', action: users.length ? 'Assigned' : 'Removed', entityId: gate.id, programId: event.programId, details: `${users.map(u => u.name).join(', ')} → ${gateName}` }, event);
  const view = gateGroup(event).find(g => g.entryGateName === gateName);
  return view ?? { ...gate };
}

/** EnableAll / DisableAll across the event's gates. */
function forceAssign(ctx: Ctx, enable: boolean): null {
  const gates: Row[] = Array.isArray(ctx.body) ? ctx.body : [];
  for (const payload of gates) {
    const event = findEvent(payload.eventId);
    if (!event) throw badRequest('Invalid Event Id');
    const gate = T('ticketCheckerGates').first(g => String(g.eventId) === String(event.eventId) && g.gateName === toStr(payload.entryGateName));
    if (!gate) continue;
    const users: GateUser[] = gate.users ?? [];
    if (enable) {
      const conflicts = downloadEnabledElsewhere(users.map(u => u.userId), String(event.eventId));
      if (conflicts.length) {
        throw badRequest(`The following user(s) are already download-enabled in another event: ${conflicts.map(u => `'${u.name}'`).join(', ')}`);
      }
    }
    for (const user of users) {
      const input = (payload.ticketCheckerUsers ?? []).find((u: Row) => toStr(u.userId) === user.userId);
      user.isDownloadEnable = enable && (input ? toBool(input.isEnabled, true) : true);
    }
    gate.users = users;
    if (enable) gate.checkerIds = users.map(u => u.userId);
  }
  return null;
}

function checkerGatesOfUser(ctx: Ctx): Row[] {
  const userId = ctx.params['userId'];
  return T('ticketCheckerGates')
    .where(g => (g.checkerIds ?? []).includes(userId))
    .map(g => {
      const event = findEvent(g.eventId) ?? {};
      const user = (g.users ?? []).find((u: GateUser) => u.userId === userId) ?? {};
      return {
        id: g.id,
        eventId: g.eventId,
        eventNumericId: g.eventNumericId,
        eventName: event.name ?? '',
        gateId: g.gateId,
        gateName: g.gateName,
        isDownloadEnable: !!user.isDownloadEnable,
      };
    });
}

function updateDownloadStatus(ctx: Ctx): null {
  const userId = ctx.params['userId'];
  const gateId = ctx.p('gateId');
  const status = toBool(ctx.params['status']);
  const gate = T('ticketCheckerGates').get(gateId) ?? T('ticketCheckerGates').rows.find(g => (g.gateIds ?? []).includes(gateId));
  if (!gate) throw notFound('Gate');
  const user = (gate.users ?? []).find((u: GateUser) => u.userId === userId);
  if (user) user.isDownloadEnable = status;
  return null;
}

function removeGateUser(ctx: Ctx): null {
  const gate = T('ticketCheckerGates').get(ctx.p('id'));
  if (!gate) throw notFound('Gate');
  logActivity({ serviceName: 'TicketCheckerGate', entityName: 'TicketCheckerGateUser', action: 'Deleted', entityId: gate.id, programId: gate.programId, details: gate.gateName, by: undefined });
  T('ticketCheckerGates').remove(gate.id);
  return null;
}

// ---- raffle draw -------------------------------------------------------------

function raffleDraws(ctx: Ctx): Row[] {
  const eventId = ctx.n('eventId');
  return T('raffleDraws').rows.filter(r => !eventId || Number(r.eventId) === eventId);
}

function raffleTicketDetails(ctx: Ctx): Row {
  const event = findEvent(ctx.params['eventId']);
  if (!event) throw notFound('Event');
  const ticketNumber = ctx.params['ticketNumber'];
  if (T('raffleDraws').some(r => r.ticketNumber === ticketNumber)) throw badRequest('This ticket is already added');
  const ticket = T('tickets').first(t => t.ticketNumber === ticketNumber);
  if (!ticket) throw badRequest('This ticket is not system generated.');
  if (String(ticket.eventId) !== String(event.eventId)) throw badRequest('This ticket ID is not valid for this event. Please enter a valid ticket ID for this event.');
  const order = T('userBookingOrders').get(ticket.orderId);
  return {
    ticketNumber: ticket.ticketNumber,
    ticketHolderName: order?.customerName ?? '',
    ticketHolderIdentification: order?.customerPhone ?? '',
    orderNumber: order?.orderNumber ?? '',
    ticketType: ticket.reservationId ? 'Complimentary' : 'User',
    bookingOrderDateTime: order?.createdAt ?? '',
    eventPublicId: event.eventId,
  };
}

function addRaffleDraw(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  const event = findEvent(toNum(body.eventLongId));
  if (!event) throw notFound('Event');
  const row = T('raffleDraws').insert({
    eventId: event.id,
    eventPublicId: event.eventId,
    programId: event.programId,
    ticketNumber: toStr(body.ticketNumber),
    ticketHolderName: toStr(body.ticketHolderName),
    ticketHolderIdentification: toStr(body.ticketHolderIdentification),
    orderNumber: toStr(body.orderNumber),
    ticketType: toStr(body.ticketType),
    bookingOrderDateTime: body.bookingOrderDateTime ? asLocalIso(body.bookingOrderDateTime) : '',
    createdAt: nowIso(),
  });
  logEvent({ serviceName: 'RaffleDraw', entityName: 'RaffleDraw', action: 'Added', entityId: row.id, programId: event.programId, details: `Winner ${row.ticketNumber} added` }, event);
  return { ...row };
}

// ---- activity log ------------------------------------------------------------

function activityLogs(ctx: Ctx): Row {
  // The global page always sends serviceName=Admin (the service scope), so it filters nothing here.
  let rows = T('activityLogs').rows.filter(log => {
    const serviceName = ctx.q('serviceName');
    return !serviceName || serviceName === 'Admin' || String(log.serviceName) === serviceName;
  });
  const excludes = ctx.query.getAll('entityNamesToExclude');
  if (excludes.length) rows = rows.filter(log => !excludes.some(name => name.toLowerCase() === String(log.entityName).toLowerCase()));
  const search = ctx.q('search');
  if (search) {
    const needle = search.toLowerCase();
    rows = rows.filter(log => `${log.entityName} ${log.details} ${log.action}`.toLowerCase().includes(needle));
  }
  rows = [...rows].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const size = ctx.n('pageSize', 10) > 0 ? ctx.n('pageSize', 10) : 10;
  const offset = ctx.n('pageOffset') * size;
  return { items: rows.slice(offset, offset + size).map(activityLogView), totalCount: rows.length };
}

function eventActivityLogs(ctx: Ctx): Row {
  const event = findEvent(ctx.params['eventId']);
  if (!event) throw notFound('Event');
  const ids = [String(event.id), String(event.eventId)];
  const all = activityLogs(ctx) as Row;
  // Only rows tagged with this event's GUID (or numeric id) belong to the tab.
  const items = all.items.filter((log: Row) => {
    try {
      return ids.includes(String(JSON.parse(log.entityContext ?? '')?.EventId ?? ''));
    } catch {
      return false;
    }
  });
  return { ...all, items, totalCount: items.length };
}

// ---- booking service: capacity adjustments and seat reservations --------------

const bookingRoles = ROLES.EVENT_ACCESS;

const eventByNumeric = (id: number): Row => {
  const event = findEvent(id);
  if (!event) throw notFound('Event');
  return event;
};

const eventLevel = (event: Row, levelId: number): Row => {
  const detail = eventVenueDetailRows(event).find(d => d.blockLevelId === levelId);
  if (!detail) throw notFound('Level');
  return detail;
};

function capacityAdjustmentView(row: Row): Row {
  const deallocated = T('eventCapacityAdjustments').where(a => a.action === 'Deallocate' && Number(a.caId) === Number(row.id));
  const reservedSeats = new Set(
    T('seatReservations')
      .where(r => r.action === 'Reserved' && r.blockLevelId === row.levelId && Number(r.eventNumericId) === Number(row.eventNumericId))
      .flatMap(r => reservationAvailableSeats(r)),
  );
  const allocated = seatsList(row.seats).filter(seat => !deallocated.some(d => seatsList(d.seats).includes(seat)));
  const stillFree = allocated.filter(seat => !reservedSeats.has(seat));
  return { ...row, availableSeats: seatsToString([...new Set(stillFree)]) };
}

function capacityByEventLevel(ctx: Ctx): Row[] {
  const event = eventByNumeric(ctx.n('eventId'));
  const levelId = ctx.n('levelId');
  const action = ctx.q('action');
  let rows = rowsForEvent('eventCapacityAdjustments', event).filter(a => a.levelId === levelId);
  if (action === 'Allocate') {
    const deallocatedIds = new Set(rows.filter(r => r.action === 'Deallocate').map(r => Number(r.caId)));
    rows = rows.filter(r => r.action === 'Allocate' ? !deallocatedIds.has(Number(r.id)) : true);
  } else if (action) {
    rows = rows.filter(r => r.action === action);
  }
  return rows.map(r => (r.action === 'Allocate' ? capacityAdjustmentView(r) : { ...r }));
}

function createCapacityAdjustment(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  const eventId = toNum(body.eventId);
  const galleryId = toNum(body.galleryId);
  const blockId = toNum(body.blockId);
  const levelId = toNum(body.levelId);
  const capacity = toNum(body.ticketingCapacity);
  if (eventId <= 0) throw badRequest('Event ID is required');
  if (galleryId <= 0) throw badRequest('Gallery ID is required.');
  if (blockId <= 0) throw badRequest('Block ID is required.');
  if (levelId <= 0) throw badRequest('Level ID is required.');
  if (capacity <= 0) throw badRequest('Ticketing capacity must be greater than zero.');
  const action = toStr(body.action) === 'Deallocate' ? 'Deallocate' : 'Allocate';
  const event = eventByNumeric(eventId);
  const level = eventLevel(event, levelId);
  if (!level.isGalleryActive || !level.isBlockActive || !level.isLevelActive) {
    throw badRequest('gallery_or_block_or_level_inactive');
  }
  const seats = seatsToString(body.seats);
  const levelData = buildEventTree(event)
    .flatMap((gallery: Row) => gallery.children.flatMap((block: Row) => block.children))
    .find((node: Row) => Number(node.data.levelId) === levelId)!.data;
  if (action === 'Deallocate') {
    const source = toNum(body.caId) ? T('eventCapacityAdjustments').get(toNum(body.caId)) : undefined;
    if (!source || source.action !== 'Allocate') throw badRequest('Capacity Adjustment is Required to deallocate.');
    const deallocated = T('eventCapacityAdjustments').where(a => a.action === 'Deallocate' && Number(a.caId) === Number(source.id));
    const remaining = toNum(source.ticketingCapacity) - deallocated.reduce((sum, a) => sum + toNum(a.ticketingCapacity), 0);
    if (capacity > remaining) throw badRequest('cannot_deallocate_more_than_allocate');
    if (capacity > levelData.availableCapacity) throw badRequest('no_seats_available');
    if (seats) {
      const available = seatsList(capacityAdjustmentView(source).availableSeats);
      const unknown = seatsList(seats).filter(seat => !available.includes(seat));
      if (unknown.length) throw badRequest(`Seats not allocated or already released: ${unknown.join(', ')}`);
    }
  } else if (seats) {
    // Allocation adds new seat numbers, so the level must not already have them.
    const existing = new Set([...seatsList(levelData.seats), ...seatsList(levelData.allocatedSeats)]);
    const already = seatsList(seats).filter(seat => existing.has(seat));
    if (already.length) throw badRequest(`Cannot allocate these seats because they already exist in the system: ${already.join(', ')}`);
  }
  const row = T('eventCapacityAdjustments').insert({
    publicId: newGuid(),
    eventId,
    eventNumericId: eventId,
    programId: toNum(body.programId) || event.programId,
    galleryId,
    blockId,
    levelId,
    ticketingCapacity: capacity,
    hasSeats: toBool(body.hasSeats),
    seats: seats || null,
    action,
    caId: toNum(body.caId) || null,
    adjustmentNumber: nextNumber('eventCapacityAdjustments', 'CA'),
    createdAt: nowIso(),
    createdBy: undefined,
  });
  logEvent({ serviceName: 'Booking', entityName: 'EventCapacityAdjustment', action: action === 'Allocate' ? 'Allocated' : 'Deallocated', entityId: row.id, programId: row.programId, details: `${capacity} seats ${action.toLowerCase()} on ${level.galleryName} > ${level.blockName} > ${level.levelName}` }, event);
  return capacityAdjustmentView(row);
}

function reservationView(row: Row): Row {
  return { ...row, availableSeats: reservationAvailableSeats(row).join(',') };
}

function seatReservationsByEventLevel(ctx: Ctx): Row[] {
  const event = eventByNumeric(ctx.n('eventId'));
  const levelId = ctx.n('levelId');
  const actionType = ctx.q('actionType');
  let rows = rowsForEvent('seatReservations', event).filter(r => r.blockLevelId === levelId);
  if (actionType) rows = rows.filter(r => r.action === actionType);
  return rows.sort((a, b) => Number(a.id) - Number(b.id)).map(reservationView);
}

function createSeatReservation(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  const event = eventByNumeric(toNum(body.eventId));
  const level = eventLevel(event, toNum(body.levelId));
  const seats = seatsToString(body.seats);
  const numberOfSeats = toNum(body.numberOfSeats);
  const action = toStr(body.action) === 'Released' ? 'Released' : 'Reserved';

  // "Reserved" with a reservationId is the Release dialog moving seats to another reservation type.
  if (action === 'Reserved' && !toNum(body.reservationId)) {
    const levelNode = buildEventTree(event)
      .flatMap((gallery: Row) => gallery.children.flatMap((block: Row) => block.children))
      .find((node: Row) => Number(node.data.levelId) === Number(level.blockLevelId));
    if (seats) {
      const pool = seatsList(levelNode?.data.availableForReserveSeats ?? level.seats);
      const unknown = seatsList(seats).filter(seat => !pool.includes(seat));
      if (unknown.length || !seatsList(seats).length) throw badRequest('no_seats_available');
    } else {
      const available = Number(levelNode?.data.availableCapacity ?? 0);
      if (numberOfSeats <= 0 || numberOfSeats > available) throw badRequest('no_seats_available');
    }
    const row = T('seatReservations').insert({
      publicId: newGuid(),
      eventId: event.eventId,
      eventNumericId: event.id,
      programId: toNum(body.programId) || event.programId,
      galleryId: toNum(body.galleryId) || level.venueGalleryId,
      blockId: toNum(body.blockId) || level.galleryBlockId,
      blockLevelId: level.blockLevelId,
      type: toStr(body.type) || null,
      reservationCategory: toStr(body.reservationCategory) || null,
      numberOfSeats: seats ? seatsList(seats).length : numberOfSeats,
      remainingReservedSeat: seats ? seatsList(seats).length : numberOfSeats,
      action: 'Reserved',
      hasSeats: toBool(body.hasSeats),
      seats: seats || null,
      availableSeats: seats ? seatsList(seats) : [],
      reservationNumber: nextNumber('seatReservations', 'RES'),
      createdAt: nowIso(),
      createdBy: undefined,
    });
    logEvent({ serviceName: 'Booking', entityName: 'SeatReservation', action: 'Reserved', entityId: row.id, programId: row.programId, details: `${row.reservationNumber} · ${row.numberOfSeats} ${row.type ?? ''} seats on ${level.galleryName} > ${level.blockName} > ${level.levelName}` }, event);
    return reservationView(row);
  }

  // Release: only from a Reserved row, only what it still holds, and only if no tickets exist yet.
  const parent = toNum(body.reservationId) ? T('seatReservations').get(toNum(body.reservationId)) : undefined;
  if (!parent || parent.action !== 'Reserved') throw badRequest('Capacity Adjustment is Required to deallocate.');
  const reservedForParent = T('tickets').some(t => t.reservationId === parent.publicId && (t.status === 'Requested' || t.status === 'Generated'));
  if (reservedForParent) throw badRequest('reservation_ticket_already_requested_or_generated');
  const remaining = toNum(parent.remainingReservedSeat);
  if (numberOfSeats > remaining) throw badRequest('cannot_released_more_than_reserved');
  const releaseCategory = toStr(body.ReleaseCategory) || null;
  const held = reservationAvailableSeats(parent);
  if (seatsList(seats).some(seat => !held.includes(seat))) throw badRequest('cannot_released_more_than_reserved');
  const releaseSeats = seats || seatsToString(held.slice(0, numberOfSeats));
  const row = T('seatReservations').insert({
    publicId: newGuid(),
    eventId: event.eventId,
    eventNumericId: event.id,
    programId: toNum(body.programId) || event.programId,
    galleryId: parent.galleryId,
    blockId: parent.blockId,
    blockLevelId: parent.blockLevelId,
    type: toStr(body.type) || null,
    reservationCategory: releaseCategory === 'ToOnline' ? null : toStr(body.reservationCategory) || null,
    releaseCategory,
    numberOfSeats: seats ? seatsList(seats).length : numberOfSeats,
    remainingReservedSeat: action === 'Reserved' ? (seats ? seatsList(seats).length : numberOfSeats) : 0,
    action,
    hasSeats: toBool(body.hasSeats),
    seats: releaseSeats || null,
    availableSeats: seatsList(releaseSeats),
    reservationId: parent.id,
    reservationNumber: action === 'Reserved' ? nextNumber('seatReservations', 'RES') : parent.reservationNumber,
    createdAt: nowIso(),
    createdBy: undefined,
  });
  parent.remainingReservedSeat = remaining - (seats ? seatsList(seats).length : numberOfSeats);
  parent.availableSeats = reservationAvailableSeats(parent);
  logEvent({ serviceName: 'Booking', entityName: 'SeatReservation', action: 'Released', entityId: row.id, programId: row.programId, details: `${parent.reservationNumber} released ${row.numberOfSeats} seats` }, event);
  return reservationView(row);
}

// ---- registration ------------------------------------------------------------

export function registerProgramEventRoutes(): void {
  const adminEvent = ROLES.ADMIN_EVENT;
  const eventAccess = ROLES.EVENT_ACCESS;

  // Program venue mapping (ProgramVenueController: admin + event manager)
  route('admin', 'POST', '/programVenue', adminEvent, createProgramVenue);
  route('admin', 'GET', '/programVenue/#programId', adminEvent, programVenuesOf);

  // Program venue details copy + sync (ProgramVenueDetailsController)
  route('admin', 'POST', '/programVenueDetails/#programId', adminEvent, postProgramVenueDetailsAll);
  route('admin', 'POST', '/programVenueDetails/#programId/#venueId', adminEvent, postProgramVenueDetails);
  route('admin', 'GET', '/programVenueDetails/#programId/#venueId', adminEvent, getProgramVenueDetails);
  route('admin', 'PUT', '/programVenueDetails/update/#id', adminEvent, updateProgramVenueDetail);
  route('admin', 'GET', '/programVenueDetails/venue-galleries/#programId/#venueId', adminEvent, getVenueGalleries);
  route('admin', 'GET', '/programVenueDetails/venue-details/#programId', adminEvent, getVenueDetailsByProgram);
  route('admin', 'GET', '/programVenueDetails/sync-status/#programId/#venueId', adminEvent, syncStatus);

  // Program settings + teams
  route('admin', 'GET', '/program-settings/#programId', adminEvent, getProgramSettings);
  route('admin', 'PUT', '/program-settings', adminEvent, updateProgramSettings);
  route('admin', 'GET', '/teams/program/#programId', adminEvent, ctx => T('teams').where(t => Number(t.programId) === ctx.p('programId')).map(t => ({ ...t })));
  route('admin', 'GET', '/teams/list', adminEvent, ctx => T('teams').rows.map(t => ({ ...t })));
  route('admin', 'PUT', '/teams/toggle-status/#id', adminEvent, toggleTeam);
  route('admin', 'GET', '/teams/#id', adminEvent, ctx => {
    const team = T('teams').get(ctx.p('id'));
    if (!team) throw notFound('Team');
    return { ...team };
  });
  route('admin', 'GET', '/teams', adminEvent, listTeams);
  route('admin', 'POST', '/teams', adminEvent, createTeam);
  route('admin', 'PUT', '/teams/#id', adminEvent, updateTeam);
  route('admin', 'DELETE', '/teams/#id', adminEvent, deleteTeam);

  // Events (EventsController: admin, event manager, ticket manager, BCB personnel)
  route('admin', 'GET', '/events/search', eventAccess, searchEvents);
  route('admin', 'GET', '/events/list', eventAccess, listEvents);
  route('admin', 'GET', '/events/published/list', eventAccess, publishedEvents);
  route('admin', 'GET', '/events/filtered-list/:status/#count', eventAccess, filteredEvents);
  route('admin', 'GET', '/events/by-public-id/:eventId', eventAccess, eventByPublicId);
  route('admin', 'GET', '/events/program/#programId/events', eventAccess, eventsOfProgram);
  route('admin', 'POST', '/events/program/#programId/events', eventAccess, eventsOfProgram);
  route('admin', 'GET', '/events/programs/#programId/events/no-end-date-check', eventAccess, eventsOfProgram);
  route('admin', 'PUT', '/events/publish/#id', eventAccess, publishEvent);
  route('admin', 'PUT', '/events/unpublish/#id', eventAccess, unpublishEvent);
  route('admin', 'PUT', '/events/toggle-status/#id', eventAccess, toggleEvent);
  route('admin', 'POST', '/events/duplicate/#id', eventAccess, duplicateEvent);
  route('admin', 'GET', '/events/:startDatetime/:endDateTime/:eventId', eventAccess, eventsInWindow);
  route('admin', 'GET', '/events/#id', eventAccess, getEvent);
  route('admin', 'GET', '/events', eventAccess, pagedEvents);
  route('admin', 'POST', '/events', eventAccess, createEvent);
  route('admin', 'PUT', '/events/#id', eventAccess, updateEvent);
  route('admin', 'DELETE', '/events/#id', eventAccess, deleteEvent);

  // Gallery pricing & capacity tree (EventsVenueDetailsController)
  route('admin', 'GET', '/eventsVenueDetails/get-level/:eventId/#levelId', eventAccess, getEventLevel);
  route('admin', 'GET', '/eventsVenueDetails/venue-details/:eventId', eventAccess, ctx => {
    const event = findEvent(ctx.params['eventId']);
    if (!event) throw notFound('Event');
    return eventVenueDetailRows(event);
  });
  route('admin', 'PUT', '/eventsVenueDetails/#eventId/#levelId/#price', eventAccess, updateEventLevelPrice);
  route('admin', 'POST', '/eventsVenueDetails/galleries/by-event-ids', eventAccess, galleriesByEventIds);
  route('admin', 'GET', '/eventsVenueDetails/:eventId', eventAccess, getEventTree);

  // Event settings
  route('admin', 'GET', '/event-settings/:eventId', eventAccess, getEventSettings);
  route('admin', 'PUT', '/event-settings/:eventId', eventAccess, updateEventSettings);

  // Ticket attributes + layouts
  route('admin', 'GET', '/ticket-attributes/program/#programId', eventAccess, getTicketAttributes);
  route('admin', 'PUT', '/ticket-attributes/#id', eventAccess, updateTicketAttributes);
  route('admin', 'GET', '/ticket-layout/venue/#programId/#venueId', eventAccess, layoutsByVenue);
  route('admin', 'GET', '/ticket-layout/program/#programId', eventAccess, layoutsByProgram);
  /** The layout of one program / venue / gallery — what ticket generation looks up. */
  const layoutOf = (ctx: Ctx, publishedOnly = false): Row | null => {
    const layout = T('ticketLayouts').first(l =>
      Number(l.programId) === ctx.p('programId') && Number(l.venueId) === ctx.p('venueId') && Number(l.venueGalleryId) === ctx.p('venueGalleryId') && (!publishedOnly || l.isPublished));
    return layout ? layoutView(layout) : null;
  };
  route('admin', 'GET', '/ticket-layout/configs/#programId/#venueId/#venueGalleryId', eventAccess, ctx => layoutOf(ctx));
  route('admin', 'GET', '/ticket-layout/published/#programId/#venueId/#venueGalleryId', eventAccess, ctx => layoutOf(ctx, true));
  route('admin', 'GET', '/ticket-layout/back-page/#programId/#venueId/#venueGalleryId', eventAccess, ctx => layoutOf(ctx));
  route('admin', 'PUT', '/ticket-layout/duplicate/#id', eventAccess, duplicateTicketLayout);
  route('admin', 'PUT', '/ticket-layout/publish/#id', eventAccess, publishTicketLayout);
  route('admin', 'PUT', '/ticket-layout/unpublish/#id', eventAccess, unpublishTicketLayout);
  route('admin', 'POST', '/ticket-layout/upload/back-page/#id', eventAccess, uploadTicketLayout);
  route('admin', 'POST', '/ticket-layout/upload/#id', eventAccess, uploadTicketLayout);
  route('admin', 'DELETE', '/ticket-layout/delete-pdf/back-page/#id', eventAccess, deleteTicketLayoutFile);
  route('admin', 'DELETE', '/ticket-layout/delete-pdf/#id', eventAccess, deleteTicketLayoutFile);
  route('admin', 'GET', '/ticket-layout/download-backpage/:eventId', eventAccess, downloadBackPage);
  route('admin', 'GET', '/ticket-layout/#id', eventAccess, getTicketLayout);
  route('admin', 'GET', '/ticket-layout', eventAccess, listTicketLayouts);
  route('admin', 'POST', '/ticket-layout', eventAccess, createTicketLayout);
  route('admin', 'PUT', '/ticket-layout/#id', eventAccess, updateTicketLayout);
  route('admin', 'DELETE', '/ticket-layout/#id', eventAccess, deleteTicketLayout);

  // Checker gate assignment (TicketCheckerGateController: admin + event manager)
  route('admin', 'POST', '/ticket-checker-gate/force-assign', adminEvent, ctx => forceAssign(ctx, true));
  route('admin', 'POST', '/ticket-checker-gate/force-unassign', adminEvent, ctx => forceAssign(ctx, false));
  route('admin', 'GET', '/ticket-checker-gate/user/:userId', ROLES.ALL, checkerGatesOfUser);
  route('admin', 'PUT', '/ticket-checker-gate/update-download-status/:userId/#gateId/:status', ROLES.ALL, updateDownloadStatus);
  route('admin', 'DELETE', '/ticket-checker-gate/remove-user/#id', ROLES.ALL, removeGateUser);
  route('admin', 'GET', '/ticket-checker-gate/#eventId', adminEvent, getCheckerGates);
  route('admin', 'POST', '/ticket-checker-gate', adminEvent, assignCheckerGate);

  // Raffle draw winners
  route('admin', 'GET', '/raffle-draw/details/:eventId/:ticketNumber', adminEvent, raffleTicketDetails);
  route('admin', 'GET', '/raffle-draw', adminEvent, raffleDraws);
  route('admin', 'POST', '/raffle-draw', adminEvent, addRaffleDraw);

  // Activity log (global + per event)
  route('admin', 'GET', '/activity-log/event/:eventId', adminEvent, eventActivityLogs);
  route('admin', 'GET', '/activity-log', adminEvent, activityLogs);

  // Booking service: capacity adjustments and complimentary/partner reservations
  route('booking', 'GET', '/event-capacity-adjustment/by-event-level', bookingRoles, capacityByEventLevel);
  route('booking', 'POST', '/event-capacity-adjustment', bookingRoles, createCapacityAdjustment);
  route('booking', 'GET', '/seat-reservation/by-event-level', bookingRoles, seatReservationsByEventLevel);
  route('booking', 'POST', '/seat-reservation', bookingRoles, createSeatReservation);
}
