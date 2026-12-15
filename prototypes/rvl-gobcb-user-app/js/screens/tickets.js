// feature/booking_list, booking_details, payment_details
let bookingTab = 0;
const statusKey = { paid: 'paid', cancelled: 'canceled', pending: 'pending', requested: 'requested', generated: 'generated' };
const statusChip = (s) => `<span class="chip ${s}">${esc(t(statusKey[s]))}</span>`;
const kv = (label, value) => `<div class="kv" style="margin-top:8px"><span>${esc(label)}</span><span class="colon">:</span><span>${value}</span></div>`;
const bookingById = (orderId) => S.bookings.find((b) => b.orderId === orderId) ?? S.bookings[0] ?? seedBookings()[0];

function bookingCard(b) {
  const e = eventById(b.eventId);
  const canView = !['pending', 'cancelled'].includes(b.status);
  const oneId = S.oneId ? kv(t('oneIdStatus'), `<span class="chip ${b.oneIdSync}">${esc(t(b.oneIdSync))}</span>`) : '';
  return `<div class="card" style="padding:18px 14px"><p>${esc(t('event_name'))}</p><h3 class="t-18" style="margin:4px 0 4px">${esc(e.eventName)}</h3>
    ${kv(t('event_date'), `${fmtDate(e.startTime)}, ${fmtTime(e.startTime)}`)}${kv(t('booking_id'), esc(b.orderId))}${kv(t('booking_date'), fmtDate(b.bookingDate))}
    ${kv(t('status'), statusChip(b.status))}${kv(t('quantity'), b.tickets.length)}${oneId}
    <div class="row g12" style="margin-top:18px">${btn(t('report_issue'), `reportFor:${b.orderId}`, { cls: 'grow compact danger' })}
      ${canView ? btn(t('view_details'), `openBooking:${b.orderId}`, { cls: 'grow compact' }) : ''}</div></div>`;
}

function bookingList() {
  const upcoming = S.bookings.filter((b) => b.status !== 'cancelled');
  const list = bookingTab === 0 ? upcoming : S.bookings;
  const tabs = ['upcoming_events', 'all_events'].map((k, i) => `<button data-act="bookingTab:${i}" class="${i === bookingTab ? 'on' : ''}">${esc(t(k))}</button>`).join('');
  const empty = `<div class="center-state" style="padding:0 48px;background:#fff;margin:0 4px;border-radius:10px"><img src="assets/empty_box.svg" alt="">
    <h2 class="t-20" style="font-weight:500">${esc(t('no_tickets_found'))}</h2><p style="margin-top:15px">${esc(t('no_tickets_found_description'))}</p></div>`;
  return appbar(t('booking_list_title'), { back: false, center: true })
    + `<div style="height:16px;flex:none"></div><div class="tabs">${tabs}</div><div style="height:16px;flex:none"></div>`
    + scroll(list.length ? `<div class="col g12">${list.map(bookingCard).join('')}</div>` : empty);
}
ACTS.bookingTab = (i) => { bookingTab = +i; refresh(); };
ACTS.openBooking = (orderId) => go('bookingDetails', { orderId });

const holderLine = (label, value) => `<div class="tline" style="margin-top:8px"><span>${esc(label)}</span><span>:</span><span>${esc(value)}</span></div>`;
function ticketCard(b, ticket, e) {
  const ref = `${b.orderId}|${ticket.ticketId}`;
  // like the app, Share appears once the PDF is on the phone
  const actions = b.status === 'generated' ? `<div class="row g12" style="margin-bottom:24px">
      ${btn(t('download'), `ticketDownload:${ref}`, { cls: 'grow compact', ic: 'download' })}${S.downloaded.includes(`${ticket.ticketId}.pdf`) ? btn(t('share'), `share:${ref}`, { cls: 'grow compact', ic: 'share' }) : ''}</div>` : '';
  const holder = ticket.holderName && ticket.holderPhone ? holderLine(t('name'), ticket.holderName) + holderLine(t('phone'), ticket.holderPhone) + '<div style="height:12px"></div>' : '';
  return `<div class="ticket">${actions}${holder}<div class="dash"></div><div style="height:8px"></div>
    ${holderLine(t('ticket_id'), ticket.ticketId)}${holderLine(t('ticket_price_bdt_label'), t('ticket_price_with_vat', { price: (b.pricePerSeat * (1 + chargesFor(b.eventId).vatPct / 100)).toFixed(2) }))}
    ${holderLine('Gallery', b.gallery)}${holderLine('Block', b.block)}${holderLine('Row', b.row)}${holderLine('Seat', ticket.seat)}
    <div class="match-box" style="margin-top:24px"><p class="t-med">${esc(e.eventName)}</p><p class="t-small" style="margin-bottom:8px">Date : ${fmtDate(e.startTime)}</p>
      ${e.subEvents.map((s) => `<div class="match"><span style="flex:7">${esc(s.title)}</span><i></i><span style="flex:3">${esc(t('starts_from'))}<br><b class="t-small">${fmtTime(s.startTime)}</b></span></div>`).join('')}</div>
    <div class="row center g4 muted" style="margin-top:8px;font-weight:500">${icon('pin')}<span>${esc(e.location.venueLocation)}, ${esc(e.location.district)}</span></div></div>`;
}

