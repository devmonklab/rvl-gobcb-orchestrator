// feature/qr_page, feature/manual_entry, feature/manual_ticket_validation
let Q = null; // QrPageViewModel
let ME = { error: false, canSubmit: false }; // ManualEntryViewModel
let confirmBox = null; // the open offline-ticket confirmation

/** QrCheckState: the result dialog's text and icon; the tone picks the colours and the sound. */
const RESULT = {
  correctQr: { text: 'Valid QR', tone: 'green', icon: 'checkCircle' },
  incorrectQr: { text: 'Incorrect QR', tone: 'red', icon: 'error' },
  wrongEvent: { text: 'This QR is for another Event', tone: 'red', icon: 'eventBusy' },
  alreadyCheckedQr: { text: 'This QR is Already Checked', tone: 'orange', icon: 'warning' },
  validTicket: { text: 'Valid Ticket', tone: 'green', icon: 'checkCircle' },
  invalidTicket: { text: 'Invalid Ticket', tone: 'red', icon: 'error' },
  alreadyCheckedTicket: { text: 'Ticket is Already Checked', tone: 'orange', icon: 'warning' },
};
const wrongGate = (gate) => ({ text: `Wrong Gate. Your correct gate is '${gate}'`, tone: 'orange', icon: 'warning' });
// Colors.red.shade100, shade700 and the plain colour, and the same for green and orange
const TONE = { green: ['#c8e6c9', '#388e3c', '#4caf50'], red: ['#ffcdd2', '#d32f2f', '#f44336'], orange: ['#ffe0b2', '#f57c00', '#ff9800'] };

/** BaseAdaptiveUiState._showTicketQRStatusDialog */
function showResult(state, qrObjects, mode) {
  const [, fg, ic] = TONE[state.tone];
  const rows = qrObjects?.length ? `<div class="result-details"><h2 class="t-titlel">Ticket Details</h2>${qrObjects.map((o) =>
    `<div class="result-row"><span class="t-titlem">${esc(o.label)}</span><span>:</span><span class="val">${esc(o.value)}</span></div>`).join('')}</div>` : '';
  dialog(`<div class="result-body">${icon(state.icon, 'xl', ic)}<p class="t-titlem result-text" style="color:${fg}">${esc(state.text)}</p>${rows}</div>
    <div class="acts">${tbtn('Close', 'close')}${pbtn('Scan Again', `scanAgain:${mode}`, { cls: 'compact slim' })}</div>`, 'result', 'edge');
}
/** "Scan Again" closes the dialog and opens the scanner of the screen that showed it. */
ACTS.scanAgain = (mode) => { $('#overlays').lastElementChild?.remove(); return scanBarcode(mode); };

/** FlutterBarcodeScanner.scanBarcode: the native scanner answers with the code, or '-1' when cancelled. */
async function scanBarcode(mode) {
  const text = await openCamera(mode);
  if (text === '-1') return;
  if (mode === 'global') return checkGlobal(text);
  onQRCodeDetected(text);
}

/** QrPageViewModel._getTicketList: the rows of qr_table. */
function loadTicketList() {
  const list = S.qrTable;
  Q.all = { ...list };
  Q.total = Object.keys(list).length;
  Q.remaining = Object.values(list).filter((v) => v.count === 0).length;
  Q.scanned = Object.fromEntries(Object.entries(list).filter(([, v]) => v.isScannedFromOurApp));
}
/** QrPageViewModel._updateTicketStatus */
function updateTicketStatus(ticketId, isManual = false) {
  const ticket = Q.all[ticketId];
  if (!ticket) return;
  const updated = { count: ticket.count + 1, isSynced: false, isScannedFromOurApp: true, isManual };
  Q.scanned = { ...Q.scanned, [ticketId]: updated };
  S.qrTable[ticketId] = { ...updated }; // qrRepository.updateCheckedNumber
  Q.all[ticketId] = updated;
}

