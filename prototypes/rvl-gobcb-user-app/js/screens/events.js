// feature/home, event_list, event_details, ticket_pricing, gallery
const NAV = [['home', 'navigation_item__home'], ['my_tickets', 'navigation_item__my_tickets'], ['ticket_pricing', 'navigation_item__ticket_pricing'], ['gallery', 'gallery'], ['profile', 'navigation_item__profile']];

SCREENS.home = {
  render: () => {
    const tabs = [eventList, bookingList, pricingTab, galleryTab, profileTab];
    const logo = [0, 2, 3].includes(S.tab) ? '<header class="appbar logo"><img src="assets/bcb_icon.png" alt="BCB"></header>' : '';
    return `${logo}${tabs[S.tab]()}<nav class="navbar">${NAV.map(([ic, key], i) =>
      `<button data-act="tab:${i}" class="${i === S.tab ? 'on' : ''}"><span class="pill">${SVG[ic]}</span>${esc(t(key))}</button>`).join('')}</nav>`;
  },
  mount: (el) => startCarousels(el),
};

/* ---------- carousel (3s auto advance) ---------- */
function carousel(slides, height, extra = '') {
  return `<div class="carousel" style="height:${height}px;${extra}"><div class="track">${slides.map(([img, title, text]) =>
    `<div class="slide"><img src="assets/${img}" alt="">${title ? `<div class="caption"><h2 class="t-head">${esc(title)}</h2><p>${esc(text)}</p></div>` : ''}</div>`).join('')}</div>
    <div class="dots">${slides.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div></div>`;
}
function startCarousels(root) {
  root.querySelectorAll('.carousel').forEach((c) => {
    const track = $('.track', c);
    const index = () => Math.round(track.scrollLeft / (track.clientWidth || 1));
    track.addEventListener('scroll', () => c.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i === index())));
    const timer = setInterval(() => {
      if (!c.isConnected) return clearInterval(timer);
      track.scrollTo({ left: ((index() + 1) % track.children.length) * track.clientWidth, behavior: 'smooth' });
    }, 3000);
  });
}

/* ---------- event list ---------- */
const emptyFilter = () => ({ types: [], teams: [], venues: [], date: '' });
let filter = emptyFilter();
let program = 'All';
let newestFirst = false;
const filterActive = (f) => f.types.length || f.teams.length || f.venues.length || f.date;
const isoDay = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const teamNames = () => [...new Set(EVENTS.flatMap((e) => e.subEvents.flatMap((s) => [s.team1Name, s.team2Name]).filter(Boolean)))].sort();
const venueNames = () => [...new Set(EVENTS.map((e) => e.location.venueLocation))].sort();

function visibleEvents() {
  return EVENTS.filter((e) =>
    (program === 'All' || (program === 'BPL') === e.subEvents.some((s) => s.eventType === 'sport'))
    && (!filter.types.length || e.subEvents.some((s) => filter.types.includes(s.eventType)))
    && (!filter.teams.length || e.subEvents.some((s) => filter.teams.includes(s.team1Name) || filter.teams.includes(s.team2Name)))
    && (!filter.venues.length || filter.venues.includes(e.location.venueLocation))
    && (!filter.date || isoDay(e.startTime) === filter.date))
    .sort((a, b) => (newestFirst ? b.startTime - a.startTime : a.startTime - b.startTime));
}
const availabilityKey = { available: ['available_now', 'available_icon'], limited: ['limited_availability', 'limited_icon'], soldOut: ['sold_out', 'sold_out_icon'] };

