// feature/profile, settings
let profileSection = 'details';
let editing = false;
let passwordEditing = false;

function detailsSection() {
  const u = S.user;
  const complete = S.profileComplete;
  const canEdit = editing && !complete;
  const input = (id, label, value, off, more = {}) => field({ id, label, value, off, cls: 'r8 compact', ...more });
  const warning = !complete && !S.oneId ? `<div class="row g8" style="padding:8px 12px;border-radius:8px;background:var(--error-bg);color:var(--error);margin-bottom:8px"><span style="width:28px;display:flex">${SVG.sold_out_icon}</span><span class="grow">${esc(t('your_profile_is_not_completed'))}</span></div>` : '';
  const editBtn = !complete && !S.oneId ? `<button class="btn-outline compact${editing ? ' danger' : ''}" data-act="editDetails" style="padding:4px 10px;font-size:16px;border-radius:8px">${esc(t(editing ? 'cancel' : 'edit'))}</button>` : '';
  const idSelect = `<div class="field r8 compact float${canEdit ? '' : ' off'}" style="flex:1"><div class="box"><select id="idType" aria-label="${esc(t('verification_type_editing_field_label_text'))}"${canEdit ? '' : ' disabled'}>
      ${[['', ''], ['national_id', t('national_id')], ['passport', t('passport')]].map(([v, label]) => `<option value="${v}"${u.idType === v ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select>
      <label>${esc(t('verification_type_editing_field_label_text'))}</label></div></div>`;
  const extra = S.oneId ? '' : `${input('dob', t('date_of_birth_editing_field_label_text'), u.dob, !canEdit, { type: 'date', cls: 'r8 compact float' })}
      <div class="row g16" style="align-items:flex-start">${idSelect}<div style="flex:1">${input('idNumber', t('verification_id_editing_field_label_text'), u.idNumber, !canEdit)}</div></div>
      ${input('address', t('address_editing_field_label_text'), u.address, !canEdit)}`;
  return `<div class="card pad-20">${warning}<div class="row between"><h2 class="t-18" style="font-weight:500">${esc(t('personal_information'))}</h2>${editBtn}</div>
    <div class="col g12" style="margin-top:20px">${input('pname', t('full_name'), u.name, true)}${input('pphone', t('phone_number'), u.phone, true)}${input('pemail', t('email'), u.email, true)}${extra}</div>
    ${canEdit ? `<div style="margin-top:20px">${btn(t('save_changes'), 'saveProfile')}</div>` : ''}</div>`;
}
ACTS.editDetails = () => { editing = !editing; refresh(); };
ACTS.saveProfile = () => {
  const next = { dob: val('dob'), idType: val('idType'), idNumber: val('idNumber'), address: val('address') };
  if (!next.dob) return snack(t('dob_field_empty_error_text'), 'error');
  if (!next.idType || !next.address) return snack(t('error_please_fill_up_all_fields'), 'error');
  if (!(next.idType === 'national_id' ? /^\d{10}$|^\d{13}$|^\d{17}$/ : /^[A-Z0-9]{7,9}$/i).test(next.idNumber)) return snack(t('verification_id_invalid_error_text_id'), 'error');
  Object.assign(S.user, next);
  S.profileComplete = true;
  editing = false;
  refresh();
  snack(t('successfully_updated_profile'), 'success');
};

function passwordSection() {
  const input = (id, key) => field({ id, label: t(key), type: 'password', off: !passwordEditing, cls: 'r8 compact' });
  return `<div class="card pad-20"><div class="row between"><h2 class="t-18" style="font-weight:500">${esc(t('password'))}</h2>
      ${passwordEditing ? '' : `<button class="btn-outline compact" data-act="editPassword" style="padding:4px 10px;font-size:16px;border-radius:8px">${esc(t('edit'))}</button>`}</div>
    <div class="col g16" style="margin-top:20px">${input('oldpass', 'old_password')}${input('newpass', 'new_password')}${input('confpass', 'confirm_new_password')}</div>
    ${passwordEditing ? `<div style="margin-top:20px">${btn(t('update_password'), 'updatePassword', { id: 'next', disabled: true })}</div>` : ''}</div>`;
}
ACTS.editPassword = () => { passwordEditing = true; refresh(); };
ACTS.updatePassword = () => {
  if (val('oldpass') !== S.password) return snack(t('incorrect_password'), 'error');
  if (val('newpass') === S.password) return snack(t('password_cannot_be_same'), 'error');
  S.password = val('newpass');
  passwordEditing = false;
  paint(current());
  snack(t('password_update_success'), 'success');
};

function othersSection() {
  return `<div class="card pad-20"><h2 class="t-18" style="font-weight:500;margin-bottom:16px">${esc(t('others'))}</h2>
    <div class="list-tile" style="background:#005b960c">${icon('language')}<span class="t-med grow">${esc(t('language'))}</span>
      <div class="switcher ${S.lang}"><i></i>${['en', 'bn'].map((l) => `<button data-act="lang:${l}" class="${S.lang === l ? 'on' : ''}">${l.toUpperCase()}</button>`).join('')}</div></div>
    <button class="list-tile" data-act="deleteSheet" style="background:#ba1a1a0c;width:100%;margin-top:12px;text-align:left"><span style="color:var(--error);display:flex">${icon('delete')}</span><span class="t-med">${esc(t('profile_account_deletion'))}</span></button></div>`;
}
ACTS.lang = (l) => {
  S.lang = l;
  stack.forEach(paint);
};
ACTS.deleteSheet = () => sheet(`<div class="pad-24 center"><div class="circle red"><span style="transform:scale(2.6);display:flex">${icon('delete')}</span></div>
  <h2 class="t-large" style="color:var(--error);margin-top:8px">${esc(t('warning_message_account_deletion1'))}</h2>
  <p class="t2" style="margin:16px 0 24px">${esc(t('warning_message_account_deletion2'))}</p>
  ${btn(t('profile_account_deletion'), 'deleteAccount', { cls: 'block danger' })}<div style="height:12px"></div>${outlineBtn(t('cancel'), 'close', 'block danger')}</div>`);
ACTS.deleteAccount = () => {
  const { lang } = S;
  S = { ...freshState(), lang };
  reset('onboard');
  snack('Demo account deleted and demo data restored');
};

function profileTab() {
  if (S.oneId && profileSection === 'password') profileSection = 'details';
  const u = S.user;
  const sections = { details: detailsSection, password: passwordSection, others: othersSection };
  const tabs = Object.keys(sections).filter((k) => !(S.oneId && k === 'password'));
  return appbar(t('profile'), { back: false, center: true, actions: iconBtn('more', 'profileMenu', 'More') }) + scroll(`
    <div class="card row g12" style="margin:12px 24px 0;padding:22px 10px"><div class="avatar">${icon('person')}</div>
      <div class="grow"><p class="row g4 t-med b">${esc(u.name)} <span style="color:var(--primary);display:flex">${icon('verified', 'sm')}</span>${S.oneId ? `<span class="chip" style="background:#005b9614;color:var(--primary);border-radius:14px;padding:2px 8px">${esc(t('oneId'))}</span>` : ''}</p>
        <p class="muted b" style="overflow-wrap:anywhere">${esc(u.email)}</p></div></div>
    <div class="tabs" style="margin:20px 20px 0">${tabs.map((k) => `<button data-act="section:${k}" class="${k === profileSection ? 'on' : ''}">${esc(t(k))}</button>`).join('')}</div>
    <div style="padding:20px 16px">${sections[profileSection]()}</div>`);
}
ACTS.section = (k) => { profileSection = k; editing = false; passwordEditing = false; refresh(); };
/** Live validation for the password tab; it lives on the home screen. */
function profileInput(id, value) {
  if (!['oldpass', 'newpass', 'confpass'].includes(id)) return;
  if (id === 'newpass') setError('newpass', passwordError(value));
  setError('confpass', val('confpass') && val('confpass') !== val('newpass') ? t('password_not_matched_error') : '');
  enable('next', val('oldpass') && !passwordError(val('newpass')) && val('newpass') === val('confpass'));
}
SCREENS.home.input = profileInput;

ACTS.profileMenu = (_, el) => menu(el, `
  <button data-act="go:contact"><span class="muted">${icon('message')}</span>${esc(t('contact_us'))}</button>
  <button data-act="go:issues"><span class="muted">${icon('error')}</span>${esc(t('issues'))}</button>
  <button data-act="logoutDialog" style="color:var(--error)"><img src="assets/logout.svg" alt="" style="width:24px">${esc(t('logout'))}</button>`);
ACTS.logoutDialog = () => {
  closeOverlays();
  dialog(`<div class="circle red" style="width:72px;height:72px"><img src="assets/logout.svg" alt="" style="width:36px"></div>
    <h2 class="t-20 center" style="margin:16px 0 24px">${esc(t('sign_out_confirmation_message'))}</h2>
    <div class="row g12">${btn(t('logout'), 'logout', { cls: 'grow danger compact' })}${btn(t('cancel'), 'close', { cls: 'grow compact' })}</div>`);
};
ACTS.logout = () => { S.loggedIn = false; S.oneId = false; S.tab = 0; profileSection = 'details'; reset('onboard'); };

SCREENS.settings = {
  render: () => {
    const tile = (title, options) => `<details class="card tile" open><summary><span class="t-med" style="color:var(--primary)">${esc(title)}</span>${icon('down')}</summary>${options}</details>`;
    const radio = (label, name, checked, act) => `<label class="row between" style="padding:12px 24px;color:var(--primary)">${esc(label)}<input type="radio" name="${name}" data-act="${act}"${checked ? ' checked' : ''}></label>`;
    return `<div style="height:8px"></div>` + scroll(
      tile(t('theme'), ['system_default', 'light_theme', 'dark_theme'].map((k, i) => radio(t(k), 'theme', i === 0, 'themeNote')).join(''))
      + tile(t('language'), ['en', 'bn'].map((l) => radio(t(l), 'lang', S.lang === l, `lang:${l}`)).join('')));
  },
};
ACTS.themeNote = () => snack('The app currently uses its light theme for every option');
