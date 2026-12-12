// GOBCB sandbox — Venue Management endpoints, mirroring VenuesController / VenueManager.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Tables: venues, venueGalleries, galleryBlocks, blockLevels, entryGates, miniGates.

import { db, logActivity, Row } from '../db';
import { badRequest, Ctx, fileText, notFound, route, ROLES } from '../router';
import { LayoutGallery, svgKeysFromUpload, svgKeysToLayout } from '../rules/svg';
import { generateSeats, rollUpCapacity, rowLetters } from '../rules/capacity';
import { hasActivePublishedEvents, hasRunningEvents, TimedEvent } from '../rules/events';
import { blockName, galleryName, levelName } from '../rules/names';
import { seatsList, seatsToString, toBool, toNum, toStr } from '../rules/convert';
import { paginate, searchRows } from '../rules/query';

const T = (name: string) => db.table(name);

/** The SVG map as a URL the portal can fetch, preview and re-upload like a stored file. */
export const svgDataUrl = (svgText: string): string => (svgText ? `data:image/svg+xml;utf8,${encodeURIComponent(svgText)}` : '');

const venueType = (value: unknown): string => (toNum(value, 1) === 2 || toStr(value) === 'Exhibition Hall' ? 'Exhibition Hall' : 'Stadium');

export const galleriesOf = (venueId: number): Row[] => T('venueGalleries').where(g => g.venueId === venueId);
export const blocksOf = (venueId: number): Row[] => T('galleryBlocks').where(b => b.venueId === venueId);
export const levelsOf = (venueId: number): Row[] => T('blockLevels').where(l => l.venueId === venueId);

/** Events at a venue with the timing fields the status rules need. */
export function timedEventsAt(venueId: number): TimedEvent[] {
  return T('events')
    .where(e => Number(e.venueId) === Number(venueId))
    .map(event => {
      const settings = T('eventSettings').first(s => s.eventId === event.eventId || s.eventId === event.id);
      return {
        startDateTime: event.startDateTime,
        endDateTime: event.endDateTime,
        isPublished: !!event.isPublished,
        ticketSellingStartFromHour: toNum(settings?.ticketSellingStartFromHour, 0),
      };
    });
}

/** A venue with a published event that has not ended yet is locked for layout edits. */
export const venueIsLocked = (venueId: number): boolean => hasActivePublishedEvents(timedEventsAt(venueId));

const gatesFor = (table: 'entryGates' | 'miniGates', blockLevelId: number): Row[] =>
  T(table)
    .where(g => g.blockLevelId === blockLevelId)
    .map(g => ({ id: g.id, name: g.name, isActive: !!g.isActive }));

/** The Gallery → Block → Level tree with each level's gates, as the layout page reads it. */
export function galleryTree(venueId: number): Row[] {
  const blocks = blocksOf(venueId);
  const levels = levelsOf(venueId);
  return galleriesOf(venueId).map(gallery => ({
    ...gallery,
    galleryBlocks: blocks
      .filter(block => block.venueGalleryId === gallery.id)
      .map(block => ({
        ...block,
        galleryBlockEntryGates: [],
        blockLevels: levels
          .filter(level => level.galleryBlockId === block.id)
          .map(level => ({
            ...level,
            blockLevelEntrieGates: gatesFor('entryGates', level.id),
            blockLevelMiniGates: gatesFor('miniGates', level.id),
          })),
      })),
  }));
}

/** Venue as the portal sees it: no raw SVG text, capacity rolled up, lock state computed. */
export function venueView(venue: Row): Row {
  const view: Row = {};
  for (const key of Object.keys(venue)) if (key !== 'svgText') view[key] = venue[key];
  view.totalCapacity = rollUpCapacity(levelsOf(venue.id));
  view.isAssigned = venueIsLocked(venue.id);
  return view;
}

export interface SeatPlan {
  rows: number;
  perRow: number;
}

export interface LevelSpec {
  name?: string;
  capacity?: number;
  seats?: SeatPlan;
}

export interface GallerySpec {
  name?: string;
  ticketColor?: string;
  seatType?: string;
  /** Shared evenly between the gallery's levels that have no capacity of their own. */
  capacity?: number;
  seats?: SeatPlan;
  blocks?: Record<string, { name?: string }>;
  levels?: Record<string, LevelSpec>;
}

/**
 * Create the Gallery → Block → Level skeleton for a layout produced from SVG keys.
 * Rows already present are kept — the backend's merge on a new map is additive.
 * `specs` optionally names the rows and gives levels a capacity or a seat plan;
 * `autoName` fills names the specs leave out from the keys (used by the seed —
 * rows created from an upload start blank, like the backend's).
 */
