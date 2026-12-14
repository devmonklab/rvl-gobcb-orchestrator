// State, navigation stack, overlays, shared widgets and the view-model plumbing (base_viewmodel.dart).
// Screens register in SCREENS: { render(params) -> html, acts, input(id, value, el), enter(el, params), mount(el, params), leave() }.
const SCREENS = {};
const APP = { name: 'Ticket Checker Dev', packageName: 'com.mahfuznow.ticket_checker.dev', version: '1.0.5', buildNumber: 47 };
const DEMO = { phone: SEED.checkers[0].phone, password: 'Demo@1234' };
const API_BASE = 'https://api.gobcb.invalid/';

/** What the app keeps between runs: the Cognito session, shared preferences and the drift table `qr_table`. */
function freshState() {
  return { lang: 'en', theme: 'system', session: null, eventListCache: null, currentEvent: null, qrTable: {}, online: true };
}
let S = freshState();
let CAMERA = null; // the open native scanner, if any (emulator.js)

/* ---------- formatting ---------- */
const t = (key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replace(`{${k}}`, v), ARB[S.lang][key] ?? ARB.en[key] ?? key);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad2 = (n) => String(n).padStart(2, '0');
/** FormattedDate.getFormattedDate → "22/01/2027 12:00 PM" */
const fmtDate = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours() % 12 || 12)}:${pad2(d.getMinutes())} ${d.getHours() >= 12 ? 'PM' : 'AM'}`;
/** DateFormat('hh:mm a') → "06:05 PM" */
const fmtTime = (d) => `${pad2(d.getHours() % 12 || 12)}:${pad2(d.getMinutes())} ${d.getHours() >= 12 ? 'PM' : 'AM'}`;

/* ---------- validation (feature/sign_in/validator) ---------- */
const PHONE_ERROR = { empty: 'auth_phone_number_field_empty_error_text', invalid: 'auth_phone_number_field_invalid_error_text',
  exceedsMaxSize: 'auth_phone_number_field_exceeds_max_size_error_text', firstDigitShouldNotBeInvalid: 'auth_phone_number_field_first_digit_should_not_be_zero_error_text' };
const PASSWORD_ERROR = { empty: 'login__login_form__password_field_empty', containsSpace: 'login__login_form__password_field_invalid_password_must_not_contain_any_whitespace',
  noDigit: 'login__login_form__password_field_invalid_password_must_contain_atleast_one_digit', noUppercase: 'login__login_form__password_field_invalid_password_must_contain_atleast_one_uppercase_letter',
  noLowercase: 'login__login_form__password_field_invalid_password_must_contain_atleast_one_lowercase_letter', noSpecialChar: 'login__login_form__password_field_invalid_password_must_contain_atleast_one_special_character',
  tooShort: 'login__login_form__password_field_invalid_password_must_be_atleast_eight_char_long' };
/** PhoneNumberValidator.getValidationError: an error key, or null when valid. */
function phoneError(v) {
  if (v == null) return null;
  if (v === '') return 'empty';
  const numeric = v.startsWith('+') ? v.slice(1) : v;
  if (/^(0|\+|880|\+880|80)/.test(v)) return 'firstDigitShouldNotBeInvalid';
  if (numeric.length > 10) return 'exceedsMaxSize';
  if (!/^1[3-9]\d{0,11}$/.test(v) || v.length < 10) return 'invalid';
  return null;
}
/** PasswordValidator.getValidationError: same checks, same order. */
function passwordError(v) {
  if (v == null) return null;
  if (v === '') return 'empty';
  if (v.includes(' ')) return 'containsSpace';
  const rules = [[/[a-z]/, 'noLowercase'], [/[A-Z]/, 'noUppercase'], [/[0-9]/, 'noDigit'], [/[!@#$%^&*(),.?":{}|<>]/, 'noSpecialChar']];
  const failed = rules.find(([ok]) => !ok.test(v));
  return failed ? failed[1] : v.length < 8 ? 'tooShort' : null;
}
const phoneErrorText = (v) => { const key = phoneError(v); return key ? t(PHONE_ERROR[key]) : ''; };
const passwordErrorText = (v) => { const key = passwordError(v); return key ? t(PASSWORD_ERROR[key]) : ''; };
const phoneValid = (v) => phoneError(v) === null;
const passwordValid = (v) => passwordError(v) === null;

/** AppInfo.isUpdateRequired: the store's version and build against the installed one. */
function updateRequired(a) {
  const remote = a.remoteVersion.split('.'), local = a.version.split('.');
  if (remote.length !== local.length) return true;
  for (let i = 0; i < remote.length; i++) {
    if (+local[i] > +remote[i]) return false;
    if (+local[i] < +remote[i]) return true;
  }
  return a.remoteBuildNumber > a.buildNumber;
}

/* ---------- errors and loadData (base_viewmodel.dart) ---------- */
const fail = (type, message, code = null) => Object.assign(new Error(message), { type, code, toString: () => `BaseException{message: ${message}, code: ${code}}` });
const offline = (path) => Object.assign(new Error('Network is unreachable'), { client: true, toString: () => `ClientException: Network is unreachable, uri=${API_BASE}${path}` });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** BaseAdaptiveUiState._handleError: maps an exception to its message and toasts it. */
function handleError(e) {
  let msg = e.message;
  if (e.type === 'network') msg = t('error__network_error_with_error_and_message', { code: e.code, message: e.message });
  if (e.type === 'incorrect-credentials') msg = t('login_error_incorrect_username_or_password');
  if (e.type === 'checker-disabled') msg = t('ticket_checker_disabled');
  if (e.type === 'event-not-found') msg = t('ticket_checker_event_not_found');
  if (e.type === 'sync-failed') msg = t('failed_to_sync_tickets', { error: e.message });
  snack(msg);
}
/** BaseViewModel.loadData: loading dialog around the call, a toast for a known error, then the error goes up to the caller. */
async function loadData(fn, { showLoading = true } = {}) {
  try {
    if (showLoading) loading(true);
    return await fn();
  } catch (e) {
    if (e.type) handleError(e);
    else if (e.client) snack(t('error_massage__please_check_your_internet_connection'));
    throw e;
  } finally {
    if (showLoading) loading(false);
  }
}

/* ---------- widgets ---------- */
const ICONS = {
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z',
  more: 'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
  download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  check: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
  checkCircle: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
  error: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z',
  warning: 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z',
  eventBusy: 'M9.31 17l2.44-2.39-2.44-2.39 1.12-1.09 2.44 2.39 2.4-2.39 1.12 1.09-2.44 2.39 2.44 2.39-1.12 1.09-2.4-2.39-2.44 2.39-1.12-1.09zM19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V9h14v10zm0-12H5V5h14v2zM7 11h10v2H7z',
  pending: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zM7 11h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z',
  logout: 'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
  sync: 'M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z',
  keyboard: 'M20 5H4c-1.1 0-1.99.9-1.99 2L2 17c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z',
  keyboardAlt: 'M2 6c0-1.1.9-2 2-2h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6zm2 0v12h16V6H4zm2 2v2h2V8H6zm4 0v2h2V8h-2zm4 0v2h2v-2h-2zM6 12v2h2v-2H6zm4 0v2h2v-2h-2zm4 0v2h2v-2h-2z',
  camera: 'M9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
  qr: 'M2 2h8v8H2zm2 2v4h4V4zm10-2h8v8h-8zm2 2v4h4V4zM2 14h8v8H2zm2 2v4h4v-4zm9-3h3v3h-3zm6 0h3v3h-3zm-3 3h3v3h-3zm-3 3h3v3h-3zm6 0h3v3h-3z',
  scan: 'M3 3h6v2H5v4H3zm12 0h6v6h-2V5h-4zM3 15h2v4h4v2H3zm16 0h2v6h-6v-2h4zM7 7h4v4H7zm6 0h4v4h-4zM7 13h4v4H7zm6 0h2v2h-2zm2 2h2v2h-2zm-3 3h3v3h-3zm6 0h3v3h-3zM2 11h20v2H2z',
  scanDoc: 'M2 2v6h2V4h4V2H2zm14 0v2h4v4h2V2h-6zM4 16H2v6h6v-2H4v-4zm16 0v4h-4v2h6v-6h-2zM2 8h2v8H2zm18 0h2v8h-2zM8 2h8v2H8zm0 18h8v2H8zM7 6h10v2H7zm0 4h10v2H7zm0 4h10v2H7z',
  eye: 'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zM12 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  eyeOff: 'M12 7a5 5 0 0 1 4.64 6.83l2.92 2.92A11.8 11.8 0 0 0 23 12c-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16A5 5 0 0 1 12 7zM2 4.27l2.74 2.74A11.8 11.8 0 0 0 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84L19.73 22 21 20.73 3.27 3zM12 17a5 5 0 0 1-4.53-7.14l1.57 1.57-.04.57a3 3 0 0 0 3.57 2.95l1.57 1.57c-.65.3-1.37.48-2.14.48z',
  expand: 'M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z',
  flashOn: 'M7 2v11h3v9l7-12h-4l4-8z',
  flashOff: 'M3.27 3 2 4.27l5 5V13h3v9l3.58-6.14L17.73 20 19 18.73 3.27 3zM17 10h-4l4-8H7v2.18l8.46 8.46L17 10z',
};
const icon = (name, cls = '', color = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"${color ? ` style="color:${color}"` : ''}><path fill-rule="evenodd" d="${ICONS[name]}"/></svg>`;
const iconBtn = (name, act, label, cls = '') => `<button type="button" class="icon-btn ${cls}" data-act="${act}" aria-label="${label}">${icon(name)}</button>`;
/** AppBar: a back arrow only where the screen was pushed (Flutter implies none on the root route). */
const appbar = (title, actions = '', back = true) => `<header class="appbar">${back ? iconBtn('back', 'back', 'Back') : ''}<h1 class="title">${esc(title)}</h1>${actions}</header>`;
/** PrimaryButton (a MaterialButton) and a Material 3 TextButton. */
const pbtn = (label, act, { cls = '', id = '', disabled = false } = {}) => `<button type="${act ? 'button' : 'submit'}" class="pbtn ${cls}"${act ? ` data-act="${act}"` : ''}${id ? ` id="${id}"` : ''}${disabled ? ' disabled' : ''}>${esc(label)}</button>`;
const tbtn = (label, act, cls = '') => `<button type="button" class="tbtn ${cls}" data-act="${act}">${esc(label)}</button>`;

