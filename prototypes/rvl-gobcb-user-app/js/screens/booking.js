// feature/ticket_booking, seat_selection, payment
let draftBooking = newDraft(EVENTS[0].id);
function newDraft(eventId) {
  return { eventId, gallery: null, block: null, level: null, count: 0, seats: [], holders: [], promo: '', holderStep: false };
}
function startBooking(eventId) {
  draftBooking = newDraft(eventId);
  go('booking');
}

/** Same order of operations as TicketBookingViewModel.calculateTotalCost. */
function calculateCost({ price, count, discountPct = 0, discountFixed = 0, promoPct = 0, promoFixed = 0, promoOnDiscounted = false, scPct, vatPct, vatInclusive }) {
  const pricePerSeat = vatInclusive ? price - (price * vatPct) / (100 + vatPct) : price;
  const subTotal = pricePerSeat * count;
  const discount = (subTotal * discountPct) / 100 + discountFixed * count;
  const promo = (((promoOnDiscounted ? subTotal - discount : subTotal) * promoPct) / 100) + promoFixed * count;
  const serviceCharge = ((subTotal - discount - promo) * scPct) / 100;
  const beforeVat = subTotal - discount - promo + serviceCharge;
  const vat = (beforeVat * vatPct) / 100;
  return { pricePerSeat, subTotal, discount, promo, serviceCharge, vat, total: beforeVat + vat };
}
const currentCost = () => calculateCost({ price: draftBooking.level?.pricePerSeat ?? 0, count: draftBooking.count,
  ...offerArgs(draftBooking.gallery?.discount, 'discount'), ...offerArgs(promoOf(draftBooking), 'promo'), promoOnDiscounted: promoOf(draftBooking)?.discountAppliedTo === 2,
  ...chargesFor(draftBooking.eventId) });
const promoOf = (d) => (d.promo ? promoFor(d.promo, d.eventId, d.gallery?.id) : undefined);
const percentOf = (row) => (row?.discountType === 1 ? row.discountValue : undefined);

function stadium() {
  const key = draftBooking.level?.svgKey ?? draftBooking.gallery?.svgKey;
  const svg = venueSvg(draftBooking.eventId);
  if (!key) return svg;
  return svg.replace(/<path id="([^"]*)"([^>]*?)fill="#[0-9a-fA-F]{6}"/g,
    (match, id, mid) => (id.toLowerCase().includes(key.toLowerCase()) ? `<path id="${id}"${mid}fill="#50C878"` : match));
}

const picker = (kind, label, value, enabled) => `<button class="dropdown" data-act="pick:${kind}"${enabled ? '' : ' disabled'} style="width:48%">
  ${value !== '' ? `<span class="dlabel">${esc(label)}</span><span>${esc(value)}</span>` : `<span class="t-xs">${esc(label)}</span>`}${icon('down')}</button>`;
const seatBox = (seat, { cls = '', act = '', remove = '' } = {}) =>
  `<${act ? `button data-act="${act}"` : 'div'} class="seat ${cls}">${SVG.single_seat}${esc(seat)}${remove ? `<button class="remove" data-act="${remove}" aria-label="Remove ${esc(seat)}">${icon('close', 'xs')}</button>` : ''}</${act ? 'button' : 'div'}>`;
const costLine = (label, value, { pct, discount, cls = '' } = {}) =>
  `<div class="cost ${cls}" style="margin-bottom:8px"><span>${esc(label)}${pct ? ` (${pct}%)` : ''} :</span><span${discount ? ' style="color:red"' : ''}>${discount ? ' - ' : ''}${value}</span></div>`;

