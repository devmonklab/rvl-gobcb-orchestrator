// feature/event_page
let EV = freshEvents();
function freshEvents() {
  return { list: [], first: null, saved: null, dbEmpty: true, showDownload: true, user: null, refreshing: false, ready: null };
}

/** EventPageViewModel._initData */
async function initEvents() {
  await getEvents();
  EV.dbEmpty = !Object.keys(S.qrTable).length;
  EV.saved = S.currentEvent;
  EV.user = S.session;
  EV.showDownload = downloadShown();
  refresh();
}
async function getEvents() {
  try {
    // The saved copy fills the list at once; the server's answer replaces it.
    const list = await loadData(() => API.getEvents((cached) => { EV.first = cached[0]; EV.list = cached; refresh(); }));
    EV.first = list.length ? list[0] : null;
    EV.list = list;
  } catch (e) {
    snack(String(e)); // FixedUiText(e.toString())
  }
}
/** EventPageViewModel._getDownloadStatus */
function downloadShown() {
  if (!EV.saved) return true;
  if (EV.saved.eventId !== EV.first?.eventId || EV.saved.ticketCheckerGateId !== EV.first?.ticketCheckerGateId) return true;
  return EV.dbEmpty;
}

/** EventListTile */
function tile(event, first) {
  if (!event) return `<div class="center t-body">No Ongoing Event</div>`;
  const trailing = !first || !event.canDownload ? '' : EV.showDownload ? iconBtn('download', 'download', 'Download tickets') : `<span class="icon-btn done">${icon('check')}</span>`;
  return `<div class="event-card${first ? ' tappable' : ''}"${first ? ' data-act="openScanner"' : ''}>
    <span class="thumb"><img src="${event.imgUrl}" alt=""></span>
    <span class="etext"><span class="etitle">${esc(event.eventName)}</span><span class="esub">Gate: ${esc(event.entryGate)}<br>${fmtDate(event.dateTime)}</span></span>${trailing}</div>`;
}
const upcoming = () => EV.list.length < 2 ? `<div class="center t-body">No events available</div>` : EV.list.slice(1).map((e) => tile(e, false)).join('');

SCREENS.eventPage = {
  render: () => appbar('Event List', iconBtn('more', 'menu', 'More options'), false) + `<div class="body">
    ${EV.refreshing ? '<div class="refresh-hint"><span class="ring lg"></span></div>' : ''}
    <div class="elist"><h2 class="t-titlem">Ongoing Events</h2><div class="g15"></div>${tile(EV.first, true)}
    <div class="g24"></div><h2 class="t-titlem">Upcoming Events</h2><div class="g15"></div>${upcoming()}</div></div>`,
  enter: () => { EV = freshEvents(); EV.ready = initEvents(); },
  mount: (el) => pullRefresh($('.body', el)),
  acts: {
    // showMenu at RelativeRect(100, 100): the menu opens at a fixed spot, not under the icon
    menu: () => overlay(`<div class="menu" role="menu" style="left:100px;top:100px">
      <div class="mi head">Checker: ${esc(EV.user?.name ?? '')}</div>
      <button type="button" class="mi green" data-act="manualCheck">${icon('scanDoc')}Ticket Validation</button>
      <button type="button" class="mi red" data-act="logoutAsk">${icon('logout')}Logout</button></div>`, 'menu-scrim'),
    // a menu item closes the menu first (PopupMenuItem pops, then calls onTap)
    /** EventPageViewModel.onTapManualCheck */
    manualCheck: () => { closeOverlays(); go('manualCheck'); },
    openScanner: () => {
      if (EV.showDownload) return snack(t('please_download'));
      go('qrPage', { gateName: EV.first.entryGate, eventLongId: EV.first.eventLongId, ticketCheckerGateId: EV.first.ticketCheckerGateId });
    },
    /** EventPageViewModel.onTapDownloadButton */
    download: async () => {
      S.currentEvent = null; S.qrTable = {}; // _deletePreviousEventData
      let hash;
      try { hash = await loadData(() => API.syncTickets(S.session.userId, {})); } catch (e) { return; }
      mergeTickets(hash);
      snack(Object.keys(hash).length === 0 ? 'No tickets to download' : `Tickets downloaded: ${Object.keys(hash).length}`);
      S.currentEvent = EV.first; // _saveIntoDatabase
      await initEvents();
    },
    logoutAsk: () => { closeOverlays(); dialog(`<h2 class="t-titlel">Confirmation</h2><p class="t-body" style="margin-top:16px">Are you sure you want to Logout?</p>
      <div class="acts" style="margin-top:24px">${tbtn('Cancel', 'close')}${pbtn('Logout', 'logout', { cls: 'h20' })}</div>`); },
    /** EventPageViewModel.onTapLogOut */
    logout: async () => {
      let ok = false;
      try { ok = await loadData(() => API.signOut()); } catch (e) { return; }
      if (!ok) return snack(t('something_wrong'));
      S.session = null; S.currentEvent = null; S.eventListCache = null; S.qrTable = {}; // signOut clears preferences and the ticket table
      reset('signIn');
    },
    reenter: () => initEvents(),
  },
};
/** QrDao.batchInsertOrUpdateTickets: new tickets are added, known ones get the server's count. */
function mergeTickets(hash) {
  for (const [id, count] of Object.entries(hash)) S.qrTable[id] = { ...(S.qrTable[id] ?? { isScannedFromOurApp: false, isManual: false }), count, isSynced: true };
}

/** RefreshIndicator: scrolling down at the top of the list runs _initData again. */
function pullRefresh(body) {
  if (!body || body.dataset.pull) return;
  body.dataset.pull = '1';
  let pulled = 0;
  body.addEventListener('wheel', (e) => {
    if (body.scrollTop > 0 || e.deltaY <= 0) return void (pulled = 0);
    pulled += e.deltaY;
    if (pulled > 90) { pulled = 0; refreshEvents(); }
  }, { passive: true });
}
async function refreshEvents() {
  if (EV.refreshing) return;
  EV.refreshing = true; refresh();
  await initEvents();
  EV.refreshing = false; refresh();
}
