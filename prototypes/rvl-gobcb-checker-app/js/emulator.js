// Event wiring, the control panel around the phone, and the native camera the app opens. Not part of the app.
const DEVICES = { 'Pixel / iPhone 14 — 390×844': [390, 844], 'Compact — 360×740': [360, 740], 'Large — 430×932': [430, 932] };

// [group, [[screen, label]]]
const SCREEN_LIST = [
  ['Start', [['splash', 'Splash'], ['signIn', 'Sign in']]],
  ['Checker', [['eventPage', 'Event list'], ['qrPage', 'Qr scanner'], ['manualEntry', 'Manual entry'], ['manualCheck', 'Manual ticket checker']]],
  ['Routed, but nothing in the app leads there', [['settings', 'Settings'], ['unknown', 'Unknown route']]],
];

const KARIM = SEED.checkers[0];
const eventOf = (id) => SEED.events.find((e) => e.id === id);
/** The checker's ongoing event: the first row of event-info (soonest, not ended). */
const ongoing = () => eventInfo(KARIM.userId)[0];

/** The download a checker makes before scanning: the call behind the download button, toast aside. */
async function ensureDownloaded() {
  if (!EV.showDownload) return;
  mergeTickets(await loadData(() => API.syncTickets(S.session.userId, {})));
  S.currentEvent = EV.first;
  await initEvents();
}

/** Puts the app in the state a screen needs, then opens it the way the app does. */
async function jump(name) {
  if (name === 'splash' || name === 'signIn') return reset(name);
  S.session ??= { userId: KARIM.userId, name: KARIM.name };
  reset('eventPage');
  await EV.ready;
  if (name === 'eventPage') return;
  if (name === 'settings' || name === 'unknown') return go(name);
  if (name === 'manualCheck') return SCREENS.eventPage.acts.manualCheck();
  await ensureDownloaded();
  if (name === 'qrPage') return SCREENS.eventPage.acts.openScanner();
  if (name === 'manualEntry') { await SCREENS.eventPage.acts.openScanner(); return SCREENS.qrPage.acts.manualEntry(); }
}

/** Sign the form in as any seeded checker. A disabled account is left at the form, so the refusal can be seen. */
function signInAs(userId) {
  const checker = SEED.checkers.find((c) => c.userId === userId);
  if (!checker) return;
  if (checker.isActive) {
    S.session = { userId: checker.userId, name: checker.name };
    return reset('eventPage');
  }
  reset('signIn');
  $('#phone').value = checker.phone;
  $('#password').focus();
}

/* ---------- simulations: the panel's switches and one-off events ---------- */
const target = () => {
  const info = ongoing();
  return info ? { info, key: KEY(info.eventLongId, info.ticketCheckerGateId) } : {};
};
const SIM = {
  loggedIn: {
    label: 'Logged in',
    on: () => !!S.session,
    run: () => {
      if (S.session) {
        S.session = null; S.eventListCache = null; S.currentEvent = null; S.qrTable = {};
        return reset('signIn');
      }
      S.session = { userId: KARIM.userId, name: KARIM.name };
      reset('eventPage');
    },
  },
  downloaded: {
    label: 'Tickets downloaded',
    on: () => !!S.currentEvent && Object.keys(S.qrTable).length > 0,
    run: async () => {
      if (SIM.downloaded.on()) {
        S.currentEvent = null; S.qrTable = {};
        return current().name === 'eventPage' ? SCREENS.eventPage.acts.reenter() : reset('eventPage');
      }
      await jump('eventPage');
      try { await ensureDownloaded(); } catch (e) { /* loadData already said why */ }
    },
  },
  net: {
    label: 'Network online',
    on: () => S.online,
    run: () => { S.online = !S.online; },
  },
  version: {
    label: 'New version in store',
    on: () => API.remote.buildNumber > APP.buildNumber,
    run: () => {
      API.remote = SIM.version.on() ? freshServer().remote : { ...freshServer().remote, version: '1.0.6', buildNumber: 48 };
      snack('Checked when the app starts or signs in');
    },
  },
  downloadOff: {
    label: 'Admin: download off',
    on: () => { const { info } = target(); return !!info && !info.isDownloadEnabled; },
    run: () => {
      const { info } = target();
      if (!info) return snack('Karim has no ongoing event');
      setDownload(KARIM.userId, info.eventLongId, !info.isDownloadEnabled);
    },
  },
  unassign: {
    label: 'Admin takes Karim off the gate',
    run: () => {
      const { info } = target();
      if (!info) return snack('Karim has no ongoing event');
      unassign(KARIM.userId, info.eventLongId);
      snack(`Taken off "${info.eventName}". The next sync sends the checker back to the event list`);
    },
  },
  elsewhere: {
    label: 'Another device checks a ticket',
    run: () => {
      const { key } = target();
      const ticket = key && gateTickets(key).find((t) => t.k === 'Online' && t.s === 'Generated' && !S.qrTable[t.n]?.count);
      if (!ticket) return snack('Karim has no ongoing event');
      scanElsewhere(key, ticket.n);
      snack(`${ticket.n} was checked at another device. Sync, and the scanner refuses it`);
    },
  },
  sold: {
    label: 'A new ticket is sold',
    run: () => {
      const { key } = target();
      const ticket = key && sellTicket(key);
      if (!ticket) return snack('Karim has no ongoing event');
      snack(`${ticket.n} was sold. Until the next sync the scanner calls it "another event"`);
    },
  },
  reset: {
    label: 'Reset demo',
    run: () => { S = freshState(); resetServer(); reset('splash'); },
  },
};

