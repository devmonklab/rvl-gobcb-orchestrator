// GOBCB sandbox — self-check for the program/event group: program venue mapping, events,
// gallery pricing/capacity, allocate/reserve, checker gates, raffle draw, activity log,
// ticket attributes/layouts. SANDBOX-ONLY tool. Run with: node sandbox-tools/selfcheck.mjs events

import { db } from '../src/app/sandbox/db';
import { invoke } from '../src/app/sandbox/router';
import { api, boot, counts, ok, reset, routes, summary } from './harness';

type Row = any;

const PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==';

const call = async (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: unknown, roles?: string[]): Promise<{ status: number; data: any }> => {
  try {
    return { status: 200, data: await invoke(method, url, { body, roles }) };
  } catch (error) {
    return { status: (error as any).status ?? 500, data: { status: (error as any).status, message: (error as Error).message, ...(error as any).extra } };
  }
};

const msg = (data: any): string => String(data?.message ?? data?.title ?? '');

const eventRow = (id: number): Row => db.table('events').get(id);
const levelIdOf = (eventId: string, galleryName: string, levelName = 'Default'): number | undefined =>
  db.table('eventVenueDetails').first(d => d.eventId === eventId && d.galleryName === galleryName && (levelName === 'Default' || d.levelName === levelName))?.blockLevelId;

