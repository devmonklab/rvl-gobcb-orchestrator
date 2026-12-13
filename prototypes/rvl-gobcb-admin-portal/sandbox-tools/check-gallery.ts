// GOBCB sandbox — self-check for Event Details → Gallery Update. SANDBOX-ONLY tool.
// Run with: node sandbox-tools/selfcheck.mjs gallery

import { db } from '../src/app/sandbox/db';
import { api, boot, ok, reset } from './harness';

type Row = any;

const ADJUST = '/booking/api/v1/event-capacity-adjustment';
const RESERVE = '/booking/api/v1/seat-reservation';

export default async function (): Promise<void> {
  boot();
  reset();

  const draft = (await api('POST', '/admin/api/v1/events/duplicate/1')).data;
  const tree = async (): Promise<Row[]> => (await api('GET', `/admin/api/v1/eventsVenueDetails/${draft.id}`)).data;
  const leaves = (nodes: Row[]): Row[] => nodes.flatMap(g => g.children.flatMap((b: Row) => b.children));
  const level = async (gallery: string, name: string): Promise<Row> => leaves(await tree()).find(l => l.data.galleryName === gallery && l.data.levelName === name).data;

  ok('level nodes have no children property (seeded and draft events)',
    [...leaves(await tree()), ...leaves((await api('GET', '/admin/api/v1/eventsVenueDetails/1')).data)].every(l => !('children' in l)));

  const seated = await level('Grand Stand', 'Lower');
  const ids = { eventId: draft.id, galleryId: seated.galleryId, blockId: seated.blockId, levelId: seated.levelId, hasSeats: true, programId: 1 };

  await api('PUT', `/admin/api/v1/eventsVenueDetails/${draft.id}/${seated.levelId}/1750`);
  ok('level price persists', Number((await level('Grand Stand', 'Lower')).unitPrice) === 1750);

  const existing = await api('POST', ADJUST, { ...ids, ticketingCapacity: 1, seats: 'A1', action: 'Allocate' });
  ok('allocating a seat the level already has is rejected', existing.status === 400, existing.data);
  const allocate = await api('POST', ADJUST, { ...ids, ticketingCapacity: 2, seats: 'Z1,Z2', action: 'Allocate' });
  ok('allocating new seats raises the level capacity', allocate.status === 200 && (await level('Grand Stand', 'Lower')).totalCapacity === seated.totalCapacity + 2, allocate.data);

  const reserve = await api('POST', RESERVE, { ...ids, numberOfSeats: 3, seats: 'Z1,A1,A2', reservationCategory: 'ReservedOnly', action: 'Reserved' });
  const held = await api('POST', ADJUST, { ...ids, ticketingCapacity: 1, seats: 'Z1', action: 'Deallocate', caId: allocate.data.id });
  ok('deallocating a reserved seat is rejected', held.status === 400, held.data);
  const free = await api('POST', ADJUST, { ...ids, ticketingCapacity: 1, seats: 'Z2', action: 'Deallocate', caId: allocate.data.id });
  ok('deallocating a free allocated seat works', free.status === 200 && (await level('Grand Stand', 'Lower')).totalCapacity === seated.totalCapacity + 1, free.data);

  // The Release dialog sends action "Reserved" + reservationId when the target is another category.
  const before = await level('Grand Stand', 'Lower');
  const move = await api('POST', RESERVE, { ...ids, reservationId: reserve.data.id, numberOfSeats: 1, seats: 'A2', type: 'Partner', reservationCategory: 'Printing', action: 'Reserved' });
  const after = await level('Grand Stand', 'Lower');
  ok('release to another reservation type moves seats without double counting',
    move.status === 200 && after.reserved === before.reserved && after.remainingReservedSeat === before.remainingReservedSeat && db.table('seatReservations').get(reserve.data.id).remainingReservedSeat === 2, [move.data, before, after]);

  const foreign = await api('POST', RESERVE, { ...ids, reservationId: reserve.data.id, numberOfSeats: 1, seats: 'A2', action: 'Released', ReleaseCategory: 'ToOnline' });
  ok('releasing a seat the reservation no longer holds is rejected', foreign.status === 400, foreign.data);
  await api('POST', RESERVE, { ...ids, reservationId: reserve.data.id, numberOfSeats: 1, seats: 'A1', action: 'Released', ReleaseCategory: 'ToOnline' });
  const released = await level('Grand Stand', 'Lower');
  ok('release to online counts and frees the seat', released.released === 1 && released.availableForReserveSeats.split(',').includes('A1'), released);

  const plain = await level('Northern Gallery', 'Default');
  const sold = (await api('GET', '/admin/api/v1/eventsVenueDetails/1')).data;
  const grand = sold.find((g: Row) => g.data.galleryName === 'Northern Gallery');
  const eventOne = db.table('events').get(1);
  const own = db.table('tickets').where(t => t.eventId === eventOne.eventId && t.levelId === grand.children[0].children[0].data.levelId && !t.reservationId && t.status === 'Generated').length;
  ok('sold tickets are counted per level, not per event', leaves([grand])[0].data.totalPurchased === own && plain.totalPurchased === 0, [own, leaves([grand])[0].data.totalPurchased]);
  ok('parents sum their levels', (await tree()).every(g => ['totalCapacity', 'availableCapacity', 'totalPurchased'].every(f => g.data[f] === leaves([g]).reduce((t, l) => t + l.data[f], 0))));

  reset();
}