function teamsRow(s) {
  const side = (name, logo) => `<div><img src="assets/${logo}" alt="">${esc(name.split(' ').join('\n'))}</div>`;
  return `<div class="teams">${side(s.team1Name, s.team1Logo)}<span class="t-large">${esc(t('verses'))}</span>${side(s.team2Name, s.team2Logo)}</div>`;
}
function eventCard(e) {
  const [label, ic] = availabilityKey[e.availability];
  const more = e.subEvents.length > 2 ? `<span class="chip t-xs" style="background:#e0e0e0;border-radius:16px;padding:4px 8px">+${e.subEvents.length - 2} more Events</span>` : '';
  return `<button class="card event-card" data-act="openEvent:${e.id}">
    <div class="cover"><img src="assets/${e.img}" alt=""><span class="frost">${SVG[ic]}${esc(t(label))}</span>
      <div class="price-tag">${esc(t('starts_from'))}<div class="t-med">${money(e.price)}</div></div></div>
    <div class="pad col">
      <div class="row between g8"><h3 class="t-18">${esc(e.eventName)}</h3>${more}</div>
      <div class="dash" style="margin-top:12px"></div>
      ${e.subEvents.slice(0, 2).map((s) => `<div style="margin-top:10px">${s.eventType === 'sport' ? teamsRow(s) : `<p>${esc(t('concert'))}</p><p class="t-med" style="margin-top:4px">${esc(s.title)}</p>`}<div class="dash" style="margin-top:16px"></div></div>`).join('')}
      <p style="margin-top:16px">${esc(t('venues'))}</p><p class="t-med">${esc(e.location.venueLocation)}</p><p class="t-med">${esc(e.location.district)}</p>
      <p style="margin-top:16px">${esc(t('date_time'))}</p><p class="t-med" style="margin-top:2px">${fmtDayDate(e.startTime)} ${fmtTime(e.startTime)}</p>
    </div></button>`;
}

function eventList() {
  const events = visibleEvents();
  const advert = `<img src="assets/event_banner.png" alt="Advertisement" style="height:180px;width:100%;object-fit:fill">`;
  const cards = events.map(eventCard);
  if (events.length) cards.splice(events.length === 1 ? 1 : Math.floor(events.length / 2), 0, advert);
  else cards.push(`<p class="center" style="padding:28px 0;font-size:16px">${esc(t('event_list_no_upcoming_events'))}</p>`, advert);
  const incomplete = S.loggedIn && !S.profileComplete ? `<div class="row g12" style="margin:0 16px 16px;padding:12px;border-radius:12px;background:var(--warn-bg);color:var(--warn);align-items:flex-start">
      <span style="color:#ffab40">${icon('warning')}</span><p><b class="t-med">${esc(t('profile_update_warning_message_title'))}</b><br><span class="t-xs">${esc(t('profile_update_warning_message_body'))}</span></p></div>` : '';
  return scroll(`
    <div class="ticker"><span>Gates open 2 hours before the first match &nbsp;&nbsp;||&nbsp;&nbsp; Carry your NID or Passport with your e-ticket</span></div>
    ${carousel([['event_banner.png'], ['carousel_content.png', 'BPL T20', 'Tickets are on sale now'], ['concert.png']], 117)}
    <div style="height:16px"></div>${incomplete}
    <div class="col" style="padding:10px 20px">
      <button class="dropdown" data-act="programMenu"><span class="${program === 'All' ? 'muted' : ''}">${esc(program === 'All' ? t('event_list_select_program') : program)}</span>${icon('down')}</button>
      <div class="row between" style="margin:20px 0 8px">
        <h2 class="t-large b grow">${esc(t('available_and_upcoming_events'))}</h2>
        <button class="icon-btn" data-act="pricingSheet" aria-label="${esc(t('event_pricing'))}" style="width:40px"><span style="width:22px;height:22px;display:flex">${SVG.taka}</span></button>
        <button class="icon-btn" data-act="filterSheet" aria-label="${esc(t('filters'))}" style="width:40px">${icon('filter')}${filterActive(filter) ? '<span class="badge-dot"></span>' : ''}</button>
        <button class="icon-btn" data-act="sortMenu" aria-label="Sort" style="width:40px">${SVG.sort_icon}</button>
      </div>
      <div class="col g16">${cards.join('')}</div>
    </div>
    <div class="col g16" style="padding:16px 0">
      <div><h2 class="t-large b" style="padding-left:24px;margin-bottom:15px">${esc(t('sponsor'))}</h2>
        <div class="sponsor-box">${['dutch_bangla_bank', 'modumati_bank', 'ticket-partner', 'cricket_board_logo'].map((s) => `<button data-act="sponsor:${s}" aria-label="${s.replace(/[_-]/g, ' ')}"><img src="assets/${s}.png" alt=""></button>`).join('')}</div></div>
      <div><h2 class="t-large b" style="padding-left:24px;margin-bottom:15px">${esc(t('graffiti'))}</h2>
        ${carousel([['carousel_content.png'], ['sports.png'], ['concert.png']], 180, 'margin:0 24px;border-radius:15px')}</div>
    </div>`);
}
ACTS.openEvent = (id) => go('event', { id });
ACTS.sponsor = (name) => dialog(`<img src="assets/${name}.png" alt="" style="margin:0 auto 16px"><div style="text-align:right"><button class="link" data-act="close" style="color:var(--error)">${esc(t('close'))}</button></div>`);
ACTS.programMenu = (_, el) => menu(el, ['All', 'BPL', 'Concerts'].map((p) => `<button data-act="program:${p}">${esc(p === 'All' ? t('all_events') : p)}</button>`).join(''));
ACTS.program = (p) => { program = p; closeOverlays(); refresh(); };
ACTS.sortMenu = (_, el) => menu(el, `<button data-act="sort:1">${esc(t('sortNewestFirst'))}</button><button data-act="sort:0">${esc(t('sortOldestFirst'))}</button>`);
ACTS.sort = (v) => { newestFirst = v === '1'; closeOverlays(); refresh(); };