/* ---------- DOM (nothing below runs until boot) ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const current = () => stack[stack.length - 1];
const val = (id) => ($(`#${id}`, current().el)?.value ?? '').trim();
const setError = (id, msg) => {
  const f = $(`[data-field="${id}"]`, current().el);
  if (!f) return;
  f.classList.toggle('bad', !!msg);
  let help = $('.help', f);
  if (!msg) return help?.remove();
  if (!help) { help = document.createElement('div'); help.className = 'help'; f.append(help); }
  help.textContent = msg;
};
const enable = (id, on) => { const b = $(`#${id}`, current().el); if (b) b.disabled = !on; };

function paint(entry) {
  const scroll = [...entry.el.querySelectorAll('.body, .scan-list')].map((el) => [el.className, el.scrollTop]);
  entry.el.innerHTML = SCREENS[entry.name].render(entry.params);
  scroll.forEach(([cls, top]) => { const el = [...entry.el.querySelectorAll('.body, .scan-list')].find((e) => e.className === cls); if (el) el.scrollTop = top; });
  SCREENS[entry.name].mount?.(entry.el, entry.params);
}
/** Re-render the visible screen, keeping scroll position and typed values. */
function refresh() {
  if (!current()) return;
  const entry = current();
  const typed = [...entry.el.querySelectorAll('input[id]')].map((i) => [i.id, i.value]);
  paint(entry);
  typed.forEach(([id, value]) => {
    const input = $(`#${id}`, entry.el);
    if (input && !input.disabled) { input.value = value; input.closest('.field')?.classList.toggle('has-value', !!value); }
  });
}
/** AnimatedCounter: counts to its value in 500ms; a value that did not change since the last paint stays put. */
function animateCounts(el) {
  const seen = current().counts;
  el.querySelectorAll('[data-counter]').forEach((node) => {
    const value = +node.dataset.count, from = seen[node.dataset.counter] ?? 0;
    seen[node.dataset.counter] = value;
    if (from === value) return;
    const start = performance.now();
    const step = (now) => {
      if (!node.isConnected) return;
      const p = Math.min(1, (now - start) / 500);
      node.textContent = Math.round(from + (value - from) * p);
      if (p < 1) requestAnimationFrame(step);
    };
    node.textContent = from;
    requestAnimationFrame(step);
    setTimeout(() => { if (node.isConnected) node.textContent = value; }, 600); // a tab that draws no frames still ends on the number
  });
}
function mountScreen(name, params, animate) {
  const el = document.createElement('section');
  el.className = 'screen';
  if (animate) el.classList.add('enter');
  el.dataset.screen = name;
  $('#screens').append(el);
  const entry = { name, params, el, counts: {} };
  stack.push(entry);
  SCREENS[name].enter?.(el, params); // the screen starts from its own state, not from what its last visit left
  paint(entry);
  stack.slice(0, -1).forEach((s) => { s.el.inert = true; });
  window.onNavigate?.(name);
}
const drop = (entry) => { SCREENS[entry.name].leave?.(); entry.el.remove(); };
const settleCamera = () => CAMERA?.cancel();
function go(name, params = {}) {
  closeOverlays(); settleCamera();
  mountScreen(name, params, stack.length > 0);
}
function replace(name, params = {}) {
  closeOverlays(); settleCamera();
  drop(stack.pop());
  mountScreen(name, params, true);
}
/** Clear the stack (navigateToAndClearStack). */
function reset(name, params = {}) {
  closeOverlays(); settleCamera();
  stack.splice(0).forEach(drop);
  mountScreen(name, params, false);
}
function pop() {
  if (stack.length < 2) return snack('Back again would close the app');
  const leaving = stack.pop();
  leaving.el.classList.add('leave');
  setTimeout(() => drop(leaving), 240);
  current().el.inert = false;
  refresh();
  window.onNavigate?.(current().name);
}
/** The system back button: closes the scanner or the top dialog, else the current screen decides (qr_page has a PopScope). */
function back() {
  if (CAMERA) return CAMERA.cancel();
  const top = $('#overlays').lastElementChild;
  if (top) { if (!top.dataset.locked) top.remove(); return; }
  const screen = SCREENS[current().name];
  if (screen.acts?.back) return screen.acts.back();
  pop();
}

