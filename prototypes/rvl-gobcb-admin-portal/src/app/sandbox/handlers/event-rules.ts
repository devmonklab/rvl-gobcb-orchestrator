// GOBCB sandbox — pure business rules for the program/event endpoints, lifted from the
// backend managers (EventManager, EventVenueDetailsManager, the Booking service
// managers). SANDBOX-ONLY file: none of this exists in the real portal.

import { db, Row } from '../db';
import { seatCount } from '../rules/capacity';
import { paginate, searchRows, sortBy } from '../rules/query';
import { round2 } from '../rules/pricing';

const T = (name: string) => db.table(name);

export const isGuid = (value: unknown): boolean => /^[0-9a-f]{8}-[0-9a-f]{4}/i.test(String(value ?? ''));

/** Events are addressed by numeric id and by GUID `eventId` depending on the endpoint. */
export const findEvent = (idOrGuid: number | string): Row | undefined =>
  T('events').rows.find(e => String(e.id) === String(idOrGuid) || String(e.eventId) === String(idOrGuid));

/** Event settings are keyed by the GUID but the settings tab passes the numeric id. */
export const settingsFor = (event: Row): Row | undefined =>
  T('eventSettings').first(s => s.eventId === event.eventId || s.eventId === event.id);

/** Rows of a table tied to an event, matching either id form. */
export const rowsForEvent = (table: string, event: Row): Row[] =>
  T(table).rows.filter(r => String(r.eventId) === String(event.eventId) || r.eventNumericId === event.id);

/** As GetByPublicIdAsync: the event plus the ticket-selling window from its settings. */
export function eventView(event: Row): Row {
  const venue = T('venues').get(event.venueId);
  const settings = settingsFor(event);
  const sellingHours = Number(settings?.ticketSellingStartFromHour ?? 0);
  const stopHours = Number(settings?.ticketSellingStopFromHour ?? 0);
  const availableHours = Number(settings?.ticketAvailableFromHour ?? 0);
  const minus = (iso: string, hours: number): string => new Date(new Date(iso).getTime() - hours * 3600_000).toISOString().replace(/\.\d{3}Z$/, '');
  return {
    ...event,
    venue: venue ? { ...venue, svgText: undefined } : undefined,
    eventSettings: settings ?? null,
    ticketSellingStartDateTime: minus(event.startDateTime, sellingHours),
    ticketSellingStopDateTime: minus(event.endDateTime, stopHours),
    ticketAvailabilityStartDateTime: minus(event.startDateTime, availableHours),
    isVatPercentage: settings?.isVatPercentage ?? false,
    vat: Number(settings?.vat ?? 0),
  };
}

/** Paged event list with the QueryModel options the grid sends. */
export function eventList(query: { pageOffset: number; pageSize: number; search?: string; sortBy?: string; sortOrder?: string; programId?: number }): { items: Row[]; totalCount: number } {
  let rows = T('events').rows.filter(e => !query.programId || Number(e.programId) === Number(query.programId));
  rows = searchRows(rows, query.search ?? '', ['name']);
  const field = query.sortBy === 'name' ? (e: Row) => e.name : (e: Row) => Number(e.id);
  rows = sortBy(rows, field, query.sortOrder !== 'asc');
  return paginate(rows, query.pageOffset, query.pageSize);
}

/**
 * GenerateEventVenueDetails: copy each active, sellable level of the program's venue
 * copy into eventVenueDetails (price starts at 0; the Gallery Pricing page sets it).
 */
export function generateEventVenueDetails(programId: number, venueId: number, event: Row): Row[] {
  T('eventVenueDetails').removeWhere(r => String(r.eventId) === String(event.eventId));
  const copies: Row[] = [];
  for (const detail of T('programVenueDetails').where(
    d => Number(d.programId) === Number(programId) && Number(d.venueId) === Number(venueId) && d.isGalleryActive && d.isBlockActive && d.isLevelActive && d.isLevelSellable,
  )) {
    const gallery = T('venueGalleries').get(detail.venueGallaryId);
    const block = T('galleryBlocks').get(detail.galleryBlockId);
    const level = T('blockLevels').get(detail.blockLevelId);
    copies.push(T('eventVenueDetails').insert({
      eventId: event.eventId,
      eventNumericId: event.id,
      venueId,
      venueGalleryId: detail.venueGallaryId,
      galleryBlockId: detail.galleryBlockId,
      blockLevelId: detail.blockLevelId,
      pricePerSeat: 0,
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
    }));
  }
  return copies;
}

