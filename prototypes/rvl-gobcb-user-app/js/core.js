// State, navigation stack, overlays and shared widgets.
// Screens register in SCREENS: { render(params) -> html, acts, input(), mount(el, params) }.
const SCREENS = {};

function freshState() {
  return { lang: 'en', loggedIn: false, oneId: false, profileComplete: true, password: DEMO.password, tab: 0,
    user: { name: SEED.demo.user.name, email: SEED.demo.user.email, phone: DEMO.phone, dob: SEED.demo.user.dob, idType: 'national_id', idNumber: SEED.demo.user.verificationId, address: SEED.demo.user.address },
    bookings: seedBookings(), issues: seedIssues(), downloaded: [] };
}
let S = freshState();
const stack = []; // { name, params, el }

/* ---------- formatting ---------- */
const t = (key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replace(`{${k}}`, v), ARB[S.lang][key] ?? ARB.en[key] ?? key);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad2 = (n) => String(n).padStart(2, '0');
const fmtTime = (d) => `${d.getHours() % 12 || 12}:${pad2(d.getMinutes())} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
const fmtDate = (d) => `${pad2(d.getDate())} ${MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
const fmtDayDate = (d) => `${DAYS[d.getDay()]} ${fmtDate(d)}`;
const money = (n) => `৳${(Math.round(n * 100) / 100).toFixed(2)}`;

/* ---------- validation (mirrors feature/auth/validator) ---------- */
function phoneError(v) {
  if (!v) return t('auth_phone_number_field_empty_error_text');
  if (/^(\+|880|80|0)/.test(v)) return t('auth_phone_number_field_first_digit_should_not_be_zero_error_text');
  if (v.length > 10) return t('auth_phone_number_field_exceeds_max_size_error_text');
  return /^1\d{9}$/.test(v) ? '' : t('auth_phone_number_field_invalid_error_text');
}
function passwordError(v) {
  if (!v) return t('password_empty_error');
  const rules = [[/ /.test(v), 'password_space_error'], [!/[a-z]/.test(v), 'password_lowercase_error'], [!/[A-Z]/.test(v), 'password_uppercase_error'],
    [!/[0-9]/.test(v), 'password_digit_error'], [!/[!@#$%^&*(),.?":{}|<>]/.test(v), 'password_special_char_error'], [v.length < 8, 'password_length_error']];
  const failed = rules.find(([bad]) => bad);
  return failed ? t(failed[1]) : '';
}
const emailError = (v) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? '' : t('valid_email_error'));

/* ---------- widgets ---------- */
const ICONS = {
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z',
  close: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
  calendar: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14zM9 14H7v-2h2zm4 0h-2v-2h2zm4 0h-2v-2h2z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  map: 'm20.5 3-.16.03L15 5.1 9 3 3.36 4.9a.5.5 0 0 0-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9a.5.5 0 0 0 .36-.48V3.5a.5.5 0 0 0-.5-.5zM15 19l-6-2.11V5l6 2.11z',
  pin: 'M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z',
  eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zM12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  eyeOff: 'M12 7a5 5 0 0 1 4.64 6.83l2.92 2.92A11.8 11.8 0 0 0 23 12c-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16A5 5 0 0 1 12 7zM2 4.27l2.74 2.74A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84L19.73 22 21 20.73 3.27 3zM12 17a5 5 0 0 1-4.53-7.14l1.57 1.57-.04.57a3 3 0 0 0 3.57 2.95l1.57 1.57c-.65.3-1.37.48-2.14.48z',
  person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  account: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm0 14a8 8 0 0 1-6-2.72C7.55 15.96 10.6 15 12 15s4.45.96 6 2.28A8 8 0 0 1 12 20z',
  verified: 'm23 12-2.44-2.79.34-3.69-3.61-.82-1.89-3.2L12 2.96 8.6 1.5 6.71 4.69l-3.61.81.34 3.7L1 12l2.44 2.79-.34 3.7 3.61.82L8.6 22.5l3.4-1.47 3.4 1.46 1.89-3.19 3.61-.82-.34-3.69zm-12.91 4.72-3.8-3.81 1.48-1.48 2.32 2.33 5.85-5.87 1.48 1.48z',
  more: 'M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  message: 'M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-2 12H6v-2h12zm0-3H6V9h12zm0-3H6V6h12z',
  error: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-2h2zm0-4h-2V7h2z',
  info: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15h-2v-6h2zm0-8h-2V7h2z',
  warning: 'M1 21h22L12 2zm12-3h-2v-2h2zm0-4h-2v-4h2z',
  copy: 'M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11z',
  download: 'M19 9h-4V3H9v6H5l7 7zM5 18v2h14v-2z',
  share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7a3.3 3.3 0 0 0 0-1.39l7.05-4.11A2.99 2.99 0 1 0 15 5c0 .24.04.47.09.7L8.04 9.81a3 3 0 1 0 0 4.38l7.12 4.16c-.05.21-.08.43-.08.65a2.92 2.92 0 1 0 2.92-2.92z',
  filter: 'M10 18h4v-2h-4zM3 6v2h18V6zm3 7h12v-2H6z',
  clearAll: 'M5 13h14v-2H5zm-2 4h14v-2H3zM7 7v2h14V7z',
  down: 'M7.41 8.59 12 13.17l4.59-4.58L18 10l-6 6-6-6z',
  language: 'M12 2a10 10 0 1 0 .01 0zm6.93 6h-2.95a15.6 15.6 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.92 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14a8.2 8.2 0 0 1 0-4h3.38a16.5 16.5 0 0 0 0 4zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56A8 8 0 0 1 5.08 16zm2.95-8H5.08a8 8 0 0 1 4.33-3.56A15.6 15.6 0 0 0 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82a14 14 0 0 1-1.91 3.96zM14.34 14H9.66a14.7 14.7 0 0 1 0-4h4.68a14.7 14.7 0 0 1 0 4zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8 8 0 0 1-4.33 3.56zM16.36 14a16.5 16.5 0 0 0 0-4h3.38a8.2 8.2 0 0 1 0 4z',
  delete: 'M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6zM19 4h-3.5l-1-1h-5l-1 1H5v2h14z',
  ticket: 'M22 10V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v4a2 2 0 0 1 0 4v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4a2 2 0 0 1 0-4zm-9 7.5h-2v-2h2zm0-4.5h-2v-2h2zm0-4.5h-2v-2h2z',
  timer: 'M15 1H9v2h6zm-4 13h2V8h-2zm8.03-6.61 1.42-1.42-1.41-1.41-1.42 1.42A9 9 0 1 0 19.03 7.39zM12 20a7 7 0 1 1 0-14 7 7 0 0 1 0 14z',
  attach: 'M16.5 6v11.5a4 4 0 0 1-8 0V5a2.5 2.5 0 0 1 5 0v10.5a1 1 0 0 1-2 0V6H10v9.5a2.5 2.5 0 0 0 5 0V5a4 4 0 0 0-8 0v12.5a5.5 5.5 0 0 0 11 0V6z',
  send: 'M2.01 21 23 12 2.01 3 2 10l15 2-15 2z',
  sync: 'M12 4V1L8 5l4 4V6a6 6 0 0 1 5.24 8.92l1.46 1.46A8 8 0 0 0 12 4zm0 14a6 6 0 0 1-5.24-8.92L5.3 7.62A8 8 0 0 0 12 20v3l4-4-4-4z',
  restore: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6a7 7 0 1 1 2.05 4.95l-1.42 1.42A9 9 0 1 0 13 3zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8z',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
const iconBtn = (name, act, label, inner = '') => `<button class="icon-btn" data-act="${act}" aria-label="${label}">${icon(name)}${inner}</button>`;
const appbar = (title, { back = true, center = false, actions = '' } = {}) =>
  `<header class="appbar${center ? ' center' : ''}">${back ? iconBtn('back', 'back', 'Back') : center && actions ? '<span class="spacer"></span>' : ''}<h1 class="title">${esc(title)}</h1>${actions}</header>`;
const scroll = (html, cls = '') => `<div class="body ${cls}">${html}</div>`;
const btn = (label, act, { cls = 'block', id = '', disabled = false, ic = '' } = {}) =>
  `<button class="btn ${cls}" data-act="${act}"${id ? ` id="${id}"` : ''}${disabled ? ' disabled' : ''}>${ic ? icon(ic, 'xs') : ''}${esc(label)}</button>`;
const outlineBtn = (label, act, cls = 'block', ic = '') => `<button class="btn-outline ${cls}" data-act="${act}">${ic ? icon(ic, 'xs') : ''}${esc(label)}</button>`;

function field({ id, label, value = '', type = 'text', hint = label, off = false, cls = '', prefix = '', max = 0, rows = 0, trailing = '', counter = false, error = '' }) {
  const attrs = `id="${id}" data-input="${id}" placeholder="${esc(hint) || ' '}"${off ? ' disabled' : ''}${max ? ` maxlength="${max}"` : ''}`;
  const control = rows ? `<textarea ${attrs} rows="${rows}">${esc(value)}</textarea>` : `<input ${attrs} type="${type}" value="${esc(value)}" autocomplete="off">`;
  const eye = type === 'password' ? iconBtn('eye', `eye:${id}`, 'Show password') : '';
  return `<div class="field ${cls}${off ? ' off' : ''}${value ? ' has-value' : ''}${error ? ' bad' : ''}" data-field="${id}">
    <div class="box">${prefix ? `<span class="prefix">${prefix}</span>` : ''}${control}${eye}${trailing}<label for="${id}">${esc(label)}</label></div>
    <div class="help"><span class="err">${esc(error)}</span>${counter ? `<span class="count">${value.length}/${max}</span>` : ''}</div></div>`;
}

/* ---------- DOM (nothing below runs until boot) ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const current = () => stack[stack.length - 1];
const val = (id) => ($(`#${id}`, current().el)?.value ?? '').trim();
const setError = (id, msg) => {
  const f = $(`[data-field="${id}"]`, current().el);
  f.classList.toggle('bad', !!msg);
  $('.err', f).textContent = msg;
};
const enable = (id, on) => { $(`#${id}`, current().el).disabled = !on; };

function paint(entry) {
  const body = () => $('.body', entry.el);
  const scrollTop = body()?.scrollTop ?? 0;
  const screen = SCREENS[entry.name];
  entry.el.innerHTML = screen.render(entry.params);
  if (body()) body().scrollTop = scrollTop;
  screen.mount?.(entry.el, entry.params);
}
/** Re-render the visible screen, keeping scroll position and typed values. */
function refresh() {
  const entry = current();
  const typed = [...entry.el.querySelectorAll('input[id]:not([type=checkbox]), textarea[id]')].map((i) => [i.id, i.value]);
  paint(entry);
  typed.forEach(([id, value]) => {
    const input = $(`#${id}`, entry.el);
    if (input && !input.disabled) { input.value = value; input.closest('.field')?.classList.toggle('has-value', !!value); }
  });
}
function mountScreen(name, params, animate) {
  const el = document.createElement('section');
  el.className = `screen${animate ? ' enter' : ''}`;
  el.dataset.screen = name;
  $('#screens').append(el);
  const entry = { name, params, el };
  stack.push(entry);
  paint(entry);
  stack.slice(0, -1).forEach((s) => { s.el.inert = true; });
  window.onNavigate?.(name);
}
function go(name, params = {}) {
  closeOverlays();
  mountScreen(name, params, stack.length > 0);
}
function replace(name, params = {}) {
  closeOverlays();
  stack.pop()?.el.remove();
  mountScreen(name, params, true);
}
/** Clear the stack (navigateToAndClearStack). */
function reset(name, params = {}) {
  closeOverlays();
  stack.splice(0).forEach((s) => s.el.remove());
  mountScreen(name, params, false);
}
function back() {
  if ($('#overlays').lastElementChild) return $('#overlays').lastElementChild.remove();
  if (stack.length < 2) return current().name === 'home' || current().name === 'onboard' ? snack('Back again would close the app') : reset('home');
  const leaving = stack.pop();
  leaving.el.classList.add('leave');
  setTimeout(() => leaving.el.remove(), 240);
  current().el.inert = false;
  refresh();
  window.onNavigate?.(current().name);
}
function goHome(tab = S.tab) {
  S.tab = tab;
  reset('home');
}

/* ---------- overlays ---------- */
function overlay(html, cls = '', dismissible = true) {
  const el = document.createElement('div');
  el.className = `scrim ${cls}`;
  el.innerHTML = html;
  el.addEventListener('click', (e) => { if (e.target === el && dismissible) el.remove(); });
  $('#overlays').append(el);
  return el;
}
const sheet = (html, dismissible = true) => overlay(`<div class="sheet" role="dialog" aria-modal="true">${html}</div>`, '', dismissible);
const dialog = (html) => overlay(`<div class="dialog" role="dialog" aria-modal="true">${html}</div>`, 'center-box');
function menu(anchor, items) {
  const scale = $('#app').getBoundingClientRect().width / $('#app').offsetWidth;
  const phone = $('#screens').getBoundingClientRect();
  const r = anchor.getBoundingClientRect();
  const el = overlay(`<div class="menu" role="menu">${items}</div>`, 'menu-scrim');
  const box = el.firstElementChild;
  box.style.right = `${Math.max(8, (phone.right - r.right) / scale)}px`;
  box.style.minWidth = `${Math.max(180, anchor.offsetWidth)}px`;
  const below = (r.bottom - phone.top) / scale + 36;
  box.style.top = `${Math.max(8, Math.min(below, el.offsetHeight - box.offsetHeight - 8))}px`;
}
function closeOverlays() {
  const o = typeof document !== 'undefined' && $('#overlays');
  if (o) o.innerHTML = '';
}
let snackTimer;
function snack(message, type = '') {
  const el = $('#snackbar');
  el.textContent = message;
  el.className = `show ${type}`;
  clearTimeout(snackTimer);
  snackTimer = setTimeout(() => { el.className = ''; }, 2600);
}

/* ---------- global actions ---------- */
const ACTS = {
  back,
  go: (name) => go(name),
  tab: (i) => {
    const tab = +i;
    if ((tab === 1 || tab === 4) && !S.loggedIn) return go('login');
    S.tab = tab;
    refresh();
    const body = $('.body', current().el);
    if (body) body.scrollTop = 0;
  },
  close: () => $('#overlays').lastElementChild?.remove(),
  eye: (id, el) => {
    const input = $(`#${id}`, current().el);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $('path', el).setAttribute('d', ICONS[show ? 'eyeOff' : 'eye']);
  },
  copy: (text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    snack(text.startsWith('ISS') ? t('issue_id_copied_to_clipboard') : t('invoice_copied'));
  },
};
