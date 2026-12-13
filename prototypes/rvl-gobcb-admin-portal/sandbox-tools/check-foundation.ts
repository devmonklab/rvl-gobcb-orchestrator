// GOBCB sandbox — self-check for the foundation: venues, venue layout and programs.
// SANDBOX-ONLY tool. Run with: node sandbox-tools/selfcheck.mjs foundation

import { assignProgram, findAccount } from '../src/app/sandbox/auth';
import { api, boot, counts, ok, reset, routes, summary } from './harness';

export default async function (): Promise<void> {
  boot();

  const list = await api('GET', '/admin/api/v1/venues?pageOffset=0&pageSize=10');
  ok('venue list is paged', list.status === 200 && list.data.totalCount === 3 && list.data.items.length === 3, list);
  ok('venue rows carry type, capacity and lock state', list.data.items.every((v: any) => v.type === 'Stadium' && v.totalCapacity > 0 && typeof v.isAssigned === 'boolean'), list.data.items);

  const mirpur = await api('GET', '/admin/api/v1/venues/venue?venueId=1');
  const galleries: any[] = mirpur.data.venueGalleries ?? [];
  const levels = galleries.flatMap(g => g.galleryBlocks.flatMap((b: any) => b.blockLevels));
  ok('Mirpur detail returns the gallery tree', mirpur.status === 200 && galleries.length === 11, galleries.map(g => g.name));
  ok('Mirpur total capacity is the sum of its levels (17,000)', mirpur.data.totalCapacity === 17000, { total: mirpur.data.totalCapacity, perGallery: galleries.map(g => [g.name, g.galleryBlocks.flatMap((b: any) => b.blockLevels).reduce((t: number, l: any) => t + l.seatingCapacity, 0)]) });
  ok('every level has a name, svg key and entry gates', levels.every(l => l.name && l.svgKey && l.blockLevelEntrieGates.length === 2 && l.blockLevelEntrieGates.filter((g: any) => g.isActive).length === 1), levels);
  const southern = galleries.find(g => g.name === 'Southern Gallery');
  ok('Southern Gallery → JKL → Default (the manual\'s example)', southern?.galleryBlocks[0]?.name === 'JKL' && southern?.galleryBlocks[0]?.blockLevels[0]?.name === 'Default', southern?.galleryBlocks);
  ok('seat-mapped level is sized by its seat list', levels.filter(l => l.hasSeats).every(l => l.seats.split(',').length === l.seatingCapacity), levels.filter(l => l.hasSeats).map(l => [l.name, l.seatingCapacity]));

  for (const [id, name] of [[2, 'Zahur Ahmed Chowdhury Stadium'], [3, 'Sylhet International Cricket Stadium']] as const) {
    const venue = await api('GET', `/admin/api/v1/venues/venue?venueId=${id}`);
    const tree: any[] = venue.data.venueGalleries ?? [];
    ok(`${name} tree built`, venue.status === 200 && venue.data.name === name && tree.length >= 6, tree.map(g => g.name));
    console.log(`       ${name}: ${tree.length} galleries, ${tree.reduce((t, g) => t + g.galleryBlocks.length, 0)} blocks, ${tree.reduce((t, g) => t + g.galleryBlocks.reduce((b: number, x: any) => b + x.blockLevels.length, 0), 0)} levels, capacity ${venue.data.totalCapacity}`);
  }

  const locked = await api('GET', '/admin/api/v1/venues/has-running-events/1');
  ok('has-running-events answers a boolean', locked.status === 200 && typeof locked.data === 'boolean', locked);

  // Save Layout on the unlocked venue 2: rename a gallery, add a block + level, then remove it.
  const zacs = (await api('GET', '/admin/api/v1/venues/venue?venueId=2')).data;
  zacs.venueGalleries[0].name = 'Eastern Gallery (Renamed)';
  const addBlock = { id: 0, name: 'New Block', svgKey: '', isActive: true, isSeatMapped: true, isSellable: true, galleryBlockEntryGates: [], blockLevels: [{ id: 0, name: 'Default', svgKey: '', seatingCapacity: 500, hasSeats: false, seats: null, isActive: true, isSeatMapped: true, isSellable: true }] };
  zacs.venueGalleries[0].galleryBlocks.push(addBlock);
  const saved = await api('POST', '/admin/api/v1/venues/venueLayout', { venueId: 2, venueGalleries: zacs.venueGalleries });
  const renamed = saved.data.venueGalleries?.[0];
  ok('Save Layout renames a gallery and creates a block with a level', saved.status === 200 && renamed?.name === 'Eastern Gallery (Renamed)' && renamed.galleryBlocks.at(-1).name === 'New Block' && renamed.galleryBlocks.at(-1).blockLevels[0].seatingCapacity === 500, renamed?.galleryBlocks);
  const newBlockId = renamed.galleryBlocks.at(-1).id;
  ok('total capacity grows by the new level', saved.data.totalCapacity === 21100 + 500, saved.data.totalCapacity);
  zacs.venueGalleries[0].galleryBlocks = zacs.venueGalleries[0].galleryBlocks.filter((b: any) => b.name !== 'New Block');
  const removed = await api('POST', '/admin/api/v1/venues/venueLayout', { venueId: 2, venueGalleries: zacs.venueGalleries });
  ok('a removed block is deleted with its level', removed.status === 200 && !removed.data.venueGalleries[0].galleryBlocks.some((b: any) => b.id === newBlockId) && removed.data.totalCapacity === 21100, removed.data.totalCount);

  const gates = await api('POST', '/admin/api/v1/venues/entry-gate', [{ id: 0, venueId: 2, venueGalleryId: 1, galleryBlockId: 1, blockLevelId: 20, name: 'Gate Test', isActive: true }, { id: 0, venueId: 2, venueGalleryId: 1, galleryBlockId: 1, blockLevelId: 20, name: '', isActive: false }]);
  ok('entry-gate save returns the level\'s gates', gates.status === 200 && Array.isArray(gates.data) && gates.data.some((g: any) => g.name === 'Gate Test'), gates);
  ok('entry gates are forbidden for the ticket manager role', (await api('GET', '/admin/api/v1/venues/entry-gate?blockLevelId=20', undefined, ['ticket_manager'])).status === 403);
  ok('event manager may list venues', (await api('GET', '/admin/api/v1/venues', undefined, ['event_manager'])).status === 200);

  const programs = await api('GET', '/admin/api/v1/program');
  ok('program list has venues and settings attached', programs.status === 200 && programs.data.length === 3 && programs.data.every((p: any) => p.programVenues.length >= 2 && p.programSettings.length === 1), programs.data.map((p: any) => p.name));
  ok('venues of a program are plain venue rows', (await api('GET', '/admin/api/v1/venues/1')).data.every((v: any) => typeof v.name === 'string' && Array.isArray(v.venueGalleries)));
  ok('unknown endpoint fails closed with 501', (await api('GET', '/admin/api/v1/nothing/here')).status === 501);

  const manager = findAccount('+8801700000002')!;
  assignProgram(manager.phone, 99);
  ok('a new program is assigned to its scoped creator', manager.programIds.includes(99), manager.programIds);
  assignProgram('+8801700000001', 99);
  ok('super admin stays unscoped', findAccount('+8801700000001')!.programIds.length === 0);
  reset();
  ok('reset restores program assignments', manager.programIds.join() === '1,2,3', manager.programIds);

  console.log('\n  tables:', JSON.stringify(counts()));
  console.log('  routes:', routes().length);
  summary();
}
