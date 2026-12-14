// node test/smoke.js — renders every screen without a browser and checks the validation, server and scan rules.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((s) => s !== 'js/emulator.js');
const source = scripts.map((s) => fs.readFileSync(path.join(root, s), 'utf8')).join('\n');

const checks = `
  const clean = (out, where) => assert.ok(!/\\bundefined\\b|\\bNaN\\b|\\[object /.test(out.replace(/<svg[\\s\\S]*?<\\/svg>/g, '')), where + ' renders cleanly: ' + out.slice(0, 200));
  const hasAction = (name, value) => assert.ok(SCREENS[name].acts?.[value.split(':')[0]] ?? ACTS[value.split(':')[0]], name + ': no action "' + value + '"');
  const checkActions = (out, name) => { for (const [, value] of out.matchAll(/data-act="([^"]+)"/g)) hasAction(name, value); };
  const checkAssets = (out, name) => { for (const [, file] of out.matchAll(/src="(assets\\/[^"]+)"/g)) assert.ok(exists(file), name + ': missing ' + file); };

  (async () => {
  const names = Object.keys(SCREENS);
  assert.deepStrictEqual(names.sort(), ['eventPage', 'manualCheck', 'manualEntry', 'qrPage', 'settings', 'signIn', 'splash', 'unknown'], 'every screen is registered');
  const renderAll = (label) => {
    for (const lang of ['en', 'ja']) {
      S.lang = lang;
      for (const name of names) {
        const out = SCREENS[name].render({});
        clean(out, label + ' ' + lang + ' ' + name);
        checkActions(out, name);
        checkAssets(out, name);
      }
    }
    S.lang = 'en';
  };

  // dialogs and sheets need a DOM; the node run only looks at their markup
  let overlayArgs;
  const fakeEl = () => ({ dataset: {}, _html: '', set innerHTML(v) { this._html = v; }, get innerHTML() { return this._html; }, remove() {}, querySelector() { return null; } });
  overlay = (...args) => { overlayArgs = args; return fakeEl(); };
  let navigated;
  reset = (name) => { navigated = name; };
  const shown = [];
  showResult = (state, objects, mode) => shown.push([state.text, objects?.length ?? 0, mode]);
  playSound = () => {};
  refresh = () => {};
  const toasts = [];
  snack = (message) => toasts.push(message);

  /* ---------- signed out ---------- */
  S = freshState();
  renderAll('signed out');
  assert.ok(SCREENS.eventPage.render({}).includes('No Ongoing Event'), 'no events while signed out');
  assert.ok(SCREENS.qrPage.render({}).includes('No data is here!'), 'the scanner page starts empty');
  assert.ok(!SCREENS.manualEntry.render({}).match(/<button[^>]*id="submit"(?![^>]*disabled)/), 'Submit starts disabled');

  // validators
  assert.strictEqual(phoneError(DEMO.phone), null);
  assert.strictEqual(phoneError('01711010001'), 'firstDigitShouldNotBeInvalid');
  assert.strictEqual(phoneError('17110'), 'invalid');
  assert.strictEqual(phoneError('1711010001123'), 'exceedsMaxSize');
  assert.strictEqual(passwordError(DEMO.password), null);
  assert.deepStrictEqual(['password', 'abcdef1!', 'ABCDEF1!', 'Abcdefg!', 'Abcdefg1', 'Ab1!', 'Abcdef1! '].map(passwordError),
    ['noUppercase', 'noUppercase', 'noLowercase', 'noDigit', 'noSpecialChar', 'tooShort', 'containsSpace']);
  assert.strictEqual(esc('<img onerror=x>'), '&lt;img onerror=x&gt;');
  assert.strictEqual(updateRequired({ version: '1.0.5', remoteVersion: '1.0.5', buildNumber: 47, remoteBuildNumber: 48 }), true);
  assert.strictEqual(updateRequired({ version: '1.0.5', remoteVersion: '1.0.5', buildNumber: 47, remoteBuildNumber: 47 }), false);
  assert.strictEqual(updateRequired({ version: '1.0.5', remoteVersion: '1.0.4', buildNumber: 47, remoteBuildNumber: 99 }), false);
  assert.strictEqual(updateRequired({ version: '1.0.5', remoteVersion: '1.1', buildNumber: 47, remoteBuildNumber: 1 }), true, 'a different number of parts counts as newer');
  assert.strictEqual(fmtDate(new Date(2027, 0, 22, 12, 0)), '22/01/2027 12:00 PM');
  assert.strictEqual(fmtTime(new Date(2027, 0, 22, 18, 5)), '06:05 PM');
  assert.strictEqual(t('please_download'), 'Please download the tickets!');
  S.lang = 'ja';
  assert.strictEqual(t('theme'), 'テーマ');
  assert.strictEqual(t('ticket_checker_disabled'), 'Unable to sync. Ticket Checker is disabled from Admin', 'a string the Japanese file lacks falls back to English');
  S.lang = 'en';

  // the update sheet the splash shows when the store is ahead
  API.remote.buildNumber++;
  assert.strictEqual(updateRequired(await getAppInfo()), true);
  const sheetHtml = (() => { showUpdateSheet(); return overlayArgs[0]; })();
  clean(sheetHtml, 'update sheet');
  assert.strictEqual(overlayArgs[2].locked, true, 'nothing dismisses the update sheet');
  for (const [, value] of sheetHtml.matchAll(/data-act="([^"]+)"/g)) hasAction('splash', value);
  API.remote.buildNumber--;

  // sign-in refusals
  await assert.rejects(() => API.login('+880' + DEMO.phone, 'wrong'), (e) => e.type === 'incorrect-credentials' && String(e) === 'BaseException{message: Incorrect username or password., code: null}');
  await assert.rejects(() => API.login('+8801711010010', DEMO.password), (e) => e.type === 'auth' && e.message === 'User is disabled.');
  S.online = false;
  await assert.rejects(() => API.login('+880' + DEMO.phone, DEMO.password), (e) => e.client && String(e).startsWith('ClientException: Network is unreachable, uri=https://api.gobcb.invalid/cognito'));
  S.online = true;

  /* ---------- signed in, tickets downloaded ---------- */
  S.session = await API.login('+880' + DEMO.phone, DEMO.password);
  const list = await API.getEvents();
  assert.strictEqual(list.length, 2, 'Karim has two gates');
  assert.strictEqual(list[0].eventName, 'Fortune Barishal vs Comilla Victorians', 'the soonest event comes first');
  assert.strictEqual(list[0].entryGate, 'Grand Stand Entry Gate 1');
  mergeTickets(await API.syncTickets(S.session.userId, {}));
  S.currentEvent = list[0];
  Object.assign(EV, { list, first: list[0], saved: S.currentEvent, dbEmpty: false, user: S.session });
  EV.showDownload = downloadShown();
  assert.strictEqual(EV.showDownload, false, 'the download button goes once the tickets are in');
  Q = { gateName: list[0].entryGate, eventLongId: list[0].eventLongId, ticketCheckerGateId: list[0].ticketCheckerGateId, lastSync: new Date(2027, 0, 22, 18, 5) };
  loadTicketList();
  assert.strictEqual(Q.total, 74);
  assert.strictEqual(Q.remaining, 74);
  Q.scanned = { 'BPL03-000640': { count: 1, isSynced: false, isScannedFromOurApp: true, isManual: false } };
  renderAll('ready');
  const page = SCREENS.qrPage.render({});
  assert.ok(page.includes('Last Synced at: 06:05 PM') && page.includes('BPL03-000640'), 'the scanner page lists the scans and the last sync');
  for (const [name, fn] of [['menu', SCREENS.eventPage.acts.menu], ['logoutAsk', SCREENS.eventPage.acts.logoutAsk]]) {
    fn(); clean(overlayArgs[0], name); for (const [, value] of overlayArgs[0].matchAll(/data-act="([^"]+)"/g)) hasAction('eventPage', value);
  }

  // a checker with no gate, and the event list when download is off
  S.eventListCache = null;
  assert.deepStrictEqual(await (async () => { const sub = S.session.userId; S.session = { userId: SEED.checkers[1].userId }; try { return await API.getEvents(); } finally { S.session = { userId: sub }; } })(), [], 'Rahim has no gate');
  S.eventListCache = null;

  /* ---------- the ticket QR ---------- */
  const gate = API.gates.find((g) => g.gateId === 45);
  const key = KEY('3', 45);
  const mine = gateTickets(key);
  assert.strictEqual(mine.length, 74);
  const online = mine.find((t) => t.k === 'Online' && t.s === 'Generated' && t.seat);
  const complimentary = mine.find((t) => t.k === 'Complimentary');
  const partner = mine.find((t) => t.k === 'Partner');
  const qr = (t, start = gate.startDateTime, opts) => getQRObjects(ticketQr(ticketFields(t, start), opts));
  const creds = qr(online);
  assert.deepStrictEqual(creds.qrObjects.map((o) => o.label), ['Ticket Type', 'Name', 'Phone', 'Date', 'Time', 'Ticket ID', 'Event ID', 'Gallery', 'Block', 'Entry Gate', 'Mini Gate', 'Row']);
  assert.deepStrictEqual(creds.qrObjects[0], { label: 'Ticket Type', value: 'User Sale' });
  assert.strictEqual(creds.ticketCategory.status, 'online');
  assert.ok(creds.qrObjects.some((o) => o.label === 'Row' && o.value === online.v + ' (' + online.seat + ')'), 'level and seat collapse into one "Row"');
  assert.ok(creds.qrObjects.some((o) => o.label === 'Date' && o.value === new Date(new Date(gate.startDateTime) + 6 * 3600e3).getDate() + ' Dec, 2026'), 'the date is printed in BST');
  const noSeat = SEED.tickets.find((t) => t.set === '1|23' && t.k === 'Online');
  assert.ok(qr(noSeat, '2027-01-22T12:00:00').qrObjects.some((o) => o.label === 'Level'), 'a ticket without a seat keeps its "Level"');
  assert.strictEqual(qr(complimentary).ticketCategory.status, 'offline');
  assert.strictEqual(qr(complimentary).qrObjects[0].value, 'User Sale', "the app reads 'Complimentary' only when the platform value says so; the payload carries the ticket's action");
  assert.strictEqual(qr(partner).qrObjects[0].value, 'User Sale');
  assert.strictEqual(ticketQr(ticketFields(online, gate.startDateTime), { forged: true }) && qr(online, gate.startDateTime, { forged: true }), null, 'a forged signature does not verify');
  assert.strictEqual(getQRObjects('https://gobcb.example.com/winter-offer'), null);
  assert.strictEqual(getQRObjects(btoa('{"payload":"e30","signature":"x"}')), null);
  const symbol = qrcode(0, 'M');
  symbol.addData(ticketQr(ticketFields(online, gate.startDateTime)), 'Byte');
  symbol.make();
  assert.ok(symbol.getModuleCount() > 100, 'the signed payload is a dense symbol: ' + symbol.getModuleCount() + ' modules');

  /* ---------- scanning at the gate ---------- */
  const scan = (c) => { let got; getTicketStatus(c, (s) => { got = s; }); return got; };
  assert.strictEqual(scan(qr(online)).text, 'Valid QR');
  assert.deepStrictEqual(S.qrTable[online.n], { count: 1, isSynced: false, isScannedFromOurApp: true, isManual: false });
  assert.strictEqual(scan(qr(online)).text, 'This QR is Already Checked');
  let confirm = null;
  confirmOffline = (type, onConfirm, onCancel) => { confirm = { type, onConfirm, onCancel }; };
  let answered;
  const pair = () => JSON.stringify([answered && answered.text, Q.all[complimentary.n].count]);
  getTicketStatus(qr(complimentary), (s) => { answered = s; });
  assert.strictEqual(pair(), '[null,0]', 'the answer waits for the dialog, and nothing is recorded yet');
  assert.strictEqual(confirm.type, 'offline', 'the dialog names the platform status');
  confirm.onCancel();
  assert.strictEqual(pair(), '[null,0]', '"No" leaves the ticket alone');
  getTicketStatus(qr(complimentary), (s) => { answered = s; });
  confirm.onConfirm();
  assert.strictEqual(pair(), '["Valid QR",1]', '"Physical Copy Present" checks the ticket in');
  const otherGate = SEED.tickets.find((t) => !t.set && t.e === 3 && t.k === 'Online');
  assert.strictEqual(scan(qr(otherGate)).text, "Wrong Gate. Your correct gate is '" + SEED.places[otherGate.l][0] + "'");
  assert.strictEqual(scan(qr(SEED.tickets.find((t) => !t.set && t.e === 5))).text, 'This QR is for another Event');
  const sold = sellTicket(key);
  assert.strictEqual(sold.n, 'BPL03-000804', 'a ticket sold after the download numbers on from the last one');
  assert.strictEqual(scan(qr(sold)).text, 'This QR is for another Event', 'and the app does not know it yet');
  assert.strictEqual(sellTicket(KEY('1', 23)).n, 'BDSL01-000785');
  assert.strictEqual(scan(null).text, 'Incorrect QR');
  assert.throws(() => getTicketStatus({ qrObjects: [{ label: 'Ticket Type', value: 'User Sale' }], ticketCategory: { status: 'online' } }, () => {}), /Too few elements/, 'a payload without the three ids stops the app cold');

  // manual entry
  Q.remaining = 10;
  checkManualEntry('no-such-ticket');
  assert.deepStrictEqual(shown.pop(), ['Invalid Ticket', 0, 'gate']);
  checkManualEntry(online.n.toLowerCase().toUpperCase()); // ManualEntryViewModel upper-cases what was typed
  assert.deepStrictEqual(shown.pop(), ['Ticket is Already Checked', 0, 'gate']);
  const fresh = mine.find((t) => t.k === 'Online' && !Q.all[t.n].count);
  checkManualEntry(fresh.n);
  assert.deepStrictEqual(shown.pop(), ['Valid Ticket', 0, 'gate']);
  assert.deepStrictEqual(S.qrTable[fresh.n], { count: 1, isSynced: false, isScannedFromOurApp: true, isManual: true });
  assert.strictEqual(Q.remaining, 9);
  checkGlobal(ticketQr(ticketFields(fresh, gate.startDateTime)));
  assert.deepStrictEqual(shown.pop(), ['Valid QR', 12, 'global'], 'the ticket checker reads any ticket, with its details');
  checkGlobal('nonsense');
  assert.deepStrictEqual(shown.pop(), ['Incorrect QR', 0, 'global']);

  // sync: what was scanned is posted (manual entry as -1) and the server's hash replaces the table
  const posted = [];
  const syncOriginal = API.syncTickets;
  API.syncTickets = function (sub, p) { posted.push(p); return syncOriginal.call(this, sub, p); };
  scan(qr(online, gate.startDateTime, { forged: true }));
  await syncData();
  assert.deepStrictEqual(Object.keys(posted[0]).sort(), [online.n, complimentary.n, fresh.n].sort());
  assert.strictEqual(posted[0][fresh.n], -1);
  assert.strictEqual(posted[0][online.n], 1);
  assert.strictEqual(API.counts[key][fresh.n], 1);
  assert.strictEqual(API.checked[fresh.n].isManual, true);
  assert.strictEqual(Q.scanned[fresh.n].isSynced, true);
  assert.strictEqual(Q.all[sold.n].count, 0, 'the sync brings in the ticket sold meanwhile');
  assert.strictEqual(scan(qr(sold)).text, 'Valid QR');

  // another device checked one meanwhile
  const elsewhere = mine.find((t) => t !== online && t !== fresh && t.k === 'Online' && !Q.all[t.n].count);
  scanElsewhere(key, elsewhere.n);
  assert.strictEqual(scan(qr(elsewhere)).text, 'Valid QR', 'the device does not know yet');
  posted.length = 0;
  await syncData();
  assert.deepStrictEqual(posted[0], { [sold.n]: 1, [elsewhere.n]: 1 }, 'the two scans since the last sync');
  assert.strictEqual(API.counts[key][elsewhere.n], 2, 'the server had one already');
  assert.strictEqual(scan(qr(elsewhere)).text, 'This QR is Already Checked');

  // the admin turns download off: refused with the app's message for it
  setDownload(S.session.userId, 3, false);
  await assert.rejects(() => API.syncTickets(S.session.userId, {}), (e) => e.type === 'checker-disabled');
  setDownload(S.session.userId, 3, true);

  // offline: the sync fails with the client exception and nothing is marked synced
  Q.scanned = { [online.n]: { count: 1, isSynced: false, isScannedFromOurApp: true, isManual: false } };
  S.online = false;
  await assert.rejects(() => syncData(), (e) => e.client === true);
  assert.strictEqual(Q.scanned[online.n].isSynced, false);
  assert.strictEqual(toasts.pop(), 'Please check your internet connection');
  S.online = true;

  // the admin takes the checker off the gate: the next sync ends on the event list
  unassign(S.session.userId, 3);
  await syncData();
  assert.strictEqual(navigated, 'eventPage');
  unassign(S.session.userId, 1);
  await assert.rejects(() => loadData(() => API.syncTickets(S.session.userId, {})), (e) => e.type === 'event-not-found');
  assert.strictEqual(toasts.pop(), 'Ticket Checker disabled from this event', "the event-not-found error is toasted with the app's text for it");

  done();
  })().catch(done);
`;

const context = vm.createContext({ assert, console, exists: (f) => fs.existsSync(path.join(root, f)), TextEncoder, TextDecoder, atob, btoa,
  setTimeout: (fn) => setImmediate(fn), clearTimeout, setInterval, clearInterval,
  done: (err) => { if (err) { console.error(err); process.exitCode = 1; } else console.log('ok: 8 screens x en/ja, validators, server rules, ticket QR, scan rules, sync'); } });
// Browsers own these globals: a script that redeclares one dies on load. The document is a stub with the one node the
// node run touches (the overlay host).
vm.runInContext("for (const k of ['window', 'location', 'top']) Object.defineProperty(globalThis, k, { value: null });", context);
vm.runInContext("Object.defineProperty(globalThis, 'document', { value: { querySelector: (sel) => (sel === '#overlays' ? {} : null) } })", context);
vm.runInContext(source + checks, context);