/* ---------- overlays ---------- */
function overlay(html, cls = '', { dismiss = true, locked = false } = {}) {
  const el = document.createElement('div');
  el.className = `scrim ${cls}`;
  if (locked) el.dataset.locked = '1';
  el.innerHTML = html;
  if (dismiss) el.addEventListener('click', (e) => { if (e.target === el) el.remove(); });
  $('#overlays').append(el);
  return el;
}
const sheet = (html, dismiss = true) => overlay(`<div class="sheet">${html}</div>`, '', { dismiss, locked: !dismiss });
// inset: 'wide' for Dialog(insetPadding: horizontal 20), 'edge' for AlertDialog(insetPadding: zero)
const dialog = (html, cls = '', inset = '') => overlay(`<div class="dialog ${cls}" role="dialog" aria-modal="true">${html}</div>`, `center-box ${inset}`, { dismiss: false });
const closeOverlays = () => { $('#overlays').innerHTML = ''; };
let loadingEl;
/** showLoadingDialog / dismissLoadingDialog */
function loading(on) {
  if (on && loadingEl) return;
  loadingEl?.remove(); loadingEl = null;
  if (on) loadingEl = overlay('<div class="ring"></div>', 'center-box loading', { dismiss: false });
}
let snackTimer;
function snack(message) {
  const el = $('#snackbar');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(snackTimer);
  snackTimer = setTimeout(() => el.classList.remove('show'), 2000);
}
let audio;
/** audioplayers: success.wav for a valid ticket, error.wav for everything else. */
function playSound(ok) {
  audio ??= new Audio();
  audio.pause();
  audio.src = `assets/sounds/${ok ? 'success' : 'error'}.wav`;
  audio.play().catch(() => {});
}

/* ---------- global actions ---------- */
const stack = []; // { name, params, el, counts }
const ACTS = {
  back,
  close: () => $('#overlays').lastElementChild?.remove(),
};
