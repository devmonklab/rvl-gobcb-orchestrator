// SANDBOX-ONLY. A floating "Demo" panel: credentials, promo codes, and switches for states that
// otherwise take days or an admin to reach. Plain DOM so no portal template changes.
import { DEMO_USER, OTP, availabilityOf, load, reset, save, seed } from './db';

export function mountDemoPanel(): void {
  if (window.name === 'OneID Login') return;
  const box = document.createElement('details');
  box.id = 'sandbox-panel';
  box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2000;background:#fff;color:#122;border:2px solid #006a4e;border-radius:10px;font:13px/1.5 Arial,sans-serif;max-width:min(340px,92vw);max-height:80vh;overflow:auto;box-shadow:0 6px 24px #0003';
  box.innerHTML = '<summary style="padding:8px 14px;cursor:pointer;font-weight:700">Demo</summary><div style="padding:0 14px 12px"></div>';
  const body = box.querySelector('div')!;

  const render = () => {
    const state = load();
    // Only the codes that work today, with where they work: most of the admin's codes are dated.
    const promos = seed.promoCodes
      .filter((p: any) => new Date(p.startDateTime) <= new Date() && new Date() <= new Date(p.endDateTime) && p.usedCount < p.totalUsageLimit)
      .map((p: any) => {
        const matches = seed.events.filter((e: any) => p.eventIds.includes(e.id)).map((e: any) => e.name);
        const galleries = seed.galleries.filter((g: any) => p.galleryIds.includes(g.id)).map((g: any) => g.name);
        return `<li><b>${p.code}</b>: ${matches.join(', ')}${galleries.length ? ` (${galleries.join(', ')} only)` : ''}</li>`;
      })
      .join('');
    const statuses = ['', 'Available', 'LimitedAvailability', 'SoldOut', 'ComingSoon', 'BookingClosed'];
    const events = seed.events
      .filter((e: any) => availabilityOf(e, { ...state, availability: {} }) !== 'BookingClosed')
      .map((e: any) => `<label style="display:block;margin-top:6px">${e.name}<br><select data-event="${e.id}">${statuses
        .map((s) => `<option value="${s}"${(state.availability[e.id] ?? '') === s ? ' selected' : ''}>${s || 'Automatic'}</option>`)
        .join('')}</select></label>`)
      .join('');
    body.innerHTML = `
      <p>Log in: phone <b>${DEMO_USER.phone}</b>, password <b>${DEMO_USER.password}</b><br>Every OTP: <b>${OTP}</b></p>
      <details><summary>Promo codes</summary><ul style="padding-left:18px">${promos}</ul></details>
      <details><summary>Match availability</summary>${events}</details>
      <label style="display:block;margin:8px 0"><input type="checkbox" data-anytime${state.requestAnytime ? ' checked' : ''}> Issue tickets right after payment</label>
      <button type="button" data-resolve>Resolve open support issues</button>
      <button type="button" data-reset>Reset demo data</button>`;
  };

  box.addEventListener('toggle', () => box.open && render());
  body.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement & HTMLSelectElement;
    const state = load();
    if (input.dataset['event']) state.availability[input.dataset['event']] = input.value;
    else if ('anytime' in input.dataset) state.requestAnytime = input.checked;
    else return;
    save(state);
    location.reload();
  });
  body.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    if ('reset' in button.dataset) {
      reset();
      localStorage.removeItem('rvl_cognito_auth');
      location.href = '/';
    } else {
      const state = load();
      for (const issue of state.issues) Object.assign(issue, { status: 'Resolved', resolvedAt: new Date().toISOString() });
      save(state);
      location.reload();
    }
  });
  document.body.appendChild(box);
}