const seatsOf = (value: unknown): string[] =>
  String(value ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

const subtract = (list: string[], remove: string[]): string[] => {
  const result = [...list];
  for (const seat of remove) {
    const index = result.indexOf(seat);
    if (index >= 0) result.splice(index, 1);
  }
  return result;
};

const union = (list: string[]): string[] => [...new Set(list)];

/**
 * The Gallery Pricing & Capacity tree (GetDetailsTreeByEventId): Gallery → Block → Level
 * nodes with the allocation/reservation roll-ups and the seat pools the dialogs read.
 */
export function buildEventTree(event: Row, isForTicket = false): Row[] {
  const details = T('eventVenueDetails').where(d => String(d.eventId) === String(event.eventId) || d.eventNumericId === event.id);
  const adjustments = rowsForEvent('eventCapacityAdjustments', event);
  const reservations = rowsForEvent('seatReservations', event).map(r => ({ ...r, availableSeats: reservationAvailableSeats(r) }));
  const tickets = T('tickets').where(t => String(t.eventId) === String(event.eventId));
  const reservedSeats = union(reservations.filter(r => r.action === 'Reserved').flatMap(r => seatsOf(r.seats)));
  const releasedToOnline = union(reservations.filter(r => r.action === 'Released' && r.releaseCategory === 'ToOnline').flatMap(r => seatsOf(r.seats)));
  const pendingSeats = union(tickets.filter(t => t.status === 'Requested').map(t => t.seatNo));
  const purchasedSeats = union(tickets.filter(t => t.status === 'Generated').map(t => t.seatNo));

  const levelData = (detail: Row): Row => {
    const allocatedRows = adjustments.filter(a => a.action === 'Allocate' && a.levelId === detail.blockLevelId);
    const deallocatedRows = adjustments.filter(a => a.action === 'Deallocate' && a.levelId === detail.blockLevelId);
    const allocated = allocatedRows.reduce((sum, a) => sum + Number(a.ticketingCapacity ?? 0), 0);
    const deallocated = deallocatedRows.reduce((sum, a) => sum + Number(a.ticketingCapacity ?? 0), 0);
    const reservedRows = reservations.filter(r => r.action === 'Reserved' && r.blockLevelId === detail.blockLevelId);
    const reservedOnly = reservedRows.filter(r => r.reservationCategory === 'ReservedOnly').reduce((sum, r) => sum + Number(r.numberOfSeats ?? 0), 0);
    const reserved = reservedRows.reduce((sum, r) => sum + Number(r.numberOfSeats ?? 0), 0);
    const released = reservations.filter(r => r.action === 'Released' && r.blockLevelId === detail.blockLevelId).reduce((sum, r) => sum + Number(r.numberOfSeats ?? 0), 0);
    const allocatedSeats = union(allocatedRows.flatMap(a => subtract(seatsOf(a.seats), deallocatedRows.filter(d => d.caId === a.id).flatMap(d => seatsOf(d.seats)))));
    const totalCapacity = seatCount(detail) + allocated - deallocated;
    const totalReserved = reserved - reservedOnly - released;
    const ownReserved = union(reservedRows.flatMap(r => r.availableSeats));
    const availableForReserve = union(subtract(union(seatsOf(detail.seats).concat(allocatedSeats)), [...reservedSeats, ...pendingSeats, ...purchasedSeats]));
    return {
      galleryId: detail.venueGalleryId,
      blockId: detail.galleryBlockId,
      levelId: detail.blockLevelId,
      galleryName: detail.galleryName,
      blockName: detail.blockName,
      levelName: detail.levelName,
      name: detail.levelName,
      defaultSeats: seatCount(detail),
      unitPrice: detail.pricePerSeat,
      hasSeats: !!detail.hasSeats,
      seats: seatsOf(detail.seats).join(','),
      allocatedSeats: allocatedSeats.join(','),
      reservedSeats: ownReserved.join(','),
      allocated,
      deAllocated: deallocated,
      reserved,
      reservedOnly,
      released,
      totalCapacity,
      totalAllocated: allocated - deallocated,
      totalReserved,
      totalPending: pendingSeats.length,
      totalPurchased: purchasedSeats.length,
      pendingSeats: pendingSeats.join(','),
      purchasedSeats: purchasedSeats.join(','),
      availableOnlineCapacity: totalCapacity - totalReserved,
      availableCapacity: totalCapacity - totalReserved - pendingSeats.length - purchasedSeats.length,
      availableForReserveSeats: availableForReserve.join(','),
      remainingReservedSeat: reservedRows.reduce((sum, r) => sum + Number(r.remainingReservedSeat ?? 0), 0),
      releasedSeats: releasedToOnline.join(','),
    };
  };

  const galleryNodes = new Map<number, Row>();
  const blockNodes = new Map<string, Row>();
  for (const detail of details) {
    let gallery = galleryNodes.get(detail.venueGalleryId);
    if (!gallery) {
      gallery = {
        data: {
          galleryId: detail.venueGalleryId, blockId: 0, levelId: 0,
          name: detail.galleryName, galleryName: detail.galleryName, blockName: '', levelName: '',
          defaultSeats: 0, unitPrice: detail.pricePerSeat, hasSeats: false, seats: '', allocatedSeats: '',
        },
        children: [],
      };
      galleryNodes.set(detail.venueGalleryId, gallery);
    }
    const blockKey = `${detail.venueGalleryId}-${detail.galleryBlockId}`;
    let block = blockNodes.get(blockKey);
    if (!block) {
      block = {
        data: {
          galleryId: detail.venueGalleryId, blockId: detail.galleryBlockId, levelId: 0,
          name: detail.blockName, galleryName: detail.galleryName, blockName: detail.blockName, levelName: '',
          defaultSeats: 0, unitPrice: detail.pricePerSeat, hasSeats: false, seats: '', allocatedSeats: '',
        },
        children: [],
      };
      blockNodes.set(blockKey, block);
      gallery.children.push(block);
    }
    block.children.push({ data: levelData(detail), children: [] });
    block.data.defaultSeats += seatCount(detail);
    gallery.data.defaultSeats += seatCount(detail);
  }

  /** Roll the level figures up to their block and gallery rows (leaves already carry them). */
  const rollUp = (node: Row): void => {
    if (!node.children.length) return;
    for (const child of node.children) rollUp(child);
    const levels: Row[] = node.children.map((c: Row) => c.data);
    const sum = (field: string): number => levels.reduce((total: number, level: Row) => total + Number(level[field] ?? 0), 0);
    const totalAllocated = sum('allocated') - sum('deAllocated');
    const totalReserved = sum('reserved') - sum('reservedOnly') - sum('released');
    const pendingSeats = union(levels.flatMap((level: Row) => seatsOf(level.pendingSeats)));
    const purchasedSeats = union(levels.flatMap((level: Row) => seatsOf(level.purchasedSeats)));
    const totalCapacity = Number(node.data.defaultSeats) + totalAllocated;
    Object.assign(node.data, {
      allocated: sum('allocated'),
      deAllocated: sum('deAllocated'),
      reserved: sum('reserved'),
      reservedOnly: sum('reservedOnly'),
      released: sum('released'),
      remainingReservedSeat: sum('remainingReservedSeat'),
      totalAllocated,
      totalReserved,
      totalCapacity,
      totalPending: pendingSeats.length,
      totalPurchased: purchasedSeats.length,
      pendingSeats: pendingSeats.join(','),
      purchasedSeats: purchasedSeats.join(','),
      availableOnlineCapacity: totalCapacity - totalReserved,
      availableCapacity: totalCapacity - totalReserved - pendingSeats.length - purchasedSeats.length,
    });
  };

  const tree = [...galleryNodes.values()];
  tree.forEach(rollUp);
  if (isForTicket) removeNodesWithZeroValue(tree);
  return tree;
}

/** isForTicket=true keeps only levels with reserved seats (RemoveNodesWithZeroValue). */
function removeNodesWithZeroValue(nodes: Row[]): void {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (node.children?.length) {
      removeNodesWithZeroValue(node.children);
      if (!node.children.length && !node.data.levelId) nodes.splice(i, 1);
    } else if (Number(node.data.totalReserved ?? 0) === 0) {
      nodes.splice(i, 1);
    }
  }
}

