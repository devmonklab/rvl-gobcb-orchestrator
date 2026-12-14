// The backend the real app talks to, as an in-page fake: Cognito sign-in, the admin service's event-info,
// the ticket checker service's sync-tickets and the app-version check, with the same shapes and failure rules.
// Also the ticket QR: the payload the ticketing service signs, and the app's decoder and certificate check.

const KEY = (eventLongId, gateId) => `${eventLongId}|${gateId}`;

/** The world behind the API. `gates` are the rows GET ticket-checker-gate/event-info answers with. */
function freshServer() {
  const hours = (h) => new Date(Date.now() + h * 3600e3).toISOString().slice(0, 19);
  return {
    online: true,
    remote: { version: APP.version, buildNumber: APP.buildNumber, appLink: 'https://apps.example.com/ticket-checker' },
    checkers: SEED.checkers.map((c) => ({ ...c })),
    // The admin seed leaves download off for every checker; it is on here so the journey can be played.
    gates: SEED.assignments.map((a) => {
      const [start, end] = RELATIVE_HOURS[a.eventLongId] ?? [];
      return { ...a, download: true, startDateTime: start ? hours(start) : a.start, endDateTime: end ? hours(end) : a.end };
    }),
    counts: {}, // the server's ticket hash per event and gate: ticket number → times checked
    checked: {}, // what this checker posted: ticket number → { count, isManual, entryTime }
    extra: {}, // tickets sold after a download (emulator simulation)
  };
}
const gateTickets = (key) => [...SEED.tickets.filter((t) => t.set === key), ...(API.extra[key] ?? [])];

/** TicketCheckerGateRepository.GetEventInfoAsyncByTicketCheckerId: published, not ended yet, soonest first. */
function eventInfo(sub, topOne = false) {
  const rows = API.gates.filter((g) => g.userId === sub && Date.parse(g.endDateTime) >= Date.now())
    .sort((a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime))
    .map((g) => ({ ticketCheckerGateId: g.gateId, eventId: g.eventId, eventLongId: g.eventLongId, eventName: g.eventName, eventCoverImage: g.cover,
      eventStartDateTime: g.startDateTime, isDownloadEnabled: g.download, entryGateName: g.gateName, entryGateIds: g.gateIds, userSubId: g.userId, userName: g.userName }));
  return topOne ? rows.slice(0, 1) : rows;
}

/** EventMapper.mapResponseToDomain */
const toEvent = (e) => ({ imgUrl: e.eventCoverImage, eventId: e.eventId, eventName: e.eventName, entryGate: e.entryGateName,
  dateTime: new Date(e.eventStartDateTime), canDownload: e.isDownloadEnabled, eventLongId: String(e.eventLongId), ticketCheckerGateId: e.ticketCheckerGateId });

const API = Object.assign(freshServer(), {
  /** Every call needs the network first; with it down the http package throws a ClientException. */
  async call(path) {
    await wait(S.online ? 300 : 0);
    if (!S.online) throw offline(path);
  },
  /** Amplify.Auth.signIn. Cognito refuses a disabled account too. */
  async login(username, password) {
    await this.call('cognito');
    const checker = this.checkers.find((c) => `+880${c.phone}` === username);
    if (!checker || password !== DEMO.password) throw fail('incorrect-credentials', 'Incorrect username or password.');
    if (!checker.isActive) throw fail('auth', 'User is disabled.');
    return { userId: checker.userId, name: checker.name };
  },
  signOut: async () => true,
  /** TicketApiServiceImpl.getEvents: the saved copy first, then the server's. */
  async getEvents(onOfflineData) {
    if (S.eventListCache?.length) onOfflineData(S.eventListCache.map(toEvent));
    await this.call('admin/api/v1/ticket-checker-gate/event-info');
    S.eventListCache = eventInfo(S.session.userId);
    return S.eventListCache.map(toEvent);
  },
  /** TicketsManager.UpdateAndSyncTickets: adds the posted scans, answers with the whole hash. */
  async syncTickets(sub, posted) {
    await this.call('ticketchecker/api/v1/tickets/sync-tickets');
    const info = eventInfo(sub, true)[0];
    if (!info) throw fail('event-not-found', 'ticket_checker_event_not_found');
    if (!info.isDownloadEnabled) throw fail('checker-disabled', 'user_disabled_for_this_gate');
    const key = KEY(info.eventLongId, info.ticketCheckerGateId);
    const hash = this.counts[key] ??= {};
    for (const t of gateTickets(key)) hash[t.n] ??= 0; // a ticket sold since the last sync joins the list here
    for (const [id, value] of Object.entries(posted)) {
      hash[id] = (hash[id] ?? 0) + 1;
      const old = this.checked[id];
      this.checked[id] = { count: (old?.count ?? 0) + 1, isManual: value < 0, entryTime: old?.entryTime ?? new Date().toISOString() };
    }
    return { ...hash };
  },
  async getAppVersion() {
    await this.call('admin/api/v1/app-version');
    return { ...this.remote };
  },
});
const resetServer = () => Object.assign(API, freshServer());

