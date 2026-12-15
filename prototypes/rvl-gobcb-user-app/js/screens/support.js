// feature/contact, issues, report_issue, chat_communication
SCREENS.contact = {
  render: () => appbar(t('contact')) + scroll(`<div class="card pad-24" style="margin:24px">
    <h2 class="t-large b" style="margin-bottom:24px">${esc(t('contact_page_header'))}</h2>
    <div class="col g12">${field({ id: 'cname', label: t('contact_name'), cls: 'r8' })}${field({ id: 'subject', label: t('subject'), cls: 'r8' })}${field({ id: 'cmessage', label: t('enter_your_message'), rows: 3, cls: 'r8' })}</div>
    <div style="margin-top:12px">${btn(t('submit'), 'contactSend', { id: 'next', disabled: true })}</div></div>`),
  input: (id) => {
    setError(id, val(id) ? '' : t('required_field_error'));
    enable('next', val('cname') && val('subject') && val('cmessage'));
  },
};
ACTS.contactSend = () => { back(); snack('Message sent (demo)', 'success'); };

const emptyState = (title, text) => `<div class="center-state" style="padding:0 48px;background:#fff"><img src="assets/empty_box.svg" alt=""><h2 class="t-20" style="font-weight:500">${esc(title)}</h2><p style="margin-top:15px">${esc(text)}</p></div>`;
const issueStatus = (i) => `<span class="chip ${i.status === 'Resolved' ? 'resolved' : 'open'}">${esc(t(i.status === 'Resolved' ? 'resolved' : 'open'))}</span>`;
const issueByOrder = (orderId) => S.issues.find((i) => i.orderNumber === orderId);
const currentIssue = (orderId) => issueByOrder(orderId) ?? S.issues[0] ?? seedIssues()[0];

SCREENS.issues = {
  render: () => {
    const row = (label, value) => `<div class="row" style="margin-bottom:16px"><span class="grow">${esc(label)}</span><span class="grow">${value}</span></div>`;
    return appbar(t('issues')) + scroll(S.issues.length ? `<div class="col g12" style="padding:0 4px">${S.issues.map((i) => `<div class="card pad-20">
      ${row(t('issue_id'), esc(i.issueNumber))}${row(t('created_date'), fmtDate(i.createdAt))}${row(t('order_id'), esc(i.orderNumber))}${row(t('status'), issueStatus(i))}
      <button class="block" data-act="openChat:${i.orderNumber}" style="width:100%;border:2px solid #1b4db2;border-radius:8px;padding:10px;color:#1b4db2;font-weight:700;margin:6px 0 8px">${esc(t('view_details'))}</button></div>`).join('')}</div>`
      : emptyState(t('no_issue_found'), t('no_issue_found_description')));
  },
};
ACTS.openChat = (orderId) => go('chat', { orderId });
ACTS.reportFor = (orderId) => go(issueByOrder(orderId) ? 'chat' : 'report', { orderId });

SCREENS.report = {
  render: ({ orderId = S.bookings[0]?.orderId ?? seedBookings()[0].orderId }) => {
    const locked = (id, label, value) => field({ id, label, value, off: true, cls: 'r8 compact' });
    return appbar(t('report_issue')) + scroll(`<div class="col g12" style="padding:24px">
      ${locked('rname', t('full_name'), S.user.name)}${locked('remail', t('email'), S.user.email)}${locked('rphone', t('phone_number'), S.user.phone)}${locked('rorder', t('order_no'), orderId)}
      ${field({ id: 'issue', label: t('write_issue'), rows: 3, max: 600, counter: true, cls: 'r8' })}
      <div style="margin-top:26px">${btn(t('report_issue'), `submitIssue:${orderId}`, { id: 'next', disabled: true })}</div></div>`);
  },
  input: (id, v) => { setError(id, v.trim() ? '' : t('required_field_error')); enable('next', v.trim()); },
};
ACTS.submitIssue = (orderId) => {
  S.issues.unshift({ issueNumber: `ISS-${pad(Math.max(SEED.seq.issue, ...S.issues.map((i) => Number(i.issueNumber.slice(4)))) + 1, 5)}`, orderNumber: orderId, createdAt: new Date(), updatedAt: new Date(), status: 'Pending',
    messages: [{ me: true, name: S.user.name, text: val('issue'), time: new Date() }] });
  replace('chat', { orderId });
};

let attachment = '';
/** The app blocks a third user message until an admin replies. */
const waitingForAdmin = (issue) => issue.messages.length >= 2 && issue.messages.slice(-2).every((m) => m.me);