export function applyLayout(venueId: number, layout: LayoutGallery[], specs: Record<string, GallerySpec> = {}, autoName = false): void {
  const galleries = T('venueGalleries');
  const blocks = T('galleryBlocks');
  const levels = T('blockLevels');
  layout.forEach((node, galleryIndex) => {
    const spec = specs[node.svgKey] ?? {};
    const ownLevels = node.blocks.flatMap(b => b.levels);
    const sharedCapacity = Math.floor((spec.capacity ?? 0) / (ownLevels.length || 1));
    let gallery = galleries.first(g => g.venueId === venueId && g.svgKey.toLowerCase() === node.svgKey.toLowerCase());
    if (!gallery) {
      gallery = galleries.insert({
        venueId,
        name: spec.name ?? (autoName ? galleryName(node.svgKey) : ''),
        svgKey: node.svgKey,
        seatType: spec.seatType ?? '',
        ticketColor: spec.ticketColor ?? '',
        isSeatMapped: true,
        isSellable: true,
        isActive: true,
        sortOrder: galleryIndex,
      });
    }
    node.blocks.forEach((blockNode, blockIndex) => {
      let block = blocks.first(b => b.venueId === venueId && b.svgKey.toLowerCase() === blockNode.svgKey.toLowerCase());
      if (!block) {
        block = blocks.insert({
          venueId,
          venueGalleryId: gallery!.id,
          name: spec.blocks?.[blockNode.svgKey]?.name ?? (autoName ? blockName(blockNode.svgKey) : ''),
          svgKey: blockNode.svgKey,
          isSeatMapped: true,
          isSellable: true,
          isActive: true,
          sortOrder: blockIndex,
        });
      }
      blockNode.levels.forEach((levelNode, levelIndex) => {
        if (levels.some(l => l.venueId === venueId && l.svgKey.toLowerCase() === levelNode.svgKey.toLowerCase())) return;
        const levelSpec = spec.levels?.[levelNode.svgKey] ?? {};
        const plan = levelSpec.seats ?? spec.seats;
        const seats = plan ? generateSeats(rowLetters(plan.rows), plan.perRow) : levelNode.seats;
        levels.insert({
          venueId,
          venueGalleryId: gallery!.id,
          galleryBlockId: block!.id,
          name: levelSpec.name ?? (autoName ? levelName(levelNode.svgKey) : ''),
          svgKey: levelNode.svgKey,
          seatingCapacity: seats.length || levelSpec.capacity || sharedCapacity,
          hasSeats: seats.length > 0,
          seats: seats.length ? seats.join(',') : null,
          isSeatMapped: true,
          isSellable: true,
          isActive: true,
          sortOrder: levelIndex,
        });
      });
    });
  });
}

/** Editing a venue's layout invalidates the copy every mapped program holds of it. */
export function markProgramVenuesUnsynced(venueId: number): void {
  for (const row of T('programVenues').where(pv => Number(pv.venueId) === Number(venueId))) row.isSynced = false;
  for (const row of T('programVenueDetails').where(d => Number(d.venueId) === Number(venueId))) row.isSynced = false;
}

// ---- endpoints ---------------------------------------------------------------

function listVenues(ctx: Ctx) {
  const rows = searchRows(T('venues').rows, ctx.q('search') || ctx.q('searchText'), ['name', 'location', 'shortName']);
  const page = paginate(rows, ctx.n('pageOffset'), ctx.n('pageSize', 100));
  return { items: page.items.map(venueView), totalCount: page.totalCount };
}

function getVenue(ctx: Ctx) {
  const venue = T('venues').get(ctx.n('venueId'));
  if (!venue) throw notFound('Venue');
  return { ...venueView(venue), venueGalleries: galleryTree(venue.id) };
}

function getGalleries(ctx: Ctx) {
  const venue = T('venues').get(ctx.n('venueId'));
  if (!venue) throw notFound('Venue');
  return galleryTree(venue.id);
}

function getBlocks(ctx: Ctx) {
  const gallery = T('venueGalleries').get(ctx.n('venueGalleryId'));
  if (!gallery) throw notFound('Gallery');
  return galleryTree(gallery.venueId).find(g => g.id === gallery.id)?.galleryBlocks ?? [];
}

function getLevels(ctx: Ctx) {
  const block = T('galleryBlocks').get(ctx.n('galleryBlockId'));
  if (!block) throw notFound('Block');
  return galleryTree(block.venueId).flatMap(g => g.galleryBlocks).find(b => b.id === block.id)?.blockLevels ?? [];
}

function hasRunningEventsAt(ctx: Ctx) {
  if (!T('venues').get(ctx.p('venueId'))) throw notFound('Venue');
  return hasRunningEvents(timedEventsAt(ctx.p('venueId')));
}

