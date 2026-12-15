// Event wiring and the control panel around the phone. Not part of the app.
const DEVICES = { 'Pixel / iPhone 14 — 390×844': [390, 844], 'Compact — 360×740': [360, 740], 'Large — 430×932': [430, 932] };

// [screen, label, needs login, tab]
const SCREEN_LIST = [
  ['Start', [['splash', 'Splash'], ['onboard', 'Onboarding'], ['login', 'Login'], ['forget', 'Forgot password'], ['confirmReset', 'New password'], ['resetSuccess', 'Reset success']]],
  ['Sign up', [['signup', 'Register'], ['emailOtp', 'Email OTP'], ['emailVerified', 'Email verified'], ['phoneOtp', 'Phone OTP'], ['phoneVerified', 'Phone verified'], ['setPassword', 'Set password']]],
  ['Buy', [['home', 'Events', 0, 0], ['event', 'Event details'], ['booking', 'Ticket selection', 1], ['selectSeats', 'Seat selection', 1], ['payment', 'Payment', 1]]],
  ['My tickets', [['home', 'Booking list', 1, 1], ['bookingDetails', 'Booking details', 1], ['paymentDetails', 'Payment details', 1]]],
  ['More', [['home', 'Pricing', 0, 2], ['home', 'Gallery', 0, 3], ['home', 'Profile', 1, 4], ['settings', 'Settings']]],
  ['Support', [['contact', 'Contact us', 1], ['issues', 'Issues', 1], ['report', 'Report issue', 1], ['chat', 'Issue chat', 1]]],
];

function jump(name, needsLogin, tab) {
  if (needsLogin) S.loggedIn = true;
  if (name === 'splash' || name === 'onboard') return reset(name);
  if (name === 'home') return goHome(tab);
  S.tab = 0;
  reset('home');
  if (name === 'selectSeats') picking = [...draftBooking.seats];
  go(name, name === 'report' ? { orderId: S.bookings[1]?.orderId } : {});
}

const SIM = {
  nextStatus: () => {
    const next = { pending: 'paid', paid: 'requested', requested: 'generated' };
    const b = S.bookings.find((x) => next[x.status]);
    if (!b) return snack('No booking left to advance');
    b.status = next[b.status];
    refresh();
    snack(`${b.orderId} is now ${b.status}`);
  },
  adminReply: () => {
    const i = S.issues[0];
    if (!i) return snack('No issue yet');
    i.messages.push({ me: false, name: 'Support Admin', text: 'We have updated your booking. Please check again.', time: new Date() });
    i.updatedAt = new Date();
    refresh();
    snack('Admin replied');
  },
  resolveIssue: () => {
    if (!S.issues[0]) return snack('No issue yet');
    S.issues[0].status = 'Resolved';
    refresh();
    snack('Issue resolved');
  },
};

function renderPanel() {
  const toggle = (key, label) => `<button data-toggle="${key}" class="${S[key] ? 'on' : ''}">${label}</button>`;
  $('#panel').innerHTML = `<h1>GoBCB User App</h1><p>Clickable HTML emulator built from the Flutter screens. All data is fake.</p>
    <h2>Demo credentials</h2><dl><dt>Phone</dt><dd>${DEMO.phone}</dd><dt>Password</dt><dd>${esc(S.password)}</dd><dt>OTP</dt><dd>${DEMO.otp}</dd><dt>Promo</dt><dd>${DEMO.promo}</dd></dl>
    <h2>Device</h2><select id="deviceSize" aria-label="Device size">${Object.keys(DEVICES).map((d) => `<option${d === device ? ' selected' : ''}>${d}</option>`).join('')}</select>
    <h2>User state</h2><div class="group">${toggle('loggedIn', 'Logged in')}${toggle('profileComplete', 'Profile complete')}${toggle('oneId', 'OneID user')}</div>
    <h2>Server simulation</h2><div class="group"><button data-sim="nextStatus">Advance ticket status</button><button data-sim="adminReply">Admin reply</button><button data-sim="resolveIssue">Resolve issue</button><button data-sim="reset">Reset demo</button></div>
    ${SCREEN_LIST.map(([group, items]) => `<h2>${group}</h2><div class="group">${items.map(([name, label, login = 0, tab = -1]) =>
      `<button data-jump="${name}" data-login="${login}" data-tab="${tab}" class="${current()?.name === name && (name !== 'home' || S.tab === tab) ? 'on' : ''}">${label}</button>`).join('')}</div>`).join('')}`;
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
  if (!target.matches('.btn, .btn-outline, .icon-btn')) return;
  const r = target.getBoundingClientRect();
  const scale = r.width / target.offsetWidth || 1;
  const size = Math.max(target.offsetWidth, target.offsetHeight) * 2;
  const dot = document.createElement('span');
  dot.className = 'ripple';
  dot.style.cssText = `width:${size}px;height:${size}px;left:${(e.clientX - r.left) / scale - size / 2}px;top:${(e.clientY - r.top) / scale - size / 2}px`;
  target.style.position ||= 'relative';
  target.append(dot);
  setTimeout(() => dot.remove(), 450);
}

/** data-act="name:arg" -> current screen's or global action. */
function act(value, el) {
  const colon = value.indexOf(':');
  const name = colon < 0 ? value : value.slice(0, colon);
  ACTS[name]?.(colon < 0 ? undefined : value.slice(colon + 1), el);
}
function onInput(e) {
  const el = e.target.closest('[data-input]');
  if (!el) return;
  if (el.dataset.input === 'f') return filterInput(el);
  el.closest('.field')?.classList.toggle('has-value', !!el.value);
  const count = el.closest('.field')?.querySelector('.count');
  if (count) count.textContent = `${el.value.length}/${el.maxLength}`;
  SCREENS[current().name].input?.(el.dataset.input, el.value, el);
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
  $('#hw-back').onclick = () => { back(); renderPanel(); };
  $('#hw-home').onclick = () => { goHome(0); renderPanel(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { back(); renderPanel(); } });

  $('#panel').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.jump) jump(b.dataset.jump, +b.dataset.login, +b.dataset.tab);
    if (b.dataset.toggle) { S[b.dataset.toggle] = !S[b.dataset.toggle]; refresh(); }
    if (b.dataset.sim === 'reset') { S = freshState(); draftBooking = newDraft(EVENTS[0].id); filter = emptyFilter(); program = 'All'; reset('splash'); }
    else if (b.dataset.sim) SIM[b.dataset.sim]();
    renderPanel();
  });
  $('#panel').addEventListener('change', (e) => { if (e.target.id === 'deviceSize') { device = e.target.value; fit(); } });

  window.onNavigate = renderPanel;
  addEventListener('resize', fit);
  const clock = () => { const d = new Date(); $('#clock').textContent = `${d.getHours() % 12 || 12}:${pad2(d.getMinutes())}`; };
  clock();
  setInterval(clock, 15000);
  fit();
  // ?screen=booking opens a screen directly, handy for sharing links and screenshots
  const wanted = new URLSearchParams(location.search).get('screen');
  const item = SCREEN_LIST.flatMap(([, items]) => items).find(([name]) => name === wanted);
  if (item) jump(item[0], item[2] ?? 0, item[3] ?? 0);
  else reset(wanted && SCREENS[wanted] ? wanted : 'splash');
}
boot();