SCREENS.booking = {
  render: () => {
    const d = draftBooking;
    const e = eventById(d.eventId);
    const c = currentCost();
    const seatSection = !d.holderStep ? `<div class="pad-20 white">
        <h2 class="t-20">${esc(t('choose_your_preferred_seats'))}</h2><p style="margin:6px 0 24px">${esc(t('message_before_selecting_seat'))}</p>
        <div class="row between">${picker('gallery', t('select_gallery'), d.gallery?.name ?? '', true)}${picker('block', t('block'), d.block?.name ?? '', !!d.gallery)}</div>
        <div class="row between" style="margin-top:24px">${picker('level', `${t('level')}/${t('row')}`, d.level?.name ?? '', !!d.block)}${picker('count', t('number_of_tickets'), d.count || '', !!d.level)}</div></div>`
      : `<div class="pad-20 white"><h2 class="t-20">${esc(t('ticket_holder_name_title'))}</h2><p style="margin:8px 0 16px">${esc(t('ticket_holder_name_body'))}</p>
        ${d.holders.map((h, i) => `<h3 class="t-med" style="margin-bottom:16px">Ticket Holder ${i + 1}</h3>
          <div class="col g16" style="margin-bottom:24px">${field({ id: `hname${i}`, label: t('name'), value: h.name, cls: 'r8 compact' })}${field({ id: `hphone${i}`, label: t('phone_number'), type: 'tel', max: 11, counter: true, value: h.phone, cls: 'r8 compact' })}</div>`).join('')}</div>`;
    const assigned = d.seats.length ? `<div class="white" style="padding:8px 0 12px">
        <div class="row between" style="padding:0 20px"><h2 class="t-20">${esc(t('assignedSeats'))}</h2>
          <button class="btn-outline compact" data-act="go:selectSeats" style="padding:6px 10px;font-size:16px"><img src="assets/seat_button_icon.png" alt="" style="width:20px;height:20px">${esc(t('seats'))}</button></div>
        <div class="hscroll" style="margin-top:6px">${d.seats.map((s) => seatBox(s)).join('')}</div></div>` : '';
    return appbar(t('ticket_selection')) + scroll(`
      <div class="pad-20 white" style="box-shadow:0 1px 3px #0002">
        <h2 class="t-med">${esc(e.eventName)}</h2>
        <div style="margin:16px 0;max-height:80px;overflow-y:auto">${e.subEvents.map((s, i) => `<p>${i + 1}. <b>${esc(s.title)}</b></p>`).join('')}</div>
        <p style="color:#00000061;font-weight:300">${esc(t('date_time'))}</p><p>${fmtDayDate(e.startTime)} ${fmtTime(e.startTime)}</p>
        <p style="color:#00000061;font-weight:300;margin-top:8px">${esc(t('venues'))}</p><p>${esc(e.location.venueLocation)}</p></div>
      <div class="stadium">${stadium()}</div>
      ${seatSection}<div style="height:12px"></div>${assigned}
      <div class="pad-24 white col" style="margin-top:16px">
        <div class="promo" style="margin-bottom:24px"><input id="promo" placeholder="${esc(t('promo_code'))}" aria-label="${esc(t('promo_code'))}" value="${esc(d.promo)}"${d.promo ? ' readonly' : ''}>
          <button data-act="promo"${d.promo ? ' style="color:var(--error)"' : ''}>${esc(t(d.promo ? 'remove' : 'apply'))}</button></div>
        ${costLine(t('unit_price'), money(c.pricePerSeat))}${costLine(t('quantity'), `× ${d.count}`)}${costLine(t('sub_total'), money(c.subTotal))}
        <div style="height:16px"></div>
        ${c.discount ? costLine(t('discount'), money(c.discount), { pct: percentOf(d.gallery.discount), discount: true }) : ''}
        ${c.promo ? costLine(t('promo_amount'), money(c.promo), { pct: percentOf(promoOf(d)), discount: true }) : ''}
        ${costLine(t('serviceCharge'), money(c.serviceCharge), { pct: chargesFor(d.eventId).scPct })}${costLine(t('vat'), money(c.vat), { pct: chargesFor(d.eventId).vatPct })}
        <div style="height:8px"></div>${costLine(t('total'), money(c.total), { cls: 't-large' })}
        <div style="margin-top:16px">${btn(t(d.holderStep ? 'confirm_and_make_payment' : 'continue_payment'), 'bookingNext')}</div>
        <div style="height:34px"></div></div>`);
  },
  input: (id, v) => {
    const m = id.match(/^h(name|phone)(\d+)$/);
    if (m) draftBooking.holders[+m[2]][m[1]] = v;
  },
};