/** AppRepositoryImpl.getAppInfo: a failed version check reads as "up to date". */
async function getAppInfo() {
  let remote = null;
  try { remote = await API.getAppVersion(); } catch (e) { /* Error getting remote app version */ }
  return { ...APP, remoteVersion: remote?.version ?? APP.version, remoteBuildNumber: remote?.buildNumber ?? APP.buildNumber, appLink: remote?.appLink ?? '' };
}

/* ---------- emulator simulations: things that happen outside the checker app ---------- */
/** An admin turns download on or off for a checker on an event's gate. */
function setDownload(sub, eventLongId, on) {
  API.gates.filter((g) => g.userId === sub && g.eventLongId === eventLongId).forEach((g) => { g.download = on; });
}
/** An admin takes a checker off an event's gate. */
function unassign(sub, eventLongId) {
  API.gates = API.gates.filter((g) => !(g.userId === sub && g.eventLongId === eventLongId));
}
/** A ticket at this gate is checked at another device. */
function scanElsewhere(key, ticketNumber) {
  const hash = API.counts[key] ??= Object.fromEntries(gateTickets(key).map((t) => [t.n, 0]));
  hash[ticketNumber] = (hash[ticketNumber] ?? 0) + 1;
}
/** One more ticket is sold for the gate; the device only learns of it at its next sync. */
function sellTicket(key) {
  const gate = API.gates.find((g) => KEY(g.eventLongId, g.gateId) === key);
  if (!gate) return null;
  const have = gateTickets(key);
  const count = (level) => have.filter((t) => t.l === level).length;
  const level = [...gate.levels].sort((a, b) => count(a) - count(b))[0];
  const like = have.find((t) => t.l === level) ?? have[0];
  // "<prefix><event>-<sequence>": prefix and event come from the event's settings, the sequence counts on.
  const seq = (SEED.lastTicketSeq[gate.eventLongId] ?? 0) + 1 + (API.extra[key]?.length ?? 0);
  const [name, phone] = SEED.customers[seq % SEED.customers.length];
  const ticket = { n: `${like.n.split('-')[0]}-${String(seq).padStart(6, '0')}`, e: gate.eventLongId, l: level, set: key,
    g: gate.galleries.split(',')[0], b: like?.b ?? '', v: like?.v ?? '', s: 'Generated', k: 'Online', a: 'Generated',
    seat: like?.seat ? `A${count(level) + 1}` : '', name, phone };
  (API.extra[key] ??= []).push(ticket);
  return ticket;
}