const priceTable = (p) => `<div class="card price-table"><div style="padding:12px 16px"><h3 class="t-18">${esc(p.eventName)}</h3><p class="t2" style="font-weight:600;margin:8px 0 6px">${esc(p.venueName)}</p></div>
  <div class="line head"><span>${esc(t('gallery_name'))}</span><span></span><span>${esc(t('price'))}</span></div>
  ${p.rows.map(([name, price]) => `<div class="line"><span>${esc(name)}</span><span>:</span><span>৳ ${price.toLocaleString('en-US')}</span></div>`).join('')}</div>`;
ACTS.pricingSheet = () => {
  const el = sheet(`<div class="row between" style="padding:16px 16px 0"><h2 class="t-large b">${esc(t('event_pricing'))}</h2>${iconBtn('close', 'close', t('close'))}</div>
    <div class="hr"></div><div class="col g12" style="padding:12px 0">${PRICING.map(priceTable).join('')}</div>`);
  el.firstElementChild.style.height = '65%';
};

let draft = emptyFilter();
function filterBody() {
  const active = filterActive(draft);
  const check = (group, value, label) => `<label class="check" style="padding:8px 0;align-items:center"><input type="checkbox" data-input="f" data-group="${group}" value="${esc(value)}"${draft[group].includes(value) ? ' checked' : ''}>${esc(label)}</label>`;
  const heading = (key) => `<h3 style="font-size:16px;margin:8px 0">${esc(t(key))}</h3>`;
  return `<div class="row between" style="padding:16px 16px 0"><h2 class="t-large b">${esc(t('filters'))}</h2>${iconBtn('close', 'close', t('close'))}</div><div class="hr"></div>
    <div class="pad">${heading('event_category')}<div class="row g24">${check('types', 'sport', 'Sport')}${check('types', 'concert', 'Concert')}</div>
      ${heading('event_date')}<div class="row between" style="border:1px solid var(--grey);border-radius:8px;padding:4px 12px 4px 16px"><span class="${draft.date ? '' : 'muted'}">${draft.date ? '' : esc(t('select_date'))}</span><input type="date" data-input="f" data-group="date" value="${draft.date}" min="${isoDay(new Date())}" style="border:0;background:none;padding:10px 0"></div>
      ${draft.types.includes('sport') ? heading('teams') + teamNames().map((n) => check('teams', n, n)).join('') : ''}
      ${heading('venues')}${venueNames().map((n) => check('venues', n, n)).join('')}</div>
    <div class="row g8 pad sticky-actions"><button class="btn-outline grow compact" data-act="filterClear"${active ? '' : ' disabled'} style="color:#000">${icon('clearAll')}${esc(t('clear'))}</button>
      <button class="btn grow compact" data-act="filterApply"${active ? '' : ' disabled'}>${esc(t('apply'))}</button></div>`;
}
ACTS.filterSheet = () => {
  draft = structuredClone(filter);
  sheet(filterBody(), false);
};
/** Checkbox/date changes inside the filter sheet. */
function filterInput(el) {
  const { group } = el.dataset;
  if (group === 'date') draft.date = el.value;
  else draft[group] = el.checked ? [...draft[group], el.value] : draft[group].filter((v) => v !== el.value);
  if (!draft.types.includes('sport')) draft.teams = [];
  el.closest('.sheet').innerHTML = filterBody();
}
ACTS.filterApply = () => { filter = draft; closeOverlays(); refresh(); };
ACTS.filterClear = () => { filter = emptyFilter(); closeOverlays(); refresh(); };