const pickerOptions = (kind) => {
  const d = draftBooking;
  if (kind === 'gallery') return galleriesOf(d.eventId).map((g) => g.name);
  if (kind === 'block') return d.gallery.galleryBlocks.map((b) => b.name);
  if (kind === 'level') return d.block.blockLevels.map((l) => l.name);
  return Array.from({ length: d.level.availableCapacity }, (_, i) => String(i + 1));
};
ACTS.pick = (kind, el) => menu(el, pickerOptions(kind).map((name, i) => `<button data-act="picked:${kind}:${i}">${esc(name)}</button>`).join(''));
ACTS.picked = (arg) => {
  const [kind, index] = arg.split(':');
  const d = draftBooking;
  const i = +index;
  // choosing a parent auto-selects the first child, like the app
  if (kind === 'gallery') {
    const gallery = galleriesOf(d.eventId)[i];
    Object.assign(d, { gallery, block: gallery.galleryBlocks[0], level: gallery.galleryBlocks[0].blockLevels[0] });
  }
  if (kind === 'block') Object.assign(d, { block: d.gallery.galleryBlocks[i], level: d.gallery.galleryBlocks[i].blockLevels[0] });
  if (kind === 'level') d.level = d.block.blockLevels[i];
  if (kind === 'count') {
    d.count = i + 1;
    d.seats = seatsOf(d.level).filter((s) => !s.booked).slice(0, d.count).map((s) => s.seatNumber);
    d.holders = Array.from({ length: d.count }, (_, n) => d.holders[n] ?? { name: '', phone: '' });
  } else {
    Object.assign(d, { count: 0, seats: [], holders: [], promo: '' });
  }
  closeOverlays();
  refresh();
};
ACTS.promo = () => {
  const d = draftBooking;
  if (d.promo) { d.promo = ''; refresh(); $('#promo', current().el).value = ''; return snack(t('removed_promo_code')); }
  const code = val('promo').toUpperCase();
  if (!code) return;
  if (!d.count) return snack(t('please_select_all_boxes'), 'error');
  if (!promoFor(code, d.eventId, d.gallery?.id)) return snack(t('invalid_promo_code'), 'error');
  d.promo = code;
  refresh();
  snack(t('successfully_applied_promo_code'), 'success');
};
ACTS.bookingNext = () => {
  const d = draftBooking;
  if (!d.count) return snack(t('please_select_all_boxes'), 'error');
  if (!d.holderStep) { d.holderStep = true; return refresh(); }
  sheet(`<div class="pad-24 center"><div class="circle"><img src="assets/lock.png" alt="" style="width:48px"></div>
    <h2 class="t-large b" style="margin-top:14px">${esc(t('warning_message_booking_booking1'))}</h2>
    <p class="t-xs t2" style="margin:16px 0 24px">${esc(t('warning_message_booking_booking2'))}</p>${btn(t('continue_payment'), 'toPayment')}</div>`);
};
ACTS.toPayment = () => go('payment');

