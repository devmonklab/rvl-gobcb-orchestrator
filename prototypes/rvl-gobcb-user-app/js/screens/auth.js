// feature/splash, feature/onboard, feature/auth
const poweredBy = () => `<div class="row center g4">${esc(t('powered_by_text'))} <img src="assets/rvl_logo.svg" alt="RedVelvet" style="height:22px"></div>`;
const legal = (key) => `<p class="legal">${esc(t(key))}<a data-act="go:legal">${esc(t('terms_of_service'))}</a>, <a data-act="go:legal">${esc(t('privacy_policy'))}</a>, <a data-act="go:legal">${esc(t('icc_anti_discrimination_code'))}</a> ${esc(t('and'))} <a data-act="go:legal">${esc(t('icc_anti_discrimination_code'))}</a></p>`;
const phoneInput = (id = 'phone', value = '') => field({ id, label: t('auth_phone_editing_field_label_text'), hint: t('auth_phone_editing_field_hint_text'), type: 'tel', prefix: '+880', max: 10, counter: true, value });
const passInput = (id, label = t('auth_password_label_text'), hint = t('auth_password_hint_text')) => field({ id, label, hint, type: 'password' });
const confirmInput = (id) => passInput(id, t('auth_confirm_password_editing_field_label_text'), t('auth_confirm_password_editing_field_hint_text'));

SCREENS.splash = {
  render: () => `<div class="splash" data-act="splashDone">
    <div class="mid"><img src="assets/logo.png" alt="BCB"><img src="assets/bcb_text.svg" alt="Bangladesh Cricket Board"></div>
    <p class="t-xs pad">App version: 2.3.3, Build 124</p></div>`,
  mount: (el) => setTimeout(() => { if (current()?.el === el) ACTS.splashDone(); }, 1800),
};
ACTS.splashDone = () => reset(S.loggedIn ? 'home' : 'onboard');

SCREENS.onboard = {
  render: () => `<div class="onboard">
    <svg width="0" height="0" style="position:absolute"><clipPath id="onboard-curve" clipPathUnits="objectBoundingBox"><path d="M0,.15 Q.5,-.05 1,.15 L1,1 L0,1 Z"/></clipPath></svg>
    <div class="top"><img src="assets/logo.png" alt="BCB" style="max-height:70%"><img src="assets/bcb_text.svg" alt="Bangladesh Cricket Board"></div>
    <div class="bottom">
      <button data-act="guest">${esc(t('continue_as_guest'))}</button>
      <button class="ghost" data-act="go:login" style="margin-top:8px">${esc(t('login'))}</button>
      <button class="solid" data-act="go:signup">${esc(t('auth_register_button_text'))}</button>
    </div></div>`,
};
ACTS.guest = () => goHome(0);

SCREENS.login = {
  render: () => scroll(`<div class="col pad-20" style="padding-block:32px 24px">
    <h1 class="t-large b">${esc(t('login__title_text'))}</h1>
    <p class="t-small t2" style="margin:4px 0 40px">${esc(t('sign_in_to_purchase_ticket'))}</p>
    <form class="col g24" data-submit="login">${phoneInput()}${passInput('password')}<button hidden></button></form>
    <div style="text-align:right;margin:8px 0"><button class="link" data-act="go:forget">${esc(t('login__forgot_password_text'))}</button></div>
    <div class="col g16">
      ${btn(t('login__login_btn_text'), 'login')}
      <p class="center t-small">${esc(t('or'))}</p>
      ${outlineBtn(t('login_with_oneid'), 'oneid')}
      <p class="row center">${esc(t('dont_have_account'))}<button class="link" data-act="go:signup" style="color:var(--success)">${esc(t('signUp'))}</button></p>
    </div>
    <div class="col g40" style="margin-top:24px">${legal('by_signing_in_you_agree_to_our')}${poweredBy()}</div>
  </div>`),
  input: (id, v) => setError(id, id === 'phone' ? phoneError(v) : passwordError(v)),
};
ACTS.login = () => {
  const phone = val('phone');
  const password = val('password');
  setError('phone', phoneError(phone));
  setError('password', password ? '' : t('password_empty_error'));
  if (phoneError(phone) || !password) return;
  if (phone !== S.user.phone || password !== S.password) return snack(t('incorrect_phone_number_or_password'), 'error');
  S.loggedIn = true;
  S.oneId = false;
  goHome(0);
};
ACTS.oneid = () => {
  S.loggedIn = true;
  S.oneId = true;
  goHome(0);
};