function guidelines(b, e) {
  const box = (type, title, html) => `<div class="guideline ${type}"><div class="row g12">${icon(type === 'info' ? 'info' : 'warning')}<b class="t-med grow" style="font-weight:700">${esc(title)}</b></div>${html}</div>`;
  if (b.status === 'requested') return box('info', t('your_ticket_is_currently_being_generated'), `<p style="margin-top:8px">${esc(t('your_ticket_is_on_its_way'))}</p>`);
  const available = new Date(e.startTime - 2 * 864e5);
  // these two ARB entries are trusted HTML from the app, not user input
  const html = ['pending', 'paid'].includes(b.status)
    ? t('ticket_usage_guideline_before_ticket_generation_html', { dateTime: fmtDayDate(available) })
    : t('ticket_usages_guidelines_after_request_html');
  return box('', t('ticket_usage_guidelines'), html);
}

SCREENS.bookingDetails = {
  render: ({ orderId }) => {
    const b = bookingById(orderId);
    const e = eventById(b.eventId);
    const line = (ic, text) => `<div class="icon-line" style="margin-top:8px">${icon(ic)}<span>${esc(text)}</span></div>`;
    return appbar(t('booking_details_title')) + scroll(`<img src="${asset(e.img)}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover">
      <div style="padding:16px 20px 30px">
        <h2 class="t-med" style="font-weight:700;margin-bottom:4px">${esc(e.eventName)}</h2>
        ${line('calendar', `${fmtDayDate(e.startTime)} ${fmtTime(e.startTime)}`)}${line('pin', e.location.venueLocation)}${line('map', e.location.district)}
        ${line('clock', `${durationText(e.duration)} (Approx.)`)}${line('ticket', `${t('tickets')}: ${b.tickets.length} ${t('ticket')}`)}
        <div class="icon-line" style="margin-top:8px"><img src="assets/timer.svg" alt="" style="width:24px">${esc(t('status'))}: ${statusChip(b.status)}</div>
        ${line('timer', `${t('purchase_date')}: ${fmtDate(b.bookingDate)}`)}
        <button class="btn-outline block" data-act="paymentDetails:${b.orderId}" style="margin:24px 0;height:48px;padding:0"><img src="assets/coin.svg" alt="" style="width:20px">${esc(t('view_payment_details'))}</button>
        <h3 class="t-18" style="margin-bottom:16px">${esc(t('event_segments'))} (${e.subEvents.length})</h3>
        <div class="col g20">${e.subEvents.map(subEventCard).join('')}</div>
        <div class="row" style="height:50px;margin:8px 0 16px"><h2 class="t-large b">${esc(t('all_ticket'))}</h2></div>
        ${guidelines(b, e)}<div style="height:24px"></div>
        ${b.tickets.map((tk) => ticketCard(b, tk, e)).join('')}
      </div>`)
      + (b.status === 'generated' && b.tickets.length > 1 ? `<div style="padding:20px 16px;background:var(--surface);flex:none">${btn(t('download_all_tickets'), `downloadAll:${b.orderId}`, { ic: 'download' })}</div>` : '')
      + (S.oneId && b.oneIdSync !== 'synced' ? `<button class="fab" data-act="oneIdSync:${b.orderId}">${icon('sync')}${esc(t('oneIdSync'))}</button>` : '');
  },
};
/* ---------- downloads, following BookingDetailsViewModel / PaymentDetailsViewModel ---------- */
const pause = () => new Promise((done) => setTimeout(done, 700)); // stands in for the network
function ticketByRef(ref) {
  const [orderId, ticketId] = ref.split('|');
  const b = bookingById(orderId);
  return { b, ticket: b.tickets.find((tk) => tk.ticketId === ticketId), name: `${ticketId}.pdf` };
}
/** A file already on the phone is not fetched again. */
function keep(name, bytes, type) {
  if (S.downloaded.includes(name)) return;
  saveFile(name, bytes, type);
  S.downloaded.push(name);
}
async function withButtonLoader(button, work, failure) {
  const label = button.innerHTML;
  button.disabled = true;
  button.innerHTML = '<span class="spinner" role="progressbar" aria-label="Downloading"></span>';
  try {
    await pause();
    await work();
  } catch (error) {
    console.error(error);
    snack(t(failure), 'error');
  }
  button.disabled = false;
  button.innerHTML = label;
}