/* ---------- event details ---------- */
const eventById = (id) => EVENTS.find((e) => e.id === id) ?? EVENTS[0];
const durationText = (mins) => `${t('duration')}: ${mins >= 60 ? ` ${Math.floor(mins / 60)} Hours` : ''}${mins % 60 ? ` ${mins % 60} Mins` : ''}`;
const iconLine = (ic, text) => `<div class="icon-line">${icon(ic)}<span class="grow">${esc(text)}</span></div>`;
function subEventCard(s) {
  const column = (label, value) => `<div class="center"><p class="muted" style="font-weight:500">${esc(label)}</p><p class="t-med">${esc(value)}</p></div>`;
  return `<div class="card"><img src="assets/${s.imgUrl}" alt="" style="height:160px;width:100%;object-fit:cover">
    <div style="padding:20px 16px 12px">${s.eventType === 'sport' ? teamsRow(s) : `<h3 class="t-med">${esc(s.title)}</h3>`}
      <div style="border-top:1px dashed #9e9e9e;margin:16px 0"></div>
      <div class="row between">${column(t('event_type'), s.eventType[0].toUpperCase() + s.eventType.slice(1))}${column(t('start_time'), fmtTime(s.startTime))}${column(t('end_time'), fmtTime(s.endTime))}</div></div></div>`;
}
SCREENS.event = {
  render: ({ id }) => {
    const e = eventById(id);
    return appbar(e.eventName) + scroll(`<img src="assets/${e.img}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover">
      <div class="col pad-20 g12"><h2 class="t-med" style="font-weight:600">${esc(e.eventName)}</h2>
        ${iconLine('calendar', `${fmtDayDate(e.startTime)} ${fmtTime(e.startTime)}`)}${iconLine('clock', durationText(e.duration))}${iconLine('map', e.location.district)}${iconLine('pin', e.location.venueLocation)}
        <div style="margin-top:8px"><p>${esc(t('starts_from'))}</p><p class="t-large b">৳ ${e.price.toFixed(2)}</p></div>
        <button class="btn block compact" data-act="buy:${e.id}"${e.availability === 'soldOut' ? ' disabled' : ''} style="padding-block:13px">${SVG.buy_icon}${esc(t('buy_tickets_now'))}</button>
      </div>
      <div style="padding:10px 16px"><h2 class="t-large b" style="margin-bottom:20px">${esc(t('event_segments'))} (${e.subEvents.length})</h2><div class="col g20">${e.subEvents.map(subEventCard).join('')}</div></div>`);
  },
};
ACTS.buy = (id) => {
  if (!S.loggedIn) return go('login');
  if (!S.profileComplete) {
    return sheet(`<div class="pad-24 center"><div class="circle">${icon('account')}</div>
      <h2 class="t-large b" style="margin-top:8px">${esc(t('profile_update_warning_message_title'))}</h2>
      <p class="t-xs t2 b" style="margin:16px 0 24px">${esc(t('profile_update_warning_message_body'))}</p>${btn(t('update_profile'), 'updateProfile')}</div>`);
  }
  startBooking(id);
};
ACTS.updateProfile = () => goHome(4);

/* ---------- pricing and gallery tabs ---------- */
let pricingProgram = PRICING[0].eventName;
function pricingTab() {
  return scroll(`<div class="pad"><h2 class="center" style="font-size:24px;line-height:32px;font-weight:600;margin-bottom:24px">${esc(t('ticket_pricing_information'))}</h2>
    <button class="dropdown" data-act="pricingMenu">${esc(pricingProgram)}${icon('down')}</button>
    <div style="margin-top:24px">${PRICING.filter((p) => p.eventName === pricingProgram).map(priceTable).join('')}</div></div>`);
}
ACTS.pricingMenu = (_, el) => menu(el, PRICING.map((p, i) => `<button data-act="pricing:${i}">${esc(p.eventName)}</button>`).join(''));
ACTS.pricing = (i) => { pricingProgram = PRICING[+i].eventName; closeOverlays(); refresh(); };

function galleryTab() {
  const sections = [['BPL 2025 Highlights', ['carousel_content.png', 'sports.png', 'event_banner.png']], ['Concert Nights', ['concert.png']]];
  return scroll(`<div style="padding:18px 20px 0">${sections.map(([title, imgs]) => `<h2 class="t-large b">${esc(title)}</h2>
    <div class="col g16" style="padding:16px 0">${imgs.map((i) => `<img src="assets/${i}" alt="${esc(title)}" style="width:100%;border-radius:12px">`).join('')}</div>`).join('')}</div>`);
}