/** Reserved seats still held, i.e. the reservation's seats minus what was released from it. */
export function reservationAvailableSeats(reservation: Row): string[] {
  if (reservation.action !== 'Reserved') return seatsOf(reservation.seats);
  const released = T('seatReservations')
    .where(r => r.action === 'Released' && Number(r.reservationId) === Number(reservation.id))
    .flatMap(r => seatsOf(r.seats));
  return subtract(seatsOf(reservation.seats), released);
}

/** Flat eventVenueDetails rows, as GetDetailsByEventId returns them. */
export function eventVenueDetailRows(event: Row): Row[] {
  return T('eventVenueDetails')
    .where(d => String(d.eventId) === String(event.eventId) || d.eventNumericId === event.id)
    .map(d => ({ ...d }));
}

/** The lowest level price, kept on the event as minimumPrice. */
export function refreshMinimumPrice(event: Row): void {
  const prices = eventVenueDetailRows(event).map(d => Number(d.pricePerSeat) || 0).filter(p => p > 0);
  event.minimumPrice = prices.length ? round2(Math.min(...prices)) : 0;
}

/** Sequential document numbers: RES-000001 for reservations, CA-2026-00001 for allocations. */
export function nextNumber(table: string, prefix: string): string {
  const count = T(table).rows.length + 1;
  return `${prefix}-${String(count).padStart(6, '0')}`;
}

const guid = (): string =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const random = (Math.random() * 16) | 0;
    // eslint-disable-next-line no-bitwise
    const value = ch === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });

export const newGuid = guid;

/**
 * Activity log rows as the two log pages read them: JSON old/new values for the change
 * description, an entity context for the "related to" column and a timestamp.
 */
export function activityLogView(row: Row): Row {
  const parse = (value: unknown): string | null => {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'string' && (value.trim().startsWith('{') || value.trim().startsWith('['))) return value;
    return JSON.stringify({ Name: value });
  };
  const context = row.entityContext
    ? String(row.entityContext)
    : JSON.stringify(row.programId ? { ProgramId: row.programId } : { Entity: row.entityName });
  return {
    ...row,
    oldValues: parse(row.oldValues),
    newValues: parse(row.newValues) ?? JSON.stringify({ Details: row.details ?? row.action }),
    entityContext: context,
    timestamp: row.timestamp ?? row.createdAt,
    userId: row.userId ?? row.userName,
  };
}