ACTS.ticketDownload = async (ref) => {
  const { b, ticket, name } = ticketByRef(ref);
  const screen = current();
  snack(t('ticket_download_started'));
  const loader = overlay('<span class="spinner large" role="progressbar" aria-label="Downloading"></span>', 'center-box', false);
  try {
    await pause();
    const file = await drawTicket(b, ticket, eventById(b.eventId));
    keep(name, file.bytes, 'application/pdf');
    snack(t('ticket_downloaded_successfully'), 'success');
    if (current() !== screen) return;
    refresh();
    go('fileViewer', { name, img: file.url }); // the app opens the PDF
  } catch (error) {
    console.error(error);
    snack(t('ticket_download_failed'), 'error');
  } finally {
    loader.remove();
  }
};
ACTS.downloadAll = (orderId, button) => withButtonLoader(button, async () => {
  const b = bookingById(orderId);
  const files = [];
  for (const ticket of b.tickets) {
    files.push({ name: `${ticket.ticketId}.pdf`, bytes: (await drawTicket(b, ticket, eventById(b.eventId))).bytes });
  }
  keep(`${b.orderId}.zip`, zipFiles(files), 'application/zip');
  snack(t('ticket_downloaded_successfully'), 'success');
}, 'ticket_download_failed');
ACTS.share = async (ref) => {
  const { b, ticket, name } = ticketByRef(ref);
  const { bytes } = await drawTicket(b, ticket, eventById(b.eventId));
  const data = { files: [new File([bytes], name, { type: 'application/pdf' })], title: 'Share Ticket' };
  if (navigator.canShare?.(data)) navigator.share(data).catch(() => {});
  else snack(`The phone share sheet opens here with ${name}`);
};
SCREENS.fileViewer = {
  render: ({ name = '', img = '' }) => appbar(name) + scroll(`<img src="${img}" alt="${esc(name)}" style="width:100%;margin:auto 0">`, 'viewer'),
};
ACTS.oneIdSync = (orderId) => { bookingById(orderId).oneIdSync = 'synced'; refresh(); snack(t('synced'), 'success'); };
ACTS.paymentDetails = (orderId) => go('paymentDetails', { orderId });

/** [label, value, shown in red] — used by the screen and the invoice. */
function paymentRows(b) {
  const bdt = (n) => `BDT ${n.toFixed(2)}`;
  return [
    [t('order_id'), b.orderId], [t('date_of_purchase'), `${fmtDate(b.bookingDate)}, ${fmtTime(b.bookingDate)}`], [t('name_of_user'), b.userName], [t('contact_number'), b.userContact],
    [t('event_name'), eventById(b.eventId).eventName], [t('payment_details_number_of_tickets'), b.tickets.length],
    [t('price_per_seat'), bdt(b.pricePerSeat)], [t('sub_total'), bdt(b.subTotal)],
    ...(b.discount > 0 ? [[t('platform_discount'), `- ${bdt(b.discount)}`, true]] : []),
    [b.promoCode ? `${t('promo_code')} (${b.promoCode})` : t('promo_code'), b.promoDiscount ? `- ${bdt(b.promoDiscount)}` : t('noPromoCodeApplied'), true],
    [t('serviceCharge'), b.serviceCharge ? bdt(b.serviceCharge) : t('noChargeApplied')], [t('vat'), bdt(b.totalVat)],
    [t('payment_method'), b.method], [t('payment_transaction_id'), b.txnId], [t('payment_invoice_total_amount'), bdt(b.totalCharge)],
  ];
}

SCREENS.paymentDetails = {
  render: ({ orderId }) => {
    const b = bookingById(orderId);
    const line = (label, value, red = false, extra = '') => `<div class="line"><span>${esc(label)}</span><span>:</span><span class="row g8"${red ? ' style="color:var(--error)"' : ''}>${esc(value)}${extra}</span></div>`;
    return appbar(t('payment_details')) + scroll(`<div style="padding:24px 16px">
      <div style="text-align:right">${btn(t('download'), `invoiceDownload:${b.orderId}`, { cls: 'compact', ic: 'download' })}</div>
      <div class="pay-list" style="margin-top:24px">
        ${paymentRows(b).map(([label, value, red]) => line(label, value, red, label === t('order_id')
          ? `<button data-act="copy:${b.orderId}" aria-label="Copy order ID">${icon('copy', 'sm')}</button>` : '')).join('')}
      </div></div>`);
  },
};
ACTS.invoiceDownload = (orderId, button) => withButtonLoader(button, async () => {
  const name = `${orderId}-invoice.pdf`;
  const screen = current();
  const file = drawInvoice(orderId, paymentRows(bookingById(orderId)));
  keep(name, file.bytes, 'application/pdf');
  snack(t('invoice_download_success'), 'success');
  if (current() === screen) go('fileViewer', { name, img: file.url });
}, 'invoice_download_failed');