/** Venues mapped to a program, as plain venue rows (the dropdowns read name/location). */
function venuesByProgram(ctx: Ctx) {
  return T('programVenues')
    .where(pv => Number(pv.programId) === ctx.p('programId'))
    .flatMap(pv => {
      const venue = T('venues').get(pv.venueId);
      if (!venue) return [];
      return [{ ...venueView(venue), venueGalleries: galleryTree(venue.id), programVenueId: pv.id, isSynced: pv.isSynced ?? true }];
    });
}

async function createVenue(ctx: Ctx) {
  const svgText = await fileText('svgMapImageFile', ctx);
  if (!svgText) throw badRequest('Venue SVG map is required.');
  const now = new Date().toISOString();
  const venue = T('venues').insert({
    name: toStr(ctx.body.name),
    shortName: toStr(ctx.body.shortName),
    location: toStr(ctx.body.location),
    type: venueType(ctx.body.type),
    svgText,
    svgMapImage: svgDataUrl(svgText),
    createdAt: now,
    updatedAt: now,
  });
  applyLayout(venue.id, svgKeysToLayout(svgKeysFromUpload(ctx.body.svgKeys, svgText)));
  logActivity({ serviceName: 'Venues', entityName: 'Venue', action: 'Venue created', entityId: venue.id, details: venue.name, by: ctx.account?.name });
  return { ...venueView(venue), venueGalleries: galleryTree(venue.id) };
}

async function updateVenue(ctx: Ctx) {
  const venue = T('venues').get(ctx.p('venueId'));
  if (!venue) throw notFound('Venue');
  const next = {
    name: toStr(ctx.body.name) || venue.name,
    shortName: toStr(ctx.body.shortName) || venue.shortName,
    location: toStr(ctx.body.location) || venue.location,
    type: ctx.body.type !== undefined ? venueType(ctx.body.type) : venue.type,
  };
  const identityChanged = (['name', 'shortName', 'location', 'type'] as const).some(key => next[key] !== venue[key]);
  if (identityChanged && venueIsLocked(venue.id)) {
    throw badRequest('This venue is currently being used. You cannot update that information.');
  }
  const svgText = await fileText('svgMapImageFile', ctx);
  if (svgText) {
    // A new map adds the keys it introduces; existing rows keep their configuration.
    applyLayout(venue.id, svgKeysToLayout(svgKeysFromUpload(ctx.body.svgKeys, svgText)));
    venue.svgText = svgText;
    venue.svgMapImage = svgDataUrl(svgText);
    markProgramVenuesUnsynced(venue.id);
  }
  Object.assign(venue, next, { updatedAt: new Date().toISOString() });
  logActivity({ serviceName: 'Venues', entityName: 'Venue', action: 'Venue updated', entityId: venue.id, details: venue.name, by: ctx.account?.name });
  return { ...venueView(venue), venueGalleries: galleryTree(venue.id) };
}

const IN_USE = (what: string) => badRequest(`This ${what} is currently being used. You cannot update that information.`);

/**
 * Save Layout. Rows with id 0 are created, the others updated, and rows the form no
 * longer holds are removed with their gates. A locked venue (published event not yet
 * ended) accepts no change to the rows it already has.
 */