const LIVE_ROWS = [['user', 'Signed in'], ['event', 'Ongoing event'], ['gate', 'Gate'], ['device', 'On device'], ['pending', 'Sync'], ['sync', 'Auto-sync'], ['store', 'Store version']];
function liveState() {
  const { info, key } = target();
  const gate = key && API.gates.find((g) => KEY(g.eventLongId, g.gateId) === key);
  const rows = Object.values(S.qrTable);
  return {
    user: S.session?.name ?? '—',
    event: info?.eventName ?? 'none',
    gate: gate ? `${gate.gateName}${gate.download ? '' : ' · download off'}` : 'none',
    device: rows.length ? `${rows.length} tickets` : 'empty',
    pending: `${rows.filter((r) => !r.isSynced).length} unsynced`,
    sync: Q?.timer ? `in ${Q.left}s` : '—',
    store: `${API.remote.version} (${API.remote.buildNumber})`,
  };
}

function renderPanel() {
  const sim = (key) => { const s = SIM[key]; return `<button data-sim="${key}" class="${s.on?.() ? 'on' : ''}">${s.label}</button>`; };
  const live = liveState();
  $('#panel').innerHTML = `<h1>GoBCB Checker App</h1><p>Clickable HTML emulator of the Ticket Checker app (Flutter). Every call goes to a fake backend inside the page.</p>
    <h2>Demo credentials</h2><dl><dt>Checker</dt><dd>Karim</dd><dt>Phone</dt><dd>${DEMO.phone}</dd><dt>Password</dt><dd>${esc(DEMO.password)}</dd></dl>
    <h2>Sign in as</h2><select id="checker" aria-label="Sign in as"><option value="">Any seeded checker…</option>${SEED.checkers.map((c) =>
      `<option value="${c.userId}">${esc(c.name)} · ${c.phone}${c.isActive ? '' : ' (disabled)'}</option>`).join('')}</select>
    <h2>Device</h2><select id="deviceSize" aria-label="Device size">${Object.keys(DEVICES).map((d) => `<option${d === device ? ' selected' : ''}>${d}</option>`).join('')}</select>
    <h2>User state</h2><div class="group">${sim('loggedIn')}${sim('downloaded')}</div>
    <h2>Server simulation</h2><div class="group">${['net', 'version', 'downloadOff', 'unassign', 'elsewhere', 'sold'].map(sim).join('')}${sim('reset')}</div>
    ${SCREEN_LIST.map(([group, items]) => `<h2>${group}</h2><div class="group">${items.map(([name, label]) =>
      `<button data-jump="${name}" class="${current()?.name === name ? 'on' : ''}">${label}</button>`).join('')}</div>`).join('')}
    <h2>Now</h2><dl>${LIVE_ROWS.map(([k, label]) => `<dt>${label}</dt><dd data-live="${k}">${esc(live[k])}</dd>`).join('')}</dl>`;
}

