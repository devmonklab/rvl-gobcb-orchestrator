// GOBCB sandbox — Program endpoints (ProgramController / ProgramManager).
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Tables: programs, programSettings, programVenues, programVenueDetails, teams.
// The controller allows all five portal roles at class level (the top bar loads the
// program list right after login for every role), so every route is ROLES.ALL.

import { assignProgram } from '../auth';
import { db, logActivity, Row } from '../db';
import { badRequest, Ctx, fileDataUrl, notFound, route, ROLES } from '../router';
import { toNum, toStr } from '../rules/convert';

const T = (name: string) => db.table(name);

/** A program with its venue mappings (venue attached) and settings, as the portal lists it. */
export function programView(row: Row): Row {
  const programVenues = T('programVenues')
    .where(pv => Number(pv.programId) === Number(row.id))
    .flatMap(pv => {
      const venue = T('venues').get(pv.venueId);
      const { svgText: _svgText, ...publicVenue } = venue ?? { svgText: '' };
      return venue ? [{ ...pv, venue: { ...publicVenue, totalCapacity: venue.totalCapacity ?? 0 } }] : [];
    });
  return {
    ...row,
    programVenues,
    programSettings: T('programSettings').where(s => Number(s.programId) === Number(row.id)),
  };
}

const listPrograms = () => T('programs').rows.map(programView);

function getProgram(ctx: Ctx) {
  const program = T('programs').get(ctx.p('id'));
  if (!program) throw notFound('Program');
  return programView(program);
}

async function createProgram(ctx: Ctx) {
  const name = toStr(ctx.body.name);
  if (!name) throw badRequest('Name is missing.');
  if (name.length > 100) throw badRequest('Name should not be more than 100');
  if (T('programs').some(p => p.name.toLowerCase() === name.toLowerCase())) throw badRequest('A program with this name already exists.');
  const start = toStr(ctx.body.startDateTime);
  const end = toStr(ctx.body.endDateTime);
  if (start && end && new Date(start) >= new Date(end)) throw badRequest('Start Date Time must be earlier than End Date Time.');
  const now = new Date().toISOString();
  const program = T('programs').insert({
    name,
    shortName: toStr(ctx.body.shortName),
    logo: (await fileDataUrl('logo', ctx)) || '',
    startDateTime: start,
    endDateTime: end,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });
  if (ctx.account) assignProgram(ctx.account.phone, program.id);
  // CreateAsync seeds default settings and an empty ticket-attributes row.
  T('programSettings').insert({
    programId: program.id,
    paymentGateway: 1,
    limitedAvailabilityThreshold: 60,
    allowableMaximumOrderPerUser: 4,
    allowableMaximumSeatPerOrder: 4,
    ticketSellingStartFromHour: 72,
    ticketSellingStopFromHour: 1,
    ticketAvailableFromHour: 48,
    ticketNumberPrefix: 'T20',
    vat: 15,
    isVatPercentage: true,
    serviceCharge: 0,
    isServiceChargePercentage: true,
    isVatInclusive: true,
  });
  T('ticketAttributes').insert({
    programId: program.id,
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
  logActivity({ serviceName: 'Program', entityName: 'Program', action: 'Program created', entityId: program.id, details: program.name, by: ctx.account?.name });
  return programView(program);
}

async function updateProgram(ctx: Ctx) {
  const program = T('programs').get(ctx.p('id'));
  if (!program) throw notFound('Program');
  const name = toStr(ctx.body.name);
  if (name && name.length > 100) throw badRequest('Name should not be more than 100');
  const logo = await fileDataUrl('logo', ctx);
  Object.assign(program, {
    name: name || program.name,
    shortName: toStr(ctx.body.shortName) || program.shortName,
    startDateTime: toStr(ctx.body.startDateTime) || program.startDateTime,
    endDateTime: toStr(ctx.body.endDateTime) || program.endDateTime,
    logo: logo || program.logo,
    updatedAt: new Date().toISOString(),
  });
  logActivity({ serviceName: 'Program', entityName: 'Program', action: 'Program updated', entityId: program.id, details: program.name, by: ctx.account?.name });
  return programView(program);
}

function deleteProgram(ctx: Ctx) {
  const program = T('programs').get(ctx.p('id'));
  if (!program) throw notFound('Program');
  // DeleteAsync refuses while the program still has events.
  const events = T('events').where(e => Number(e.programId) === Number(program.id));
  if (events.length) throw badRequest(`Cannot delete program. There are ${events.length} event(s) associated with this program.`);
  const programId = program.id;
  for (const table of ['programVenues', 'programVenueDetails', 'programSettings', 'teams', 'ticketAttributes', 'ticketLayouts']) {
    T(table).removeWhere(row => Number(row.programId) === Number(programId));
  }
  T('programs').remove(programId);
  logActivity({ serviceName: 'Program', entityName: 'Program', action: 'Program deleted', entityId: programId, details: program.name, by: ctx.account?.name });
  return null;
}

export function registerProgramRoutes(): void {
  const roles = ROLES.ALL;
  route('admin', 'GET', '/program', roles, listPrograms);
  route('admin', 'GET', '/program/#id', roles, getProgram);
  route('admin', 'POST', '/program', roles, createProgram);
  route('admin', 'PUT', '/program/#id', roles, updateProgram);
  route('admin', 'DELETE', '/program/#id', roles, deleteProgram);
}