SCREENS.signup = {
  render: () => `<header class="appbar">${iconBtn('back', 'back', 'Back')}<h1 class="title">${esc(t('auth_register_button_text'))}</h1></header>` + scroll(`<div class="col g24" style="padding:16px 24px 24px">
    <div><h2 class="t-20">${esc(t('welcome_to_eTicket_platform_text'))}</h2><p class="t-med" style="color:#637381;margin-top:8px">${esc(t('your_ticket_is_just_a_click_away_text'))}</p></div>
    <div style="height:0"></div>
    ${field({ id: 'name', label: t('auth_name_editing_field_label_text'), hint: t('auth_name_editing_field_hint_text') })}
    ${field({ id: 'email', label: t('auth_email_editing_field_label_text'), hint: t('auth_email_editing_field_hint_text'), type: 'email' })}
    ${phoneInput()}
    <div class="check"><input type="checkbox" id="terms" data-input="terms" aria-label="Accept terms">${legal('by_signing_up_you_agree_to_our')}</div>
    ${btn(t('next_button_label'), 'signupNext', { id: 'next', disabled: true })}
    <p class="row center g4 t2" style="font-weight:500">${esc(t('have_account'))} <a data-act="go:login" style="color:var(--success);font-weight:800">${esc(t('login'))}</a></p>
    ${poweredBy()}</div>`),
  input: (id, v) => {
    if (id === 'name') setError('name', v ? '' : t('auth_name_field_empty_error_text'));
    if (id === 'email') setError('email', emailError(v));
    if (id === 'phone') setError('phone', phoneError(v));
    enable('next', val('name') && !emailError(val('email')) && !phoneError(val('phone')) && $('#terms', current().el).checked);
  },
};
let registration = { name: SEED.demo.user.name, email: SEED.demo.user.email, phone: DEMO.phone };
ACTS.signupNext = () => {
  registration = { name: val('name'), email: val('email'), phone: val('phone') };
  go('emailOtp');
};

// email OTP and phone OTP share a layout
function otpScreen(title, body, sentTo, verifyAct) {
  return {
    render: () => scroll(`<div class="col g16" style="padding:32px 24px">
      <h1 class="t-large">${esc(title())}</h1><p class="t-small">${esc(body())}</p><p style="font-size:16px">${esc(sentTo())}</p>
      <div class="otp">${[0, 1, 2, 3, 4, 5].map((i) => `<input id="otp${i}" data-input="otp${i}" maxlength="1" inputmode="numeric" placeholder="-" aria-label="Digit ${i + 1}">`).join('')}</div>
      ${btn(t('verify'), verifyAct)}
      <p class="row center t-small">${esc(t('do_not_have_a_code_text'))} <button class="link muted" id="resend" data-act="resend" disabled></button></p></div>`),
    input: (id, v) => { if (v) $(`#otp${+id.slice(3) + 1}`, current().el)?.focus(); },
    mount: (el) => countdown(el),
  };
}
function countdown(el) {
  let left = 120;
  const tick = () => {
    const resend = $('#resend', el);
    if (!resend?.isConnected) return;
    resend.disabled = left > 0;
    resend.style.color = left > 0 ? 'var(--grey)' : '#4caf50';
    resend.textContent = left > 0 ? `${t('resend_in_text')} ${left}s` : t('resend_code_text');
    if (left-- > 0) setTimeout(tick, 1000);
  };
  tick();
  $('input', el)?.focus({ preventScroll: true });
}
ACTS.resend = () => { snack(`Demo OTP: ${DEMO.otp}`); countdown(current().el); };
const typedOtp = () => [0, 1, 2, 3, 4, 5].map((i) => val(`otp${i}`)).join('');
const checkOtp = (next) => {
  if (typedOtp() !== DEMO.otp) return snack(t('error__invalid_otp'), 'error');
  replace(next);
};