/** QrPageViewModel.onQRCodeDetected */
function onQRCodeDetected(text) {
  if (!Q) return;
  const creds = getQRObjects(text);
  try {
    getTicketStatus(creds, (state) => {
      if (!state) return;
      showResult(state, state === RESULT.correctQr ? creds.qrObjects : null, 'gate');
      if (state === RESULT.correctQr) Q.remaining--;
      playSound(state.tone === 'green');
      refresh();
    });
  } catch (e) {
    // The payload verifies but has no single Event ID, Entry Gate and Ticket ID: the app logs it and shows nothing.
    console.error(e);
  }
}
/** QrPageViewModel._getTicketStatus: the checks, in the app's order. */
function getTicketStatus(creds, receive) {
  if (!creds) return receive(RESULT.incorrectQr);
  const single = (label) => {
    const found = creds.qrObjects.filter((o) => o.label === label);
    if (found.length !== 1) throw new Error(`Bad state: Too ${found.length ? 'many' : 'few'} elements (${label})`);
    return found[0].value;
  };
  const eventId = single('Event ID'), entryGate = single('Entry Gate'), ticketId = single('Ticket ID');

  if (Q.eventLongId !== eventId) return receive(RESULT.wrongEvent);
  // The gate named here is the one on the ticket
  if (entryGate !== Q.gateName) return receive(wrongGate(entryGate));
  const ticket = Q.all[ticketId];
  if (!ticket) return receive(RESULT.wrongEvent);
  if (ticket.count > 0) return receive(RESULT.alreadyCheckedQr);

  if (creds.ticketCategory.status === 'offline') {
    return confirmOffline(creds.ticketCategory.status,
      () => { updateTicketStatus(ticketId); receive(RESULT.correctQr); },
      () => receive(null));
  }
  updateTicketStatus(ticketId);
  receive(RESULT.correctQr);
}
/** ConfirmationDialog: an offline ticket is counted once the holder shows a physical copy. */
function confirmOffline(ticketType, onConfirm, onCancel) {
  confirmBox = { onConfirm, onCancel };
  dialog(`<h2 class="t-titlel">Ticket Confirmation Needed</h2><p class="t-titlem ttype">Ticket Type: ${esc(ticketType)}</p>
    <p class="t-titlem sub">This ticket was purchased offline. Does the ticket credential include a physical ticket?</p>
    <div class="acts">${tbtn('No', 'denyOffline', 'outline')}${tbtn('Physical Copy Present', 'grantOffline', 'solid')}</div>`, 'confirm', 'wide');
}
const closeConfirm = () => { $('#overlays').lastElementChild?.remove(); const box = confirmBox; confirmBox = null; return box; };

/** QrPageViewModel._checkEventValidity: the first event on the list must still be this gate's event. */
async function checkEventValidity() {
  const first = (await loadData(() => API.getEvents(() => {})))[0]; // the saved copy is of no use here
  return !!first && first.eventLongId === Q.eventLongId && first.ticketCheckerGateId === Q.ticketCheckerGateId;
}
/** QrPageViewModel._syncData */
async function syncData() {
  if (!await checkEventValidity()) return reset('eventPage'); // navigateToScreen(isClearBackStack: true)
  const notSynced = Object.entries(Q.scanned).filter(([, v]) => !v.isSynced);
  const posted = Object.fromEntries(notSynced.map(([id, v]) => [id, v.isManual ? -1 : 1]));
  const hash = await loadData(() => API.syncTickets(S.session.userId, posted), { showLoading: false });
  mergeTickets(hash);
  Q.lastSync = new Date();
  for (const [id, v] of notSynced) Q.scanned[id] = { ...v, isSynced: true };
  loadTicketList();
  refresh();
}
/** QrPageViewModel._startTimer: every 90 seconds the scans not yet synced are posted. */
function startTimer() {
  clearInterval(Q.timer);
  Q.left = 90;
  Q.timer = setInterval(() => {
    if (Q.left > 0) return void Q.left--;
    clearInterval(Q.timer);
    syncData().catch(() => { /* the toast is already up; the timer simply starts over */ }).finally(() => { if (Q) startTimer(); });
  }, 1000);
}
/** QrPageViewModel._initData */
async function startQr(params) {
  Q = { ...params, all: {}, scanned: {}, total: 0, remaining: 0, lastSync: null, left: 90, timer: null };
  await loadData(() => loadTicketList());
  if (!Q) return; // left before the table was read
  startTimer();
  refresh();
}

/** QrCountBox */
const countBox = (title, name, value, color) => `<div class="count"><div class="cbox" style="--count:${color}"><span class="bubble"></span>
  <div class="ctitle">${icon('scan')}${title}</div><div class="cnum" data-counter="${name}" data-count="${value}">${value}</div></div></div>`;
/** QrListTile */
const scanTile = ([id, v]) => `<div class="scan-card"><span class="lead">${icon(v.isManual ? 'keyboardAlt' : 'qr')}</span><span class="tid">${esc(id)}</span>
  ${icon(v.isSynced ? 'checkCircle' : 'pending', v.isSynced ? 'ok' : 'pending')}</div>`;