let picking = [];
SCREENS.selectSeats = {
  render: () => `<header class="appbar" style="box-shadow:0 1px 3px #0003;position:relative">${iconBtn('back', 'back', 'Back')}<h1 class="title t-large b">${esc(t('selectYourSeats'))}</h1></header>`
    + scroll(`<div style="padding:16px 20px"><h2 class="t-18 center">${esc([draftBooking.gallery?.name, draftBooking.block?.name, draftBooking.level?.name].filter(Boolean).join(' · '))}</h2>
        <div class="row g16" style="margin-top:12px"><span class="legend"><i style="background:#6b728028;border-color:var(--grey)"></i>${esc(t('notAvailable'))}</span><span class="legend"><i style="background:#00a46428"></i>${esc(t('available'))}</span></div>
        <div style="margin-top:8px"><span class="legend"><i style="background:var(--success)"></i>${esc(t('selected'))}</span></div></div>
      <div class="seat-grid">${seatsOf(draftBooking.level).map((s) => seatBox(s.seatNumber, { cls: s.booked ? 'booked' : picking.includes(s.seatNumber) ? 'on' : '', act: s.booked ? '' : `seat:${s.seatNumber}` })).join('')}</div>`, 'white')
    + `<div style="padding:6px 0 16px;box-shadow:0 -1px 6px #0002">
        <div class="row between" style="padding:0 20px"><h2 class="t-20">${esc(t('selectedSeats'))}</h2>${outlineBtn(t('resetSeats'), 'resetSeats', 'compact danger', 'restore')}</div>
        <div class="hscroll" style="min-height:90px;align-items:flex-end;gap:12px">${picking.map((s) => seatBox(s, { remove: `seat:${s}` })).join('')}</div>
        <div style="padding:16px 20px 0">${btn(t('confirm'), 'confirmSeats', { disabled: picking.length !== Math.max(draftBooking.count, 1) })}</div></div>`,
};
ACTS.go = (name) => {
  if (name === 'selectSeats') picking = [...draftBooking.seats];
  go(name);
};
ACTS.seat = (seat) => {
  const max = Math.max(draftBooking.count, 1);
  if (picking.includes(seat)) picking = picking.filter((s) => s !== seat);
  else if (picking.length < max) picking.push(seat);
  else return snack(t('onlySelectSeats', { seatCount: max }), 'error');
  refresh();
};
ACTS.resetSeats = () => { picking = []; refresh(); };
ACTS.confirmSeats = () => { draftBooking.seats = [...picking]; back(); };

SCREENS.payment = {
  render: () => {
    const total = draftBooking.count ? currentCost().total : 612;
    return scroll(`<div class="gateway"><div class="pad" style="background:#e2136e;color:#fff"><h1 class="t-20">Demo payment gateway</h1><p>The app shows the provider's page in a WebView here.</p></div>
      <div class="col g16 pad-24"><p class="t2">Payable amount</p><p class="t-headm b">${money(total)}</p>
        ${field({ id: 'wallet', label: 'Wallet number (demo)', value: `0${DEMO.phone}`, type: 'tel' })}
        ${btn('Simulate successful payment', 'paySuccess')}${outlineBtn('Cancel payment', 'back', 'block danger')}</div></div>`);
  },
};
ACTS.paySuccess = () => {
  const sample = galleriesOf(EVENTS[0].id)[0];
  const d = draftBooking.count ? draftBooking : { ...newDraft(EVENTS[0].id), gallery: sample, block: sample.galleryBlocks[0], level: sample.galleryBlocks[0].blockLevels[0], count: 1, seats: ['A2'], holders: [{ name: '', phone: '' }] };
  draftBooking = d;
  const c = currentCost();
  const { orderId, ticketIds } = nextNumbers(d.eventId, d.seats.length, S.bookings);
  S.bookings.unshift({ orderId, eventId: d.eventId, status: 'paid', bookingDate: new Date(), userName: S.user.name, userContact: `+880${S.user.phone}`,
    gallery: d.gallery.name, block: d.block.name, row: d.level.name, pricePerSeat: c.pricePerSeat, subTotal: c.subTotal, discount: c.discount, promoDiscount: c.promo, promoCode: d.promo,
    serviceCharge: c.serviceCharge, totalVat: c.vat, totalCharge: c.total, method: 'bKash', txnId: `TXN${orderId.split('-').pop()}8842`, oneIdSync: 'notSynced',
    tickets: d.seats.map((seat, i) => ({ seat, ticketId: ticketIds[i], holderName: d.holders[i]?.name ?? '', holderPhone: d.holders[i]?.phone ?? '' })) });
  draftBooking = newDraft(d.eventId);
  goHome(1);
  snack(t('success_message_on_ticket_booking'), 'success');
};