SCREENS.chat = {
  render: ({ orderId }) => {
    const i = currentIssue(orderId);
    const messages = i.messages.map((m) => `<div class="msg${m.me ? ' me' : ''}"><div class="who"><span class="avatar">${icon('person')}</span><div><p style="font-size:18px;font-weight:500">${esc(m.name)}</p><p class="t-small">${m.time.getDate()} ${MONTHS[m.time.getMonth()]} ${m.time.getFullYear()} ${m.time.getHours() % 12 || 12}:${pad2(m.time.getMinutes())}</p></div></div>
      <div class="bubble">${esc(m.text)}${m.file ? `<p style="color:var(--primary);text-decoration:underline;margin-top:10px">${esc(m.file)}</p>` : ''}</div></div>`).join('');
    const notice = (color, html) => `<div class="card composer row center g8" style="padding:14px 16px;text-align:center;color:${color};font-size:16px;font-weight:700">${html}</div>`;
    const composer = i.status === 'Resolved' ? notice('var(--success)', `<img src="assets/ic_check.svg" alt="" style="width:26px">${esc(t('issue_resolved_message'))}`)
      : waitingForAdmin(i) ? notice('var(--error)', esc(t('chat_communication_two_message_warning')))
      : `<form class="card composer" data-submit="sendMessage:${i.orderNumber}">
          ${attachment ? `<div class="row g8" style="margin:6px 10px;padding:4px 4px 4px 12px;border:1px solid var(--primary);border-radius:12px">${icon('attach')}<span class="grow">${esc(attachment)}</span>${iconBtn('close', 'detach', 'Remove attachment')}</div>` : ''}
          <div class="row"><input type="text" id="chat" data-input="chat" placeholder="${esc(t('typeAMessage'))}" autocomplete="off" aria-label="${esc(t('typeAMessage'))}">
            <label class="icon-btn" aria-label="Attach file">${icon('attach')}<input type="file" accept=".jpg,.jpeg,.png,.pdf" data-input="file" hidden></label>
            <button type="submit" class="icon-btn" aria-label="Send"><span class="send-dot${attachment ? ' on' : ''}">${icon('send', 'sm')}</span></button></div></form>`;
    return appbar(t('issue_details_title'))
      + `<div class="row between" style="padding:12px 24px;border-bottom:1px solid var(--outline);flex:none"><h2 class="t-18">${esc(t('chat_communication_order_id'))} ${esc(i.orderNumber)}</h2>
          <button data-act="issueSheet:${i.orderNumber}" aria-label="Issue details"><img src="assets/issue_details_icon.svg" alt="" style="width:30px"></button></div>`
      + scroll(`<div style="padding:0 16px;min-height:100%;display:flex;flex-direction:column;justify-content:flex-end">${messages}</div>`) + composer;
  },
  input: (id, v, el) => {
    if (id === 'file') { attachment = el.files[0]?.name ?? ''; return refresh(); }
    $('.send-dot', current().el).classList.toggle('on', !!(v.trim() || attachment));
  },
  mount: (el) => { const body = $('.body', el); requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; }); },
};
ACTS.detach = () => { attachment = ''; refresh(); };
ACTS.sendMessage = (orderId) => {
  const text = val('chat');
  if (!text && !attachment) return;
  currentIssue(orderId).messages.push({ me: true, name: S.user.name, text, file: attachment, time: new Date() });
  attachment = '';
  paint(current());
};
ACTS.issueSheet = (orderId) => {
  const i = currentIssue(orderId);
  const stamp = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()} ${fmtTime(d)}`;
  const row = (label, value) => `<div class="row" style="padding:8px 24px;font-size:16px;font-weight:500"><span style="flex:3">${esc(label)}</span><span style="flex:1;text-align:center">:</span><span class="row g4" style="flex:5;justify-content:flex-end">${value}</span></div>`;
  sheet(`<div class="row between" style="padding:28px 24px 16px;border-bottom:1px solid var(--outline)"><h2 class="t-18">${esc(t('chat_communication_order_id'))} ${esc(i.orderNumber)}</h2><button data-act="close" aria-label="Close">${icon('close')}</button></div>
    ${row(t('issue_id'), `${esc(i.issueNumber)}<button data-act="copy:${i.issueNumber}" aria-label="Copy issue ID">${icon('copy', 'sm')}</button>`)}
    ${row(t('status'), `<span class="grow">${issueStatus(i)}</span>`)}${row(t('created'), stamp(i.createdAt))}${row(t('chat_communication_last_activity'), stamp(i.updatedAt))}`);
};
