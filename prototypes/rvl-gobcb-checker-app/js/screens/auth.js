// feature/splash, feature/sign_in
let splashTimer;
let pass = { value: '', touched: false, shown: false };

SCREENS.splash = {
  render: () => `<div class="splash" data-act="splashNow">
    <div class="mid"><img src="assets/images/checker_splash.png" alt=""><h1 class="t-headm">Ticket Checker</h1></div>
    <p class="t-bodys version">App version: ${APP.version}, Build ${APP.buildNumber}</p></div>`,
  enter: (el) => { splashTimer = setTimeout(() => splashNext(el), 400); },
  leave: () => clearTimeout(splashTimer),
  // Tapping the splash skips the wait; the app itself has no such control.
  acts: { splashNow: () => reset(S.session ? 'eventPage' : 'signIn') },
};
/** SplashViewModel._initData: version check, a second's pause, then on to the next screen. */
async function splashNext(el) {
  const info = await getAppInfo();
  if (current()?.el !== el) return;
  if (updateRequired(info)) return showUpdateSheet();
  await wait(1000);
  if (current()?.el === el) reset(S.session ? 'eventPage' : 'signIn');
}
/** BaseAdaptiveUiState._showBottomSheet with MessageType.error: nothing dismisses it but its button. */
function showUpdateSheet() {
  sheet(`<div class="circle">${icon('error')}</div><h2 class="t-titlel">${esc(t('update_required'))}</h2>
    <p class="t-bodys">${esc(t('please_update_the_app'))}</p>${pbtn(t('update_now'), 'openStore', { cls: 'block' })}`, false);
}
ACTS.openStore = () => snack(`Opens the store page ${API.remote.appLink}`);

const phoneInput = () => `<div class="field float" data-field="phone"><div class="box"><span class="pre">+880 </span><input id="phone" data-input="phone" type="tel" inputmode="numeric" autocomplete="off" placeholder="${esc(t('auth_phone_editing_field_hint_text'))}"><label for="phone">${esc(t('auth_phone_editing_field_label_text'))}</label></div></div>`;
/** The password field shows its error once it has had focus (selection.baseOffset != -1); the phone field never does. */
const passwordInput = () => {
  const error = pass.touched ? passwordErrorText(pass.value) : '';
  return `<div class="field${pass.value ? ' has-value' : ''}${error ? ' bad' : ''}" data-field="password"><div class="box"><input id="password" data-input="password" type="${pass.shown ? 'text' : 'password'}" autocomplete="off" placeholder="${esc(t('auth_password_hint_text'))}"><label for="password">${esc(t('auth_password_label_text'))}</label>${iconBtn(pass.shown ? 'eyeOff' : 'eye', 'eye', 'Show password')}</div>${error ? `<div class="help">${esc(error)}</div>` : ''}</div>`;
};
SCREENS.signIn = {
  enter: () => { pass = { value: '', touched: false, shown: false }; },
  render: () => `<div class="body"><form class="signin" data-submit="signIn">
    <h1 class="t-titlel b">${esc(t('login__title_text'))}</h1>
    <div class="mt40">${phoneInput()}</div>
    <div class="mt24">${passwordInput()}</div>
    ${pbtn(t('login__login_btn_text'), '', { cls: 'block mt40' })}
    <div class="powered">${esc(t('powered_by_text'))}<img src="assets/images/rvl_logo.svg" alt="Red Velvet"></div>
  </form></div>`,
  mount: (el) => $('#password', el).addEventListener('focus', () => {
    if (pass.touched) return;
    pass.touched = true;
    setError('password', passwordErrorText(pass.value));
  }),
  input: (id, v, el) => {
    if (id === 'password') { pass.value = el.value; setError('password', passwordErrorText(el.value)); return; }
    // PhoneNumberTextField: digits only, 14 at most, then _formatPhoneNumber
    let f = el.value.replace(/\D/g, '').slice(0, 14);
    if (f.startsWith('0')) f = f.slice(1); else if (f.startsWith('880')) f = f.slice(3); else if (f.startsWith('+880')) f = f.slice(4);
    el.value = f.slice(0, 10);
  },
  acts: {
    signIn: async () => {
      const phone = val('phone'), password = $('#password', current().el).value;
      if (!phoneValid(phone) || !passwordValid(password)) return snack(t('error_please_fill_up_all_fields'));
      if (updateRequired(await getAppInfo())) return showUpdateSheet();
      try {
        S.session = await loadData(() => API.login(`+880${phone}`, password));
        reset('eventPage');
      } catch (e) { /* loadData already said why */ }
    },
    eye: (arg, el) => {
      const input = $('#password', current().el);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      $('path', el).setAttribute('d', ICONS[show ? 'eyeOff' : 'eye']);
    },
  },
};
