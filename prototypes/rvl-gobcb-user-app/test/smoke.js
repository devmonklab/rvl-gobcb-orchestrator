// node test/smoke.js — renders every screen without a browser and checks the money and validation rules.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((s) => s !== 'js/emulator.js');
const source = scripts.map((s) => fs.readFileSync(path.join(root, s), 'utf8')).join('\n');

const checks = `
  const names = Object.keys(SCREENS);
  assert.ok(names.length === 26, 'screens registered: ' + names.length);
  for (const lang of ['en', 'bn']) {
    for (const oneId of [false, true]) {
      S = Object.assign(freshState(), { lang, oneId, loggedIn: true });
      for (const name of names) {
        for (let tab = 0; tab < (name === 'home' ? 5 : 1); tab++) {
          S.tab = tab;
          const out = SCREENS[name].render({});
          assert.ok(!/\\bundefined\\b|\\bNaN\\b|\\[object /.test(out.replace(/<svg[\\s\\S]*?<\\/svg>/g, '')), lang + ' ' + name + ' tab ' + tab + ' renders cleanly');
          for (const [, file] of out.matchAll(/src="((?:assets\\/|\\.\\.\\/)[^"]+)"/g)) assert.ok(exists(file), name + ': missing ' + file);
        }
      }
    }
  }

  const c = calculateCost({ price: 300, count: 2, discountPct: 0, promoPct: 0, scPct: 0, vatPct: 15, vatInclusive: true });
  assert.ok(Math.abs(c.total - 600) < 1e-9, 'VAT-inclusive price adds up to the sticker price');
  const d = calculateCost({ price: 100, count: 1, discountPct: 10, promoPct: 10, promoOnDiscounted: true, scPct: 10, vatPct: 10, vatInclusive: false });
  assert.ok(Math.abs(d.total - 98.01) < 1e-9, 'discount, promo, service charge, then VAT');
  const f = calculateCost({ price: 100, count: 2, discountFixed: 10, promoPct: 10, scPct: 0, vatPct: 0, vatInclusive: false });
  assert.ok(Math.abs(f.total - 160) < 1e-9, 'fixed discount per ticket, promo on the base price');

  S = freshState();
  assert.strictEqual(phoneError('1700000011'), '');
  assert.ok(phoneError('01700000011') && phoneError('17000'));
  assert.strictEqual(passwordError(DEMO.password), '');
  assert.ok(passwordError('password') && passwordError('Ab1!') && passwordError('Abcdef1! '));
  assert.strictEqual(esc('<img onerror=x>'), '&lt;img onerror=x&gt;');

  draftBooking = Object.assign(newDraft('e1'), { gallery: galleriesOf('e1')[1] });
  assert.ok(stadium().includes('#50C878'), 'selected gallery is highlighted');

  // data comes from the admin seed: numbering, promo and charges follow it
  const [first] = seedBookings();
  assert.ok(/^[A-Z]+-20\\d\\d-\\d{5}$/.test(first.orderId) && /^[A-Z]+\\d\\d-\\d{6}$/.test(first.tickets[0].ticketId), 'seeded order and ticket numbers: ' + first.orderId + ' ' + first.tickets[0].ticketId);
  assert.ok(nextNumbers('e1', 2, seedBookings()).orderId > seedBookings()[2].orderId, 'new order carries on after the seeded ones');
  assert.ok(promoFor(DEMO.promo, 'e1', 1), 'demo promo is a live seed promo for the first event');
  assert.ok(!promoFor('CRICKET10', 'e1', 1), 'unknown code is rejected');

  assert.strictEqual(crc32(bytesOf('123456789')), 0xcbf43926);
  const pdf = Buffer.from(jpegPdf(new Uint8Array([255, 216, 255, 217]), 10, 10)).toString('latin1');
  assert.strictEqual(pdf.indexOf('xref'), Number(pdf.match(/startxref\\n(\\d+)/)[1]), 'PDF xref offset');
  const zip = Buffer.from(zipFiles([{ name: 'a.pdf', bytes: bytesOf('hi') }]));
  assert.strictEqual(zip.readUInt32LE(zip.length - 6), zip.indexOf(Buffer.from([80, 75, 1, 2])), 'ZIP directory offset');
  console.log('ok: ' + names.length + ' screens x en/bn, cost, validation');
`;

const context = vm.createContext({ assert, console, exists: (f) => fs.existsSync(path.join(root, f)), structuredClone, Buffer, TextEncoder });
// Browsers own these globals: a script that redeclares one (e.g. `const top`) dies on load.
vm.runInContext("for (const k of ['window', 'document', 'location', 'top']) Object.defineProperty(globalThis, k, { value: null })", context);
vm.runInContext(source + checks, context);