let device = Object.keys(DEVICES)[0];
function fit() {
  const [w, h] = DEVICES[device];
  const el = $('#device');
  el.style.setProperty('--w', w);
  el.style.setProperty('--h', h);
  el.style.setProperty('--scale', Math.min(1, (innerHeight - 24) / (h + 24)).toFixed(3));
}

function ripple(target, e) {
  if (!target.matches('.pbtn, .tbtn, .icon-btn, .mi, .fab, .event-card.tappable, .opt, .xhead')) return;
  const r = target.getBoundingClientRect();
  const scale = r.width / target.offsetWidth || 1;
  const size = Math.max(target.offsetWidth, target.offsetHeight) * 2;
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.cssText = `width:${size}px;height:${size}px;left:${(e.clientX - r.left) / scale - size / 2}px;top:${(e.clientY - r.top) / scale - size / 2}px`;
  target.append(dot);
  setTimeout(() => dot.remove(), 450);
}

/** data-act="name:arg" -> the current screen's action, else a global one. */
function act(value, el) {
  const colon = value.indexOf(':');
  const name = colon < 0 ? value : value.slice(0, colon);
  const run = SCREENS[current()?.name].acts?.[name] ?? ACTS[name];
  if (!run) return console.warn(`no action "${value}"`);
  run(colon < 0 ? undefined : value.slice(colon + 1), el);
}
function onInput(e) {
  const el = e.target.closest('[data-input]');
  if (!el) return;
  el.closest('.field')?.classList.toggle('has-value', !!el.value);
  SCREENS[current().name].input?.(el.dataset.input, el.value, el);
}

/* ---------- the native camera (flutter_barcode_scanner) ---------- */
const where = (t) => `${t.b}${t.seat ? ` · ${t.seat}` : ''}`;
/** Tickets a holder may show at a gate, with what each should lead to. */
function fixtures(eventLongId, gateId) {
  const key = KEY(eventLongId, gateId);
  const gate = API.gates.find((g) => KEY(g.eventLongId, g.gateId) === key) ?? SEED.assignments[0];
  const start = gate.startDateTime ?? eventOf(gate.eventLongId)?.start;
  const mine = gateTickets(KEY(gate.eventLongId, gate.gateId));
  const free = (t) => !S.qrTable[t.n]?.count;
  const used = new Set();
  // a ticket not checked yet, so the demo gets the first scan of it
  const take = (test) => mine.find((t) => !used.has(t.n) && free(t) && test(t)) ?? mine.find((t) => !used.has(t.n) && test(t));
  const other = (test) => SEED.tickets.find((t) => !t.set && test(t));
  const cards = [];
  const add = (ticket, note, opts) => cards.push({ title: ticket.n, note, text: ticketQr(ticketFields(ticket, start), opts) });

  const user = take((t) => t.k === 'Online' && t.s === 'Generated');
  if (user) add(user, user.name ? `User sale · ${user.name}` : 'User sale');
  const complimentary = take((t) => t.k === 'Complimentary');
  if (complimentary) add(complimentary, `Complimentary · bought offline${complimentary.seat ? ` · ${complimentary.seat}` : ''}`);
  const partner = take((t) => t.k === 'Partner');
  if (partner) add(partner, `Partner sale · bought offline${partner.seat ? ` · ${partner.seat}` : ''}`);
  const more = take((t) => t.k === 'Online');
  if (more) add(more, more.name ? `User sale · ${more.name}` : 'User sale');
  for (const t of (API.extra[KEY(gate.eventLongId, gate.gateId)] ?? []).slice(-2)) add(t, `Sold after the download · ${where(t)}`);
  // the last ticket this device checked, and one another device checked (known from the last sync): both are refused
  const again = mine.find((t) => t.n === Object.keys(Q?.scanned ?? {}).pop());
  if (again) add(again, 'Checked at this device before');
  const elsewhere = mine.find((t) => S.qrTable[t.n]?.count > 0 && !S.qrTable[t.n].isScannedFromOurApp);
  if (elsewhere) add(elsewhere, 'Checked at another device');
  const otherGate = other((t) => t.e === gate.eventLongId && t.k === 'Online');
  if (otherGate) add(otherGate, `Another gate: ${SEED.places[otherGate.l][0]}`);
  const otherEvent = other((t) => t.e !== gate.eventLongId && eventOf(t.e)?.published);
  if (otherEvent) add(otherEvent, `Another event: ${eventOf(otherEvent.e).name}`);
  if (user) add(user, 'A forged copy: the signature does not verify', { forged: true });
  cards.push({ title: 'Not a ticket', note: 'Any other QR code', text: 'https://gobcb.example.com/winter-offer' });
  return cards;
}
const drawQr = (canvas, text) => {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount(), px = 3;
  canvas.width = canvas.height = n * px;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, n * px, n * px);
  ctx.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(c * px, r * px, px, px);
};
/** FlutterBarcodeScanner.scanBarcode: the native screen over the app. It answers with the code, or '-1' when cancelled. */
function openCamera() {
  return new Promise((resolve) => {
    const cards = fixtures(Q?.eventLongId, Q?.ticketCheckerGateId);
    const el = $('#camera');
    const finish = (text) => { CAMERA = null; el.hidden = true; el.innerHTML = ''; el.classList.remove('torch'); resolve(text); };
    CAMERA = { cancel: () => finish('-1') };
    el.innerHTML = `<div class="cam-top">Ticket Checker is using the camera</div>
      <button type="button" class="cam-torch" data-torch aria-label="Flash" title="Flash">${icon('flashOff')}</button>
      <div class="viewfinder"><i></i></div>
      <p class="cam-hint">What the camera sees — tap a ticket to scan it</p>
      <div class="cam-tickets">${cards.map((c, i) => `<div class="cam-card" role="button" data-qr="${i}"><canvas aria-hidden="true"></canvas><b>${esc(c.title)}</b><span>${esc(c.note)}</span></div>`).join('')}</div>
      <button type="button" class="cam-cancel" data-cancel>Cancel</button>`;
    el.onclick = (e) => {
      const card = e.target.closest('[data-qr]');
      if (card) return finish(cards[+card.dataset.qr].text);
      if (e.target.closest('[data-cancel]')) return finish('-1');
      const torch = e.target.closest('[data-torch]');
      if (torch) $('path', torch).setAttribute('d', ICONS[el.classList.toggle('torch') ? 'flashOn' : 'flashOff']);
    };
    el.hidden = false;
    el.querySelectorAll('[data-qr]').forEach((card) => drawQr($('canvas', card), cards[+card.dataset.qr].text));
  });
}