/* ---------- ticket QR: TicketManager's payload, VdsQRDecoder and the native certificate check ---------- */
// The real QR carries the issuing CA's signature over the payload; a digest stands in for it here.
const CA = { certSN: 'GOBCB-TICKET-CA-2026', issuerDN: 'CN=GOBCB Ticket Issuing CA, O=Bangladesh Cricket Board, C=BD' };
const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
const unb64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const utf8 = (text) => new TextEncoder().encode(text);
const text8 = (bytes) => new TextDecoder().decode(bytes);
const fakeSign = (payload) => {
  let h = 2166136261;
  for (const b of utf8(payload)) { h = Math.imul(h ^ b, 16777619) >>> 0; }
  const bytes = new Uint8Array(64);
  for (let i = 0; i < 64; i++) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; bytes[i] = h & 255; }
  return b64(bytes);
};
/** The string printed as the QR on a ticket: a signed envelope around the base64 payload. */
function ticketQr(fields, { forged = false } = {}) {
  const payload = b64(utf8(JSON.stringify(Object.fromEntries(fields))));
  const envelope = JSON.stringify({ payload, signature: fakeSign(forged ? `${payload}x` : payload), certSN: CA.certSN, issuerDN: CA.issuerDN });
  return b64(utf8(envelope));
}
/** VdsQRDecoder.verifyQrData: the ticket's JSON when the CA's signature verifies, else null. */
function verifyQrData(qrCodeString) {
  try {
    const bytes = unb64(qrCodeString.trim());
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) return null; // a gzip envelope is legal; nothing here writes one
    const envelope = JSON.parse(text8(bytes));
    const verified = envelope.certSN === CA.certSN && envelope.signature === fakeSign(envelope.payload);
    return verified ? JSON.parse(text8(unb64(envelope.payload))) : null;
  } catch (e) {
    return null;
  }
}
const kv = (key, label, value) => [key, { label, value }];
/** SignedTicketGeneration.Data: user tickets are "online", complimentary and partner-sale tickets "offline". */
function ticketFields(ticket, eventStart) {
  const bst = new Date(Date.parse(eventStart) + 6 * 3600e3); // the backend prints the time in BST
  const [gate, mini] = SEED.places[ticket.l] ?? ['', ''];
  const common = [kv('Date', 'Date', `${bst.getDate()} ${MONTHS[bst.getMonth()]}, ${bst.getFullYear()}`),
    kv('Time', 'Time', `${bst.getHours() % 12 || 12}:${pad2(bst.getMinutes())} ${bst.getHours() < 12 ? 'AM' : 'PM'}`),
    kv('Ticket ID', 'Ticket ID', ticket.n), kv('Event ID', 'Event ID', String(ticket.e)),
    kv('Gallery', 'Gallery', ticket.g), kv('Block', 'Block', ticket.b), kv('Level', 'Level', ticket.v),
    kv('Entry Gate', 'Entry Gate', gate), kv('Mini Gate', 'Mini Gate', mini)];
  const head = ticket.k === 'Complimentary' ? [kv('Complimentary', 'Complimentary', 'single'), kv('Platform', 'offline', ticket.a || 'complimentary')]
    : ticket.k === 'Partner' ? [kv('Complimentary', 'Complimentary', 'Partner-sale'), kv('Platform', 'offline', 'partner-sale')]
    : [kv('Platform', 'online', 'user-ticket'), kv('Name', 'Name', ticket.name), kv('Phone', 'Phone', ticket.phone)];
  return [...head, ...common, ...(ticket.seat ? [kv('Seat', 'Seat', ticket.seat)] : [])];
}
/** CertificateRepositoryImpl.getQRObjects: the credential, or null for anything that does not verify. */
function getQRObjects(qrCodeString) {
  try {
    const json = verifyQrData(qrCodeString);
    if (!json) return null;
    const status = json['Platform'].label.toLowerCase() === 'offline' ? 'offline' : 'online';
    const value = json['Platform'].value.toLowerCase();
    const type = value === 'complimentary' ? 'Complimentary' : value === 'partner' ? 'Partner Sale' : 'User Sale';
    const skipped = new Set(['Complimentary', 'Platform']);
    const hasSeat = 'Seat' in json;
    if (hasSeat) skipped.add('Seat'), skipped.add('Level');
    const qrObjects = [{ label: 'Ticket Type', value: type },
      ...Object.entries(json).filter(([key]) => !skipped.has(key)).map(([, field]) => ({ label: field.label ?? '', value: field.value ?? '' }))];
    if (hasSeat) qrObjects.push({ label: 'Row', value: `${json['Level'].value} (${json['Seat'].value})` });
    return { qrObjects, ticketCategory: { status, type } };
  } catch (e) {
    return null;
  }
}