SCREENS.qrPage = {
  render: () => {
    const q = Q ?? { total: 0, remaining: 0, scanned: {} }; // the page is first painted before its data loads
    const entries = Object.entries(q.scanned).reverse().slice(0, 100); // maxListItem
    const pending = Object.values(q.scanned).filter((v) => !v.isSynced).length;
    return appbar('Qr Scanner') + `<div class="body fit"><div class="qrpage">
      <div class="g10"></div>
      <div class="counts">${countBox('Total Tickets', 'total', q.total, 'var(--primary)')}${countBox('Remaining', 'remaining', q.remaining, 'var(--environment)')}</div>
      <div class="syncmeta"><span class="t-labelm" style="color:var(--${pending ? 'error' : 'environment'})">Pending Syncs: <span class="cmini" data-counter="pending" data-count="${pending}">${pending}</span></span></div>
      ${q.lastSync ? `<div class="syncmeta"><span class="t-labelm">Last Synced at: ${fmtTime(q.lastSync)}</span></div>` : ''}
      <div class="scanbar"><h2 class="t-titlem">Scanned Tickets</h2>${iconBtn('sync', 'syncNow', 'Sync')}</div>
      <div class="g10"></div>
      ${entries.length ? `<div class="scan-list">${entries.map(scanTile).join('')}</div>` : '<p class="center t-titlem">No data is here!</p>'}
      <div class="g100"></div>
    </div></div>
    <button type="button" class="fab keyboard" data-act="manualEntry" aria-label="Manual entry">${icon('keyboard')}</button>
    <button type="button" class="fab bottom green" data-act="scan" aria-label="Scan a QR code">${icon('camera')}</button>`;
  },
  enter: (el, params) => startQr(params),
  mount: (el) => animateCounts(el),
  leave: () => { clearInterval(Q?.timer); Q = null; },
  acts: {
    scan: () => scanBarcode('gate'),
    /** onTapManualEntryIcon */
    manualEntry: () => go('manualEntry', { onReceived: checkManualEntry }),
    /** onTapSyncButton */
    syncNow: async () => {
      try { await loadData(() => syncData()); } catch (e) { /* loadData already said why */ }
    },
    /** onTapBackButton: the event page loads afresh, then this page pops (the system back button does the same). */
    back: () => { clearInterval(Q.timer); pop(); SCREENS.eventPage.acts.reenter(); },
    // each button pops the dialog first
    grantOffline: () => closeConfirm()?.onConfirm(),
    denyOffline: () => closeConfirm()?.onCancel(),
  },
};

/** QrPageViewModel._checkManualEntry */
function checkManualEntry(ticketId) {
  if (!Q) return;
  const ticket = Q.all[ticketId];
  if (!ticket) {
    updateTicketStatus(ticketId, true);
    showResult(RESULT.invalidTicket, null, 'gate');
    playSound(false);
    return;
  }
  if (ticket.count > 0) {
    // If we know this ticket is already checked, we don't need to send it to backend
    showResult(RESULT.alreadyCheckedTicket, null, 'gate');
    playSound(false);
    return;
  }
  Q.remaining--;
  updateTicketStatus(ticketId, true);
  showResult(RESULT.validTicket, null, 'gate');
  playSound(true);
  refresh();
}

SCREENS.manualEntry = {
  enter: () => { ME = { error: false, canSubmit: false }; },
  render: () => appbar('Manual Entry') + `<div class="body"><form class="mentry" data-submit="submitTicket">
    <div class="g10"></div>
    <div class="field compact" data-field="ticketId"><div class="box"><input id="ticketId" data-input="ticketId" autocomplete="off" autocapitalize="characters" placeholder="Enter Ticket Id"><label for="ticketId">Enter Ticket Id</label></div></div>
    <div class="g25"></div>
    ${pbtn('Submit', 'submitTicket', { id: 'submit', cls: 'block', disabled: !ME.canSubmit })}
  </form></div>`,
  mount: (el) => $('#ticketId', el).focus(), // autofocus
  input: (id, v) => {
    // ManualEntryStates.validateTicketId
    const empty = v.trim() === '';
    setError('ticketId', empty ? "This field can't be empty!" : '');
    enable('submit', !empty);
  },
  acts: {
    /** ManualEntryViewModel.onClickSubmit: back first, then the typed id (upper cased, as typed) to the scanner page. */
    submitTicket: () => {
      const id = $('#ticketId', current().el).value.toUpperCase();
      const { onReceived } = current().params;
      pop();
      onReceived(id);
    },
  },
};

/** ManualTicketValidationViewModel.onQRCodeDetected: anything that verifies is shown in full; no gate check, nothing kept, no sound. */
function checkGlobal(text) {
  const creds = getQRObjects(text);
  showResult(creds ? RESULT.correctQr : RESULT.incorrectQr, creds?.qrObjects, 'global');
}
SCREENS.manualCheck = {
  render: () => appbar('Manual Ticket Checker') + '<div class="body"></div>' +
    `<button type="button" class="fab bottom green" data-act="scanGlobal" aria-label="Scan a QR code">${icon('camera')}</button>`,
  acts: { scanGlobal: () => scanBarcode('global') },
};