SCREENS.emailOtp = otpScreen(() => t('please_check_your_email_text'), () => t('we_have_emailed_confirmation_code_to_your_email_text'), () => `${t('we_sent_it_to_text')} ${registration.email}`, 'verifyEmail');
SCREENS.phoneOtp = otpScreen(() => t('please_check_your_phone_number_text'), () => t('we_have_sent_confirmation_code_to_your_phone_number_text'), () => `We send it to ${registration.phone}`, 'verifyPhone');
ACTS.verifyEmail = () => checkOtp('emailVerified');
ACTS.verifyPhone = () => checkOtp('phoneVerified');

function successScreen(titleKey, messageKey, buttonKey, act) {
  return {
    render: () => scroll(`<div class="center-state"><img src="assets/verified_icon.svg" alt="">
      <h1 class="t-head" style="margin-top:32px">${esc(t(titleKey))}</h1><p style="margin:4px 0 40px">${esc(t(messageKey))}</p>
      ${btn(t(buttonKey), act)}</div>`),
  };
}
SCREENS.emailVerified = successScreen('email_verification_success_title', 'email_verification_success_message', 'next_button_label', 'toPhoneOtp');
SCREENS.phoneVerified = successScreen('phone_number_verification_title', 'phone_number_verification_message', 'next_button_label', 'toSetPassword');
SCREENS.resetSuccess = successScreen('password_reset__successful_title', 'password_reset__successful_message', 'login', 'toLogin');
ACTS.toPhoneOtp = () => replace('phoneOtp');
ACTS.toSetPassword = () => replace('setPassword');
ACTS.toLogin = () => reset('login');

function passwordPairInput(id, v) {
  if (id === 'newpass') setError('newpass', passwordError(v));
  setError('confpass', val('confpass') && val('confpass') !== val('newpass') ? t('auth_passwords_do_not_match_error_text') : '');
}
const passwordPairOk = () => !passwordError(val('newpass')) && val('newpass') === val('confpass');

SCREENS.setPassword = {
  render: () => scroll(`<div class="col pad"><h1 class="t-headm">${esc(t('auth_password_title_text'))}</h1>
    <div class="col g16" style="margin:48px 0">${passInput('newpass')}${confirmInput('confpass')}</div>
    ${btn(t('auth_register_button_text'), 'register', { id: 'next', disabled: true })}</div>`),
  input: (id, v) => { passwordPairInput(id, v); enable('next', passwordPairOk()); },
};
ACTS.register = () => {
  Object.assign(S.user, { ...registration, dob: '', idType: '', idNumber: '', address: '' });
  S.password = val('newpass');
  S.profileComplete = false;
  S.bookings = [];
  S.issues = [];
  reset('login');
  snack(t('successfully_registered'), 'success');
};

SCREENS.forget = {
  render: () => appbar(t('forget_password_title')) + scroll(`<div class="col g24 pad" style="padding-top:32px">${phoneInput()}${btn(t('resetPassword'), 'sendCode')}</div>`),
  input: (id, v) => setError(id, phoneError(v)),
};
ACTS.sendCode = () => {
  const phone = val('phone');
  setError('phone', phoneError(phone));
  if (phoneError(phone)) return;
  go('confirmReset');
  snack(`Demo OTP: ${DEMO.otp}`);
};

SCREENS.confirmReset = {
  render: () => appbar(t('confirm_new_password')) + scroll(`<div class="col g16 pad">
    ${field({ id: 'otp', label: t('otp_text'), type: 'tel', max: 6, counter: true })}${passInput('newpass')}${confirmInput('confpass')}
    ${btn(t('submit'), 'confirmReset', { id: 'next', disabled: true })}
    <p class="row center t-small">${esc(t('do_not_have_a_code_text'))} <button class="link muted" id="resend" data-act="resend" disabled></button></p></div>`),
  input: (id, v) => { if (id !== 'otp') passwordPairInput(id, v); enable('next', val('otp').length === 6 && passwordPairOk()); },
  mount: (el) => countdown(el),
};
ACTS.confirmReset = () => {
  if (val('otp') !== DEMO.otp) return snack(t('error__invalid_otp'), 'error');
  S.password = val('newpass');
  reset('resetSuccess');
};

SCREENS.legal = {
  render: () => appbar(t('terms_of_service')) + scroll(`<div class="pad"><p class="t2">The app opens this document from the server. It is not part of the Flutter source, so the prototype shows a placeholder.</p></div>`),
};