function boot() {
  const phone = $('#app');
  phone.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    ripple(el, e);
    act(el.dataset.act, el);
    renderPanel();
  });
  phone.addEventListener('input', onInput);
  phone.addEventListener('submit', (e) => { e.preventDefault(); act(e.target.dataset.submit, e.target); });
  // Android's back button: the scanner, then a dialog, then the screen decides; Home leaves the app, so it starts again
  $('#hw-back').onclick = () => { back(); renderPanel(); };
  $('#hw-home').onclick = () => { reset('splash'); renderPanel(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { back(); renderPanel(); } });

  $('#panel').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.jump) await jump(b.dataset.jump);
      else if (b.dataset.sim) await SIM[b.dataset.sim].run();
    } catch (err) { console.error(err); snack(String(err)); }
    renderPanel();
  });
  $('#panel').addEventListener('change', (e) => {
    if (e.target.id === 'deviceSize') { device = e.target.value; fit(); }
    if (e.target.id === 'checker') { signInAs(e.target.value); renderPanel(); }
  });

  window.onNavigate = renderPanel;
  addEventListener('resize', fit);
  const clock = () => { const d = new Date(); $('#clock').textContent = `${d.getHours() % 12 || 12}:${pad2(d.getMinutes())}`; };
  clock();
  setInterval(clock, 15000);
  setInterval(() => {
    const live = liveState();
    document.querySelectorAll('#panel [data-live]').forEach((el) => { el.textContent = live[el.dataset.live] ?? '—'; });
  }, 500);
  fit();
  // ?screen=qrPage opens a screen directly, handy for sharing links and screenshots
  const wanted = new URLSearchParams(location.search).get('screen');
  if (wanted && SCREENS[wanted]) jump(wanted).catch((e) => console.error(e));
  else reset('splash');
}
boot();