export default async function (): Promise<void> {
  boot();
  console.log('  routes:', routes('admin').length, 'admin +', routes('booking').length, 'booking');

  // ---- program list for every role (the top-bar dropdown) ----------------------
  for (const role of ['admin', 'event_manager', 'ticket_manager', 'ticket_operator', 'customer_support']) {
    const programs = await api('GET', '/admin/api/v1/program', undefined, [role]);
    ok(`program list allowed for ${role}`, programs.status === 200 && programs.data.length === 3, programs.status);
  }

  // ---- event list + detail -----------------------------------------------------
  const list = await api('GET', '/admin/api/v1/events?pageOffset=0&pageSize=10&programId=1');
  ok('event list is paged per program', list.status === 200 && list.data.totalCount === 2 && list.data.items.length === 2, list.data);
  const odi1 = list.data.items.find((e: Row) => e.id === 1);
  ok('event rows carry the fields the grid reads', odi1 && odi1.eventId && odi1.name && typeof odi1.isPublished === 'boolean' && typeof odi1.isActive === 'boolean' && !!odi1.eventCoverImage, odi1);
  const searched = await api('GET', '/admin/api/v1/events?pageOffset=0&pageSize=10&programId=1&search=2nd');
  ok('event list search filters by name', searched.data.totalCount === 1 && searched.data.items[0].id === 2, searched.data);

  const detail = await api('GET', '/admin/api/v1/events/1');
  ok('event detail matches IEventDetails', detail.status === 200
    && typeof detail.data.eventId === 'string' && detail.data.eventId.length > 20
    && detail.data.venue?.name === 'Mirpur Cricket Stadium'
    && detail.data.minimumPrice === 300
    && detail.data.isPublished === true
    && typeof detail.data.isVatInclusive === 'boolean', detail.data.venue);
  const segment = detail.data.segments?.[0];
  ok('event segment carries teams and banner', segment
    && segment.segmentId && segment.segmentType === 'Sport'
    && segment.team1?.name === 'Bangladesh' && segment.team1?.logo
    && segment.team2?.shortName === 'SL' && !!segment.bannerImage, segment);
  ok('event carries the ticket-selling window from its settings', typeof detail.data.ticketSellingStartDateTime === 'string' && detail.data.ticketSellingStartDateTime < detail.data.startDateTime, [detail.data.startDateTime, detail.data.ticketSellingStartDateTime]);

  const noEndDate = await api('GET', '/admin/api/v1/events/programs/1/events/no-end-date-check');
  ok('no-end-date-check lists the whole program (draft 2nd ODI included)', noEndDate.status === 200 && noEndDate.data.length === 2, noEndDate.data.length);
  const byGuid = await api('GET', `/admin/api/v1/events/by-public-id/${eventRow(1).eventId}`);
  ok('events resolve by GUID public id', byGuid.status === 200 && byGuid.data.id === 1, byGuid.status);
  const settingsTab = await api('GET', '/admin/api/v1/event-settings/1');
  ok('event settings resolve by numeric id and carry prefix/VAT', settingsTab.status === 200
    && settingsTab.data.ticketNumberPrefix === 'BDSL' && settingsTab.data.vat === 15 && settingsTab.data.isVatPercentage === true
    && settingsTab.data.allowableMaximumOrderPerUser === 4 && settingsTab.data.paymentGateway === 2, settingsTab.data);

  // ---- program venue mapping ---------------------------------------------------
  const programVenues = await api('GET', '/admin/api/v1/programVenue/1');
  ok('programVenue lists mapped venues with sync state', programVenues.status === 200 && programVenues.data.length === 2
    && programVenues.data.every((v: Row) => v.name && typeof v.isSynced === 'boolean' && v.venue, programVenues.data.length), programVenues.data);
  const mapping = await api('POST', '/admin/api/v1/programVenue', { programId: 1, venueId: 3 });
  ok('programVenue POST maps a venue (unsynced copy)', mapping.status === 200 && mapping.data.isSynced === false && mapping.data.programId === 1, mapping.data);
  const synced = await api('GET', '/admin/api/v1/programVenueDetails/sync-status/1/3');
  ok('sync-status says a fresh mapping NeedsSync', synced.data.NeedsSync === true, synced.data);
  const generated = await api('POST', '/admin/api/v1/programVenueDetails/1/3');
  ok('programVenueDetails POST syncs the copy', generated.status === 200, generated.status);
  const sylhetDetails = await api('GET', '/admin/api/v1/programVenueDetails/1/3');
  ok('synced copy has one row per level with gallery/block/level and gates', sylhetDetails.data.length === 9
    && sylhetDetails.data.every((d: Row) => d.venueGallery?.id && d.galleryBlock?.id && d.blockLevel?.id && Array.isArray(d.blockLevel.blockLevelEntrieGates) && d.currency?.code === 'BDT' && typeof d.pricePerSeat === 'number'), sylhetDetails.data.length);
  const syncedNow = await api('GET', '/admin/api/v1/programVenueDetails/sync-status/1/3');
  ok('sync-status flips to synced', syncedNow.data.NeedsSync === false, syncedNow.data);

  const levelRow = sylhetDetails.data[0];
  const priceUpdate = await api('PUT', `/admin/api/v1/programVenueDetails/update/${levelRow.id}`, { id: levelRow.id, isLevelActive: levelRow.isLevelActive, isSeatMappedInLevel: levelRow.isSeatMappedInLevel, isLevelSellable: levelRow.isLevelSellable, seatingCapacity: levelRow.seatingCapacity, pricePerSeat: 1234 });
  ok('programVenueDetails PUT updates the level price', priceUpdate.status === 200 && priceUpdate.data.pricePerSeat === 1234, priceUpdate.data);
  const galleryToggle = await api('PUT', `/admin/api/v1/programVenueDetails/update/${levelRow.id}`, { id: levelRow.id, isGalleryActive: false });
  ok('gallery flag cascades to every level of the gallery', galleryToggle.status === 200
    && db.table('programVenueDetails').where(d => d.programId === 1 && d.venueId === 3 && d.venueGallaryId === galleryToggle.data.venueGallaryId).every(d => d.isGalleryActive === false), galleryToggle.data.venueGallaryId);
  await api('POST', '/admin/api/v1/programVenueDetails/1/3');
  ok('re-sync restores the master flags', db.table('programVenueDetails').where(d => d.programId === 1 && d.venueId === 3 && d.venueGallaryId === galleryToggle.data.venueGallaryId).every(d => d.isGalleryActive === true));

  // A venue layout edit unsyncs the program copies (markProgramVenuesUnsynced).
  const zacs = (await api('GET', '/admin/api/v1/venues/venue?venueId=2')).data;
  zacs.venueGalleries[0].name = 'Renamed For Sync Demo';
  await api('POST', '/admin/api/v1/venues/venueLayout', { venueId: 2, venueGalleries: zacs.venueGalleries });
  const needsSync = await api('GET', '/admin/api/v1/programVenueDetails/sync-status/1/2');
  ok('venue layout save marks program copies unsynced', needsSync.data.NeedsSync === true, needsSync.data);
  const before = db.table('programVenueDetails').where(d => d.programId === 1 && d.venueId === 2).length;
  await api('POST', '/admin/api/v1/programVenueDetails/1/2');
  const after = db.table('programVenueDetails').where(d => d.programId === 1 && d.venueId === 2).length;
  ok('sync refreshes the copy from the renamed venue', before > 0 && after === before && db.table('programVenueDetails').first(d => d.programId === 1 && d.venueId === 2 && d.isSynced === true) !== undefined, [before, after]);
  const venueDetailsOfProgram = await api('GET', '/admin/api/v1/programVenueDetails/venue-details/1');
  ok('venue-details/{programId} lists every mapped venue\'s rows', venueDetailsOfProgram.status === 200 && venueDetailsOfProgram.data.length >= 28, venueDetailsOfProgram.data.length);
  const galleries = await api('GET', '/admin/api/v1/programVenueDetails/venue-galleries/1/1');
  ok('venue-galleries lists the active galleries of the copy', galleries.status === 200 && galleries.data.length === 11 && galleries.data.every((g: Row) => g.name), galleries.data.length);

  // ---- program settings + teams --------------------------------------------------
  const programSettings = await api('GET', '/admin/api/v1/program-settings/1');
  ok('program settings read', programSettings.status === 200 && programSettings.data.ticketNumberPrefix === 'BDSL' && programSettings.data.vat === 15, programSettings.data);
  const settingsUpdate = await api('PUT', '/admin/api/v1/program-settings', { ...programSettings.data, limitedAvailabilityThreshold: 80 });
  ok('program settings update persists', settingsUpdate.status === 200 && db.table('programSettings').first(s => s.programId === 1)?.limitedAvailabilityThreshold === 80, settingsUpdate.status);
  ok('program settings are forbidden for the ticket manager', (await api('PUT', '/admin/api/v1/program-settings', settingsUpdate.data, ['ticket_manager'])).status === 403);

  const teams = await api('GET', '/admin/api/v1/teams/program/1');
  ok('teams of program 1 are Bangladesh and Sri Lanka', teams.status === 200 && teams.data.length === 2 && teams.data.every((t: Row) => t.name && t.shortName && t.logo), teams.data.map((t: Row) => t.name));
  const teamCreate = await call('POST', '/admin/api/v1/teams', { programId: 2, name: 'Sylhet Strikers II', shortName: 'SS2', isFlag: 'false', logo: 'data:image/svg+xml;utf8,badge' });
  ok('team create stores logo and program', teamCreate.status === 200 && teamCreate.data.programId === 2 && teamCreate.data.logo.startsWith('data:'), teamCreate.data);
  const duplicateTeam = await call('POST', '/admin/api/v1/teams', { programId: 2, name: 'sylhet strikers ii', shortName: 'ZZZ', logo: 'x' });
  ok('duplicate team name rejected', duplicateTeam.status === 400 && /unique/i.test(msg(duplicateTeam.data)), duplicateTeam.data);
  const teamUpdate = await call('PUT', `/admin/api/v1/teams/${teamCreate.data.id}`, { name: 'Sylhet Strikers II', shortName: 'SS2' });
  ok('team update blocked while program events are published or expired', teamUpdate.status === 400 && /published or expired/.test(msg(teamUpdate.data)), teamUpdate.data);
  const toggled = await api('PUT', `/admin/api/v1/teams/toggle-status/${teamCreate.data.id}`);
  ok('team toggle-status flips isActive', db.table('teams').get(teamCreate.data.id)?.isActive === false, toggled.data);

  // ---- event create (multipart fields) + publish rules ---------------------------
  const pastCreate = await call('POST', '/admin/api/v1/events', { programId: '1', venueId: '2', name: 'Too Late Event', startDateTime: '2020-01-01T06:00:00.000Z', endDateTime: '2020-01-02T06:00:00.000Z', eventCoverImageFile: PNG_DATA_URL });
  ok('event create rejects past start dates', pastCreate.status === 400 && /current date/.test(msg(pastCreate.data)), pastCreate.data);
  const noTeams = await call('POST', '/admin/api/v1/events', { programId: '1', venueId: '2', name: 'No Teams Event', startDateTime: '2027-02-01T06:00:00.000Z', endDateTime: '2027-02-02T06:00:00.000Z', eventCoverImageFile: PNG_DATA_URL, 'segments[0].name': 'Seg', 'segments[0].segmentType': 'Sport', 'segments[0].startDateTime': '2027-02-01T06:00:00.000Z', 'segments[0].endDateTime': '2027-02-02T06:00:00.000Z' });
  ok('sport segment without teams rejected', noTeams.status === 400 && /team 1 id/.test(msg(noTeams.data)), noTeams.data);

  const created = await call('POST', '/admin/api/v1/events', {
    programId: '1', venueId: '2', name: 'Bangladesh vs Sri Lanka · 3rd ODI',
    startDateTime: '2027-01-27T06:00:00.000Z', endDateTime: '2027-01-27T14:00:00.000Z',
    eventCoverImageFile: PNG_DATA_URL,
    'segments[0].name': 'Bangladesh vs Sri Lanka · 3rd ODI', 'segments[0].segmentType': 'Sport',
    'segments[0].startDateTime': '2027-01-27T06:00:00.000Z', 'segments[0].endDateTime': '2027-01-27T14:00:00.000Z',
    'segments[0].team1Id': '1', 'segments[0].team2Id': '2', 'segments[0].bannerImageFile': PNG_DATA_URL,
  });
  ok('multipart event create copies program settings into event settings', created.status === 200 && created.data.isPublished === false
    && db.table('eventSettings').first(s => s.eventId === created.data.eventId)?.ticketNumberPrefix === 'BDSL', created.data);
  const createdDetails = db.table('eventVenueDetails').where(d => d.eventId === created.data.eventId);
  ok('event create copies every sellable level with price 0', createdDetails.length === 10 && createdDetails.every(d => Number(d.pricePerSeat) === 0 && d.galleryName), createdDetails.length);
  ok('segment stores the team snapshot and banner', created.data.segments[0].team1.name === 'Bangladesh' && !!created.data.segments[0].bannerImage, created.data.segments[0]);

  const publishBlocked = await api('PUT', `/admin/api/v1/events/publish/${created.data.id}`);
  ok('publish blocked without layouts for all active galleries', publishBlocked.status === 400 && /Ticket layout is not configured/.test(msg(publishBlocked.data)), publishBlocked.data);
  for (const gallery of db.table('venueGalleries').where(g => g.venueId === 2)) {
    db.table('ticketLayouts').insert({ ticketLayoutName: `Fixture ${gallery.name}`, programId: 1, venueId: 2, venueGalleryId: gallery.id, ticketType: 'Complimentary', defaultText: '', isPublished: true });
  }
  const published = await api('PUT', `/admin/api/v1/events/publish/${created.data.id}`);
  ok('publish succeeds once every gallery has a published layout', published.status === 200 && published.data.isPublished === true, published.data);
  const republish = await api('PUT', `/admin/api/v1/events/publish/${created.data.id}`);
  ok('re-publish rejected', republish.status === 400, republish.status);
  const unpublish = await api('PUT', `/admin/api/v1/events/unpublish/${created.data.id}`);
  ok('unpublish works before the selling window opens', unpublish.status === 200 && unpublish.data.isPublished === false, unpublish.data);
  // The BPL match's selling window opened 8 days before the reset, so it cannot be unpublished.
  const bplSelling = await api('PUT', '/admin/api/v1/events/unpublish/3');
  ok('unpublish rejected after selling started (BPL window is open)', bplSelling.status === 400 && /selling/.test(msg(bplSelling.data)), msg(bplSelling.data));
  const toggle = await api('PUT', `/admin/api/v1/events/toggle-status/${created.data.id}`, { isActive: true });
  ok('toggle-status requires a published event', toggle.status === 400, toggle.status);

  const duplicate = await api('POST', `/admin/api/v1/events/duplicate/${created.data.id}`);
  ok('duplicate names the copy "<name> - Copy" with a fresh GUID', duplicate.status === 200
    && duplicate.data.name === 'Bangladesh vs Sri Lanka · 3rd ODI - Copy'
    && duplicate.data.eventId !== created.data.eventId
    && duplicate.data.isPublished === false, duplicate.data.name);
  ok('duplicate copies settings and gallery copies', db.table('eventSettings').first(s => s.eventId === duplicate.data.eventId)?.ticketNumberPrefix === 'BDSL'
    && db.table('eventVenueDetails').where(d => d.eventId === duplicate.data.eventId).length === 10);

  const updateDraft = await call('PUT', `/admin/api/v1/events/${created.data.id}`, {
    name: 'Bangladesh vs Sri Lanka · 3rd ODI (renewed)', venueId: '2',
    startDateTime: '2027-01-28T06:00:00.000Z', endDateTime: '2027-01-28T14:00:00.000Z',
    eventCoverImageFile: PNG_DATA_URL,
  });
  ok('draft event update applies the new name and dates', updateDraft.status === 200 && updateDraft.data.name.endsWith('(renewed)'), updateDraft.data.name);

  // Published events only take end date / VAT flag / cover / segment ends.
  await api('PUT', `/admin/api/v1/events/publish/${duplicate.data.id}`);
  const updatePublished = await api('PUT', `/admin/api/v1/events/${duplicate.data.id}`, { name: 'Renamed While Published', endDateTime: '2027-01-28T15:00:00', isVatInclusive: 'true' });
  ok('published event update keeps the name but takes end date + VAT flag', updatePublished.status === 200
    && updatePublished.data.name.endsWith('- Copy')
    && updatePublished.data.endDateTime.slice(11, 13) === '15'
    && updatePublished.data.isVatInclusive === true, [updatePublished.data.name, updatePublished.data.endDateTime]);
  const deletePublished = await api('DELETE', `/admin/api/v1/events/${duplicate.data.id}`);
  ok('published event can be deleted', deletePublished.status === 200 && !db.table('events').some(e => e.id === duplicate.data.id), deletePublished.status);
  ok('deleting an event removes its settings and gallery copies', !db.table('eventSettings').some(s => s.eventId === duplicate.data.eventId) && !db.table('eventVenueDetails').some(d => d.eventId === duplicate.data.eventId));

  // ---- gallery pricing & capacity tree ------------------------------------------
  const grandLower = levelIdOf(eventRow(1).eventId, 'Grand Stand', 'Lower');
  const northern = levelIdOf(eventRow(1).eventId, 'Northern Gallery');
  const tree = await api('GET', '/admin/api/v1/eventsVenueDetails/1?isForTicket=false');
  const galleries_ = tree.data ?? [];
  const grandNode = galleries_.find((g: Row) => g.data.galleryName === 'Grand Stand');
  const grandLowerNode = grandNode?.children?.[0]?.children?.find((l: Row) => l.data.levelName === 'Lower')?.data;
  ok('tree nests gallery → block → level', galleries_.length === 11 && grandNode?.children?.length === 1 && grandNode.children[0].children.length === 2, galleries_.map((g: Row) => g.data.galleryName));
  ok('level rows expose the pricing fields the page edits', grandLowerNode
    && grandLowerNode.galleryId && grandLowerNode.blockId && grandLowerNode.levelId
    && Number(grandLowerNode.unitPrice) === 2500 && grandLowerNode.hasSeats === true
    && String(grandLowerNode.seats).includes('A1'), grandLowerNode);
  ok('level rows expose the capacity roll-up fields', grandLowerNode
    && Number(grandLowerNode.totalCapacity) === 1800 && Number(grandLowerNode.defaultSeats) === 1800
    && typeof grandLowerNode.availableOnlineCapacity === 'number' && typeof grandLowerNode.availableCapacity === 'number', grandLowerNode);
  ok('seeded reservations show as remaining reserved seats', Number(grandLowerNode.remainingReservedSeat) === 15, grandLowerNode.remainingReservedSeat);
  const pool = String(grandLowerNode.availableForReserveSeats).split(',');
  ok('available-for-reserve pool excludes held seats and includes released ones', !pool.includes('A1') && pool.includes('A16') && pool.includes('B1'), grandLowerNode.availableForReserveSeats);

  const priceChange = await api('PUT', `/admin/api/v1/eventsVenueDetails/1/${grandLower}/2750`);
  ok('level price update returns true and lifts minimumPrice', priceChange.status === 200 && priceChange.data === true && eventRow(1).minimumPrice === 300, [priceChange.status, eventRow(1).minimumPrice]);
  const ticketTree = await api('GET', '/admin/api/v1/eventsVenueDetails/1?isForTicket=true');
  const ticketLevels = (ticketTree.data ?? []).flatMap((g: Row) => g.children ?? []).flatMap((b: Row) => b.children ?? []);
  ok('isForTicket=true keeps only levels with reserved seats', ticketLevels.length < 12 && ticketLevels.every((l: Row) => Number(l.data.totalReserved) > 0)
    && ticketLevels.some((l: Row) => l.data.levelName === 'Lower' && Number(l.data.totalReserved) >= 15), [ticketLevels.length, ticketLevels.map((l: Row) => [l.data.galleryName, l.data.levelName, l.data.totalReserved])]);
  const levelInfo = await api('GET', `/admin/api/v1/eventsVenueDetails/get-level/1/${grandLower}`);
  ok('get-level returns the level with its active gates', levelInfo.status === 200 && levelInfo.data.levelId === grandLower && levelInfo.data.entryGate && levelInfo.data.ticketColor, levelInfo.data);
  const galleryList = await api('POST', '/admin/api/v1/eventsVenueDetails/galleries/by-event-ids', [1, eventRow(1).eventId]);
  ok('galleries/by-event-ids resolves distinct galleries', galleryList.status === 200 && galleryList.data.length === 11 && galleryList.data.every((g: Row) => g.name && g.ticketColor !== undefined), galleryList.data.length);

  // ---- allocate / deallocate (booking service) -----------------------------------
  const emptyAdjustments = await api('GET', `/booking/api/v1/event-capacity-adjustment/by-event-level?eventId=1&levelId=${northern}&action=`);
  ok('capacity list starts empty for the Northern Gallery', emptyAdjustments.status === 200 && emptyAdjustments.data.length === 0, emptyAdjustments.data);
  const allocate = await api('POST', '/booking/api/v1/event-capacity-adjustment', { eventId: 1, galleryId: 4, blockId: 4, levelId: northern, ticketingCapacity: 150, seats: '', hasSeats: false, action: 'Allocate', programId: 1 });
  ok('allocate creates an adjustment with a number', allocate.status === 200 && allocate.data.action === 'Allocate' && allocate.data.adjustmentNumber && allocate.data.publicId, allocate.data);
  const allocateList = await api('GET', `/booking/api/v1/event-capacity-adjustment/by-event-level?eventId=1&levelId=${northern}&action=Allocate`);
  ok('allocate list carries ticketingCapacity and availableSeats', allocateList.data.length === 1 && Number(allocateList.data[0].ticketingCapacity) === 150 && allocateList.data[0].availableSeats === '', allocateList.data);
  const northernTree = (await api('GET', '/admin/api/v1/eventsVenueDetails/1?isForTicket=false')).data.find((g: Row) => g.data.galleryName === 'Northern Gallery');
  ok('allocation lifts totalCapacity on the tree', Number(northernTree.data.totalCapacity) === 3650 && Number(northernTree.data.totalAllocated) === 150, northernTree.data);
  const overDeallocate = await api('POST', '/booking/api/v1/event-capacity-adjustment', { eventId: 1, galleryId: 4, blockId: 4, levelId: northern, ticketingCapacity: 500, hasSeats: false, action: 'Deallocate', caId: allocate.data.id, programId: 1 });
  ok('deallocate beyond the allocation rejected', overDeallocate.status === 400 && msg(overDeallocate.data) === 'cannot_deallocate_more_than_allocate', overDeallocate.data);
  const deallocate = await api('POST', '/booking/api/v1/event-capacity-adjustment', { eventId: 1, galleryId: 4, blockId: 4, levelId: northern, ticketingCapacity: 50, hasSeats: false, action: 'Deallocate', caId: allocate.data.id, programId: 1 });
  ok('deallocate stores the source adjustment', deallocate.status === 200 && deallocate.data.action === 'Deallocate' && Number(deallocate.data.caId) === Number(allocate.data.id), deallocate.data);
  const filteredAllocations = await api('GET', `/booking/api/v1/event-capacity-adjustment/by-event-level?eventId=1&levelId=${northern}&action=Allocate`);
  ok('fully deallocated allocations drop out of the Allocate list', filteredAllocations.data.every((r: Row) => r.action !== 'Allocate'), filteredAllocations.data);
  const inactiveLevel = db.table('eventVenueDetails').first(d => d.eventId === eventRow(1).eventId && d.blockLevelId === northern);
  inactiveLevel.isLevelActive = false;
  const inactive = await api('POST', '/booking/api/v1/event-capacity-adjustment', { eventId: 1, galleryId: 4, blockId: 4, levelId: northern, ticketingCapacity: 10, hasSeats: false, action: 'Allocate', programId: 1 });
  ok('allocate on an inactive level rejected', inactive.status === 400 && msg(inactive.data) === 'gallery_or_block_or_level_inactive', inactive.data);
  inactiveLevel.isLevelActive = true;

  const seatAllocate = await api('POST', '/booking/api/v1/event-capacity-adjustment', { eventId: 1, galleryId: 2, blockId: 2, levelId: grandLower, ticketingCapacity: 2, seats: 'Z21,Z22', hasSeats: true, action: 'Allocate', programId: 1 });
  ok('seat-based allocation stores the seat list', seatAllocate.status === 200 && seatAllocate.data.seats === 'Z21,Z22', seatAllocate.data);
  const seatDuplicate = await api('POST', '/booking/api/v1/event-capacity-adjustment', { eventId: 1, galleryId: 2, blockId: 2, levelId: grandLower, ticketingCapacity: 1, seats: 'Z21', hasSeats: true, action: 'Allocate', programId: 1 });
  ok('allocating an already allocated seat rejected', seatDuplicate.status === 400 && /already exist/.test(msg(seatDuplicate.data)), seatDuplicate.data);

  // ---- reserve / release (booking service) ---------------------------------------
  const seedReservations = await api('GET', `/booking/api/v1/seat-reservation/by-event-level?eventId=1&levelId=${northern}&actionType=Reserved`);
  ok('seeded partner reservation listed', seedReservations.data.length === 1 && seedReservations.data[0].reservationNumber === 'RES-000002' && Number(seedReservations.data[0].numberOfSeats) === 100, seedReservations.data);
  const reserveSeats = await api('POST', '/booking/api/v1/seat-reservation', { eventId: 1, galleryId: 2, blockId: 2, levelId: grandLower, numberOfSeats: 2, type: 'Complimentary', reservationCategory: 'DigitalPrint', hasSeats: true, seats: 'B1,B2', action: 'Reserved', RemainingReservedSeat: 2, programId: 1 });
  ok('seat reservation returns the reservation with publicId', reserveSeats.status === 200 && reserveSeats.data.action === 'Reserved' && reserveSeats.data.publicId && reserveSeats.data.availableSeats === 'B1,B2', reserveSeats.data);
  const reserveGone = await api('POST', '/booking/api/v1/seat-reservation', { eventId: 1, galleryId: 2, blockId: 2, levelId: grandLower, numberOfSeats: 1, type: 'Complimentary', reservationCategory: 'ReservedOnly', hasSeats: true, seats: 'A1', action: 'Reserved', programId: 1 });
  ok('reserving an already reserved seat rejected', reserveGone.status === 400 && msg(reserveGone.data) === 'no_seats_available', reserveGone.data);
  const reserveCapacity = await api('POST', '/booking/api/v1/seat-reservation', { eventId: 1, galleryId: 4, blockId: 4, levelId: northern, numberOfSeats: 100000, type: 'Partner', reservationCategory: 'Printing', hasSeats: false, action: 'Reserved', programId: 1 });
  ok('reserving more than available capacity rejected', reserveCapacity.status === 400 && msg(reserveCapacity.data) === 'no_seats_available', reserveCapacity.data);
  const releaseTooMany = await api('POST', '/booking/api/v1/seat-reservation', { eventId: 1, levelId: grandLower, numberOfSeats: 99, reservationId: reserveSeats.data.id, reservationNumber: reserveSeats.data.reservationNumber, reservationCategory: 'ReservedOnly', releaseType: 'ReservedOnly', hasSeats: true, action: 'Released', RemainingReservedSeat: 99, ReleaseCategory: 'ReservedOnly', programId: 1 });
  ok('release beyond remaining reserved rejected', releaseTooMany.status === 400 && msg(releaseTooMany.data) === 'cannot_released_more_than_reserved', releaseTooMany.data);
  const release = await api('POST', '/booking/api/v1/seat-reservation', { eventId: 1, levelId: grandLower, numberOfSeats: 1, reservationId: reserveSeats.data.id, reservationNumber: reserveSeats.data.reservationNumber, reservationCategory: 'ReservedOnly', releaseType: 'ReservedOnly', hasSeats: true, seats: 'B2', action: 'Released', RemainingReservedSeat: 1, ReleaseCategory: 'ReservedOnly', programId: 1 });
  ok('release stores a Released row against the reservation', release.status === 200 && release.data.action === 'Released' && Number(release.data.reservationId) === Number(reserveSeats.data.id), release.data);
  const parentAfter = db.table('seatReservations').get(reserveSeats.data.id);
  ok('release shrinks the parent reservation', Number(parentAfter.remainingReservedSeat) === 1 && parentAfter.availableSeats.join(',') === 'B1', parentAfter);
  const releasedList = await api('GET', `/booking/api/v1/seat-reservation/by-event-level?eventId=1&levelId=${grandLower}&actionType=`);
  ok('reservation list sorts reserved then released with both rows', releasedList.data.length >= 3 && releasedList.data.some((r: Row) => r.action === 'Released' && r.seats === 'B2'), releasedList.data.map((r: Row) => [r.reservationNumber, r.action]));
  const treeAfter = (await api('GET', '/admin/api/v1/eventsVenueDetails/1?isForTicket=false')).data
    .find((g: Row) => g.data.galleryName === 'Grand Stand').children[0].children.find((l: Row) => l.data.levelName === 'Lower').data;
  ok('tree remaining reserved reflects the new reserve/release', Number(treeAfter.remainingReservedSeat) === 16, treeAfter.remainingReservedSeat);

  // ---- checker gate assignment ---------------------------------------------------
  if (!db.table('ticketCheckers').rows.length) {
    db.table('ticketCheckers').insert({ id: 1, userId: 'sandbox-checker-karim', name: 'Karim Hasan', phone: '+8801898112233', email: 'karim@bcb.test', isActive: true, createdAt: '2026-12-01T08:00:00' });
  }
  const karim = db.table('ticketCheckers').rows.find(c => String(c.name).includes('Karim')) ?? db.table('ticketCheckers').rows[0];
  const gates = await api('GET', '/admin/api/v1/ticket-checker-gate/1');
  const southern = (gates.data ?? []).find((g: Row) => g.entryGateName === 'Southern Entry Gate 1');
  ok('gate list groups the venue entry gates', gates.status === 200 && gates.data.length > 0 && southern
    && typeof southern.entryGateId === 'string' && southern.galleryNames.includes('Southern Gallery'), gates.data.map((g: Row) => g.entryGateName));
  ok('seeded assignment anchors Karim at Southern Entry Gate 1', southern.ticketCheckerGateUsers.some((u: Row) => u.userId === karim.userId && u.name.includes('Karim')), southern.ticketCheckerGateUsers);
  const assign = await api('POST', '/admin/api/v1/ticket-checker-gate', { eventId: 1, entryGateName: southern.entryGateName, entryGateId: southern.entryGateId, isEnabled: true, ticketCheckerUsers: [{ userId: karim.userId, name: karim.name, isEnabled: true, phone: karim.phone }] });
  ok('assign persists the checker with download enabled', assign.status === 200, assign.data);
  const gatesAfter = await api('GET', '/admin/api/v1/ticket-checker-gate/1');
  ok('assigned user shows download enabled on the gate', gatesAfter.data.find((g: Row) => g.entryGateName === 'Southern Entry Gate 1').ticketCheckerGateUsers[0].isDownloadEnable === true);
  const userGates = await api('GET', `/admin/api/v1/ticket-checker-gate/user/${karim.userId}`);
  ok('user/{id} lists the checker\'s gates with download state', userGates.status === 200 && userGates.data.some((g: Row) => g.gateName === 'Southern Entry Gate 1' && g.eventName.includes('1st ODI')), userGates.data);
  const otherEventAssign = await api('POST', '/admin/api/v1/ticket-checker-gate', { eventId: 3, entryGateName: gatesAfter.data[0].entryGateName, entryGateId: gatesAfter.data[0].entryGateId, isEnabled: true, ticketCheckerUsers: [{ userId: karim.userId, name: karim.name, isEnabled: true }] });
  ok('download-enabled checker cannot also serve another event', otherEventAssign.status === 400 && /other event/.test(msg(otherEventAssign.data)), otherEventAssign.data);
  const forceUnassign = await api('POST', '/admin/api/v1/ticket-checker-gate/force-unassign', [{ eventId: 1, entryGateName: 'Southern Entry Gate 1', entryGateId: southern.entryGateId, ticketCheckerUsers: [{ userId: karim.userId, name: karim.name, isEnabled: false }] }]);
  ok('force-unassign disables every download flag', forceUnassign.status === 200
    && db.table('ticketCheckerGates').rows.every(g => (g.users ?? []).every((u: Row) => u.isDownloadEnable === false)), forceUnassign.status);
  const downloadOn = await api('PUT', `/admin/api/v1/ticket-checker-gate/update-download-status/${karim.userId}/${southern.entryGateId.split(',')[0]}/true`);
  ok('update-download-status flips the flag', downloadOn.status === 200
    && db.table('ticketCheckerGates').rows.some(g => g.gateName === 'Southern Entry Gate 1' && (g.users ?? []).some((u: Row) => u.isDownloadEnable === true)), downloadOn.status);

  // ---- raffle draw ---------------------------------------------------------------
  const winners = await api('GET', '/admin/api/v1/raffle-draw?eventId=1');
  ok('seeded raffle winner listed', winners.status === 200 && winners.data.length === 1 && winners.data[0].ticketNumber === 'BDSL01-00000105', winners.data);
  const alreadyAdded = await api('GET', '/admin/api/v1/raffle-draw/details/1/BDSL01-00000105');
  ok('validating an added ticket rejected', alreadyAdded.status === 400 && msg(alreadyAdded.data) === 'This ticket is already added', alreadyAdded.data);
  const unknown = await api('GET', '/admin/api/v1/raffle-draw/details/1/BDSL99-999999');
  ok('unknown ticket rejected', unknown.status === 400 && msg(unknown.data) === 'This ticket is not system generated.', unknown.data);
  db.table('tickets').insert({ ticketNumber: 'BDSL01-00000999', orderId: 0, eventId: eventRow(1).eventId, programId: 1, levelId: grandLower, galleryName: 'Grand Stand', blockName: 'CDE', levelName: 'Lower', price: 2500, status: 'Generated', reservationId: null, seatNo: 'B3', isUsed: false, checkedAt: null, checkedBy: null, gateId: null, gateName: '', createdAt: '2026-12-10T10:00:00' });
  const valid = await api('GET', '/admin/api/v1/raffle-draw/details/1/BDSL01-00000999');
  ok('valid ticket resolves with holder and event GUID', valid.status === 200 && valid.data.ticketNumber === 'BDSL01-00000999' && valid.data.eventPublicId === eventRow(1).eventId && valid.data.ticketType === 'User', valid.data);
  const addWinner = await api('POST', '/admin/api/v1/raffle-draw', { ...valid.data, eventLongId: 1, ticketHolderIdentification: '+8801712987654' });
  ok('winner saved and listed', addWinner.status === 200 && (await api('GET', '/admin/api/v1/raffle-draw?eventId=1')).data.length === 2, addWinner.data);

  // ---- ticket attributes + layouts ----------------------------------------------
  const attributes = await api('GET', '/admin/api/v1/ticket-attributes/program/1');
  ok('ticket attributes carry Show flags and priorities', attributes.status === 200 && attributes.data.ShowGallery === true && attributes.data.GalleryPriority === 1 && attributes.data.id > 0, attributes.data);
  const attrUpdate = await api('PUT', `/admin/api/v1/ticket-attributes/${attributes.data.id}`, { ShowGallery: false, GalleryPriority: 2, ShowBlock: true, BlockPriority: 1, ShowLevelRow: true, LevelRowPriority: 3, ShowEntryGate: true, EntryGatePriority: 4, ShowMiniGate: false, MiniGatePriority: 5, ShowVenueName: true, ShowSegmentDateTime: true });
  ok('ticket attributes update persists', db.table('ticketAttributes').get(attributes.data.id)?.ShowGallery === false && db.table('ticketAttributes').get(attributes.data.id)?.BlockPriority === 1, attrUpdate.status);

  const layouts = await api('GET', '/admin/api/v1/ticket-layout?pageOffset=0&pageSize=100');
  ok('ticket layout list is paged', layouts.status === 200 && layouts.data.totalCount >= 30 && layouts.data.items.every((l: Row) => l.ticketLayoutName && typeof l.isPublished === 'boolean'), layouts.data.totalCount);
  const draftLayout = layouts.data.items.find((l: Row) => l.isPublished === false && Number(l.programId) === 2);
  ok('seeded draft layout exists for the demo', !!draftLayout, layouts.data.items.filter((l: Row) => !l.isPublished).length);
  const created2 = await api('POST', '/admin/api/v1/ticket-layout', { ticketLayoutName: 'Check Layout', programId: 2, venueId: 1, venueGalleryId: draftLayout?.venueGalleryId ?? 1, ticketType: 'Partner Sale', defaultText: 'Partner' });
  ok('layout create returns the new id', created2.status === 200 && created2.data.id > 0 && created2.data.isPublished === false, created2.data);
  const layoutUpdate = await api('PUT', `/admin/api/v1/ticket-layout/${created2.data.id}`, { ticketLayoutName: 'Check Layout II', defaultText: 'Partner Sale ticket' });
  ok('layout update persists the name', db.table('ticketLayouts').get(created2.data.id)?.ticketLayoutName === 'Check Layout II', layoutUpdate.status);
  const lockedLayout = (await api('GET', '/admin/api/v1/ticket-layout/venue/1/1')).data.find((l: Row) => l.isPublished);
  const lockedUpdate = await api('PUT', `/admin/api/v1/ticket-layout/${lockedLayout.id}`, { ticketLayoutName: 'Blocked' });
  ok('layout edit blocked while a live published event uses the venue', lockedUpdate.status === 400 && /due to active events/.test(msg(lockedUpdate.data)), lockedUpdate.data);
  const publishLayout = await api('PUT', `/admin/api/v1/ticket-layout/publish/${created2.data.id}`);
  ok('layout publish succeeds', publishLayout.status === 200 && publishLayout.data.isPublished === true, publishLayout.status);
  const secondPublish = await api('PUT', `/admin/api/v1/ticket-layout/publish/${draftLayout.id}`);
  ok('second published layout for the same gallery rejected', secondPublish.status === 400 && /same gallary/.test(msg(secondPublish.data)), secondPublish.data);
  const unpublishLayout = await api('PUT', `/admin/api/v1/ticket-layout/unpublish/${created2.data.id}`);
  ok('layout unpublish works without live events', unpublishLayout.status === 200 && unpublishLayout.data.isPublished === false, unpublishLayout.status);
  const layoutDuplicate = await api('PUT', `/admin/api/v1/ticket-layout/duplicate/${created2.data.id}`, {});
  ok('layout duplicate copies unpublished', layoutDuplicate.status === 200 && layoutDuplicate.data.id !== created2.data.id && layoutDuplicate.data.ticketLayoutName === 'Check Layout II', layoutDuplicate.data);
  const upload = await api('POST', `/admin/api/v1/ticket-layout/upload/${created2.data.id}?ticketLayoutType=0`, { file: 'data:application/pdf;base64,JVBERi0xLjQ=' });
  ok('layout upload stores the file', upload.status === 200 && String(db.table('ticketLayouts').get(created2.data.id)?.singleSegmentUserTicketPreviewUrl).startsWith('data:application/pdf'), upload.status);
  const deletePdf = await api('DELETE', `/admin/api/v1/ticket-layout/delete-pdf/${created2.data.id}?ticketLayoutType=0`);
  ok('delete-pdf clears the file', deletePdf.status === 200 && !db.table('ticketLayouts').get(created2.data.id)?.singleSegmentUserTicketPreviewUrl, deletePdf.status);
  const backPageUpload = await api('POST', `/admin/api/v1/ticket-layout/upload/back-page/${created2.data.id}`, { file: 'data:application/pdf;base64,JVBERi0xLjQ=' });
  ok('back-page upload stores the file', backPageUpload.status === 200 && String(db.table('ticketLayouts').get(created2.data.id)?.backPageTicketUrl).length > 0, backPageUpload.data);
  const backPageDownload = await api('GET', `/admin/api/v1/ticket-layout/download-backpage/${eventRow(1).eventId}`);
  ok('download-backpage answers a Blob', backPageDownload.status === 200 && typeof Blob !== 'undefined' && (backPageDownload.data instanceof Blob), typeof backPageDownload.data);

  // ---- activity log ----------------------------------------------------------------
  const globalLog = await api('GET', '/admin/api/v1/activity-log?serviceName=Admin&entityNamesToExclude=Event&entityNamesToExclude=EventSegment&entityNamesToExclude=EventVenueDetails&entityNamesToExclude=EventSettings&pageOffset=0&pageSize=10');
  ok('global log is paged and honours entityNamesToExclude', globalLog.status === 200 && typeof globalLog.data.totalCount === 'number'
    && globalLog.data.items.every((log: Row) => !['Event', 'EventSegment', 'EventVenueDetails', 'EventSettings'].includes(log.entityName)), globalLog.data.items.map((log: Row) => log.entityName));
  ok('global log rows carry the fields the page formats', globalLog.data.items.every((log: Row) => log.action && log.entityName && typeof log.userName === 'string' && log.timestamp && typeof log.entityContext === 'string'), globalLog.data.items[0]);
  const parsed = JSON.parse(globalLog.data.items[0].newValues);
  ok('newValues parses to a change description object', parsed && typeof parsed === 'object', parsed);
  const eventLog = await api('GET', '/admin/api/v1/activity-log/event/1?pageOffset=0&pageSize=10&sortBy=id&sortOrder=desc');
  ok('event log only shows the event\'s own entries', eventLog.status === 200 && eventLog.data.items.length >= 5
    && eventLog.data.items.every((log: Row) => JSON.parse(log.entityContext).EventId === eventRow(1).eventId), eventLog.data.items.map((log: Row) => log.entityName));
  ok('event log search filters', (await api('GET', '/admin/api/v1/activity-log/event/1?pageOffset=0&pageSize=10&search=published')).data.items.length >= 1);

  // ---- booking-role guard + reset sanity ---------------------------------------------
  ok('booking endpoints are open to the ticket manager', (await api('GET', `/booking/api/v1/event-capacity-adjustment/by-event-level?eventId=1&levelId=${northern}&action=`, undefined, ['ticket_manager'])).status === 200);
  ok('activity log is forbidden for the ticket operator', (await api('GET', '/admin/api/v1/activity-log?serviceName=Admin', undefined, ['ticket_operator'])).status === 403);
  ok('raffle draw forbidden for customer support', (await api('GET', '/admin/api/v1/raffle-draw', undefined, ['customer_support'])).status === 403);

  reset();
  const countsAfter = counts();
  ok('reset restores the event seed', countsAfter.events === 6 && countsAfter.eventSettings === 6 && countsAfter.eventVenueDetails === 65 && countsAfter.programVenueDetails === 65 && countsAfter.seatReservations >= 3 && countsAfter.ticketCheckerGates === 2 && countsAfter.ticketAttributes === 2 && countsAfter.raffleDraws === 1, countsAfter);
  console.log('  tables:', JSON.stringify(countsAfter));
  summary();
}