function saveLayout(ctx: Ctx) {
  const venueId = toNum(ctx.body?.venueId) || ctx.p('venueId');
  const venue = T('venues').get(venueId);
  if (!venue) throw notFound('Venue');
  const locked = venueIsLocked(venue.id);
  const galleries = T('venueGalleries');
  const blocks = T('galleryBlocks');
  const levels = T('blockLevels');
  const kept = { galleries: new Set<number>(), blocks: new Set<number>(), levels: new Set<number>() };

  /** Create or update one gallery/block/level row from the form value. */
  const saveRow = (kind: 'galleries' | 'blocks' | 'levels', table: typeof galleries, incoming: any, parents: object): Row | null => {
    if (!incoming) return null;
    const values = {
      name: toStr(incoming.name),
      svgKey: toStr(incoming.svgKey),
      isActive: toBool(incoming.isActive, true),
      isSeatMapped: toBool(incoming.isSeatMapped, true),
      isSellable: toBool(incoming.isSellable, true),
    };
    const extra = extraFields(incoming);
    const row = toNum(incoming.id) > 0 ? table.get(incoming.id) : undefined;
    const label = kind === 'galleries' ? 'gallery' : kind === 'blocks' ? 'block' : 'level';
    if (!row) {
      if (locked) throw IN_USE(label);
      return table.insert({ ...values, ...parents, ...extra });
    }
    if (locked) {
      const changed = (Object.keys(values) as (keyof typeof values)[]).some(key => row[key] !== values[key])
        || Object.keys(extra).some(key => row[key] !== extra[key]);
      if (changed) throw IN_USE(label);
    }
    Object.assign(row, values, parents, extra);
    return row;
  };

  /** Capacity and seats for a level; a level with seat numbers is sized by its seat list. */
  const extraFields = (incoming: any): Record<string, any> => {
    if (!('seatingCapacity' in incoming)) return {};
    const seats = toBool(incoming.hasSeats) ? seatsToString(incoming.seats) : '';
    return { hasSeats: seats.length > 0, seats: seats || null, seatingCapacity: seats ? seatsList(seats).length : toNum(incoming.seatingCapacity) };
  };

  for (const gallery of ctx.body?.venueGalleries ?? []) {
    const galleryRow = saveRow('galleries', galleries, gallery, { venueId, seatType: toStr(gallery.seatType), ticketColor: toStr(gallery.ticketColor) });
    if (!galleryRow) continue;
    kept.galleries.add(galleryRow.id);
    for (const block of gallery.galleryBlocks ?? []) {
      const blockRow = saveRow('blocks', blocks, block, { venueId, venueGalleryId: galleryRow.id });
      if (!blockRow) continue;
      kept.blocks.add(blockRow.id);
      for (const level of block.blockLevels ?? []) {
        const levelRow = saveRow('levels', levels, level, { venueId, venueGalleryId: galleryRow.id, galleryBlockId: blockRow.id });
        if (levelRow) kept.levels.add(levelRow.id);
      }
    }
  }

  for (const [table, keep] of [[galleries, kept.galleries], [blocks, kept.blocks], [levels, kept.levels]] as const) {
    for (const row of table.where(r => r.venueId === venueId && !keep.has(r.id))) {
      T('entryGates').removeWhere(g => g.blockLevelId === row.id);
      T('miniGates').removeWhere(g => g.blockLevelId === row.id);
      table.remove(row.id);
    }
  }

  venue.totalCapacity = rollUpCapacity(levelsOf(venueId));
  venue.updatedAt = new Date().toISOString();
  markProgramVenuesUnsynced(venue.id);
  logActivity({ serviceName: 'Venues', entityName: 'VenueLayout', action: 'Venue layout saved', entityId: venueId, details: venue.name, by: ctx.account?.name });
  return { ...venueView(venue), venueGalleries: galleryTree(venue.id) };
}

/** Gate dialog "Confirm Update": create the new gate, update the rest, return the level's gates. */
function saveGates(table: 'entryGates' | 'miniGates', ctx: Ctx, label: 'Entry' | 'Mini'): Row[] {
  const gates = Array.isArray(ctx.body) ? ctx.body : [];
  const blockLevelId = toNum(gates[0]?.blockLevelId);
  const level = T('blockLevels').get(blockLevelId);
  if (!level) throw notFound('Level');
  const rows = T(table);
  for (const gate of gates) {
    const name = toStr(gate.name);
    const row = toNum(gate.id) > 0 ? rows.get(gate.id) : undefined;
    if (row) Object.assign(row, { name, isActive: !!gate.isActive });
    else if (name) {
      rows.insert({
        venueId: level.venueId,
        venueGalleryId: level.venueGalleryId,
        galleryBlockId: level.galleryBlockId,
        blockLevelId,
        name,
        isActive: !!gate.isActive,
      });
    }
  }
  logActivity({ serviceName: 'Venues', entityName: `${label}Gate`, action: `${label} gates updated`, entityId: blockLevelId, details: `${level.name || level.svgKey}`.trim(), by: ctx.account?.name });
  return gatesFor(table, blockLevelId);
}

export function registerVenueRoutes(): void {
  const roles = ROLES.ADMIN_EVENT;
  route('admin', 'GET', '/venues', roles, listVenues);
  route('admin', 'GET', '/venues/venue', roles, getVenue);
  route('admin', 'GET', '/venues/gallery', roles, getGalleries);
  route('admin', 'GET', '/venues/galleryBlocks', roles, getBlocks);
  route('admin', 'GET', '/venues/blockLevel', roles, getLevels);
  route('admin', 'GET', '/venues/has-running-events/#venueId', roles, hasRunningEventsAt);
  route('admin', 'GET', '/venues/entry-gate', roles, ctx => gatesFor('entryGates', ctx.n('blockLevelId')));
  route('admin', 'GET', '/venues/mini-gate', roles, ctx => gatesFor('miniGates', ctx.n('blockLevelId')));
  route('admin', 'GET', '/venues/#programId', roles, venuesByProgram);
  route('admin', 'POST', '/venues', roles, createVenue);
  route('admin', 'PUT', '/venues/venue/#venueId', roles, updateVenue);
  route('admin', 'POST', '/venues/venueLayout', roles, saveLayout);
  route('admin', 'PUT', '/venues/venueLayout/#venueId', roles, saveLayout);
  route('admin', 'POST', '/venues/entry-gate', roles, ctx => saveGates('entryGates', ctx, 'Entry'));
  route('admin', 'POST', '/venues/mini-gate', roles, ctx => saveGates('miniGates', ctx, 'Mini'));
}
