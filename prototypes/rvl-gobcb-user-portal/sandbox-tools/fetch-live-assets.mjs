// Copies the public landing-page content of the live portal (banners, sponsors, graffiti, gallery,
// FAQ, terms, privacy) into the prototype, so the prototype itself never calls out. Read-only, no login.
// Run again when the live site's content changes, then run export-seed.mjs:
//   node sandbox-tools/fetch-live-assets.mjs
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = 'assets/sandbox/live';

const get = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response;
};

const api = 'https://api.gobcbticket.com.bd/event/api/v1';
const headerFooter = await (await get(`${api}/header-footer`)).json();
// Notices are dated, and the demo's own notices match its matches, so live ones are left out.
const records = (await (await get(`${api}/landing-page-image/public`)).json())
  .filter((record) => record.type !== 'Notice');

// Download everything before touching the old copy, so a failed run changes nothing.
const files = new Map();
for (const record of records) {
  for (const key of ['imageUrl', 'thumbnailUrl']) {
    const url = record[key]?.trim();
    if (!url) continue;
    const { pathname, hostname } = new URL(url);
    if (hostname !== 'static.gobcbticket.com.bd') throw new Error(`unexpected image host: ${url}`);
    // type comes from the server, so keep it to a plain folder name.
    const name = `${record.type.replace(/\W/g, '')}/${pathname.split('/').pop().replace(/[^\w.-]/g, '')}`;
    if (!/\.(png|jpe?g|webp|gif|svg)$/i.test(extname(name))) throw new Error(`not an image: ${url}`);
    files.set(name, Buffer.from(await (await get(url)).arrayBuffer()));
    record[key] = `${dir}/${name}`;
  }
}

rmSync(join(root, 'src', dir), { recursive: true, force: true });
for (const [name, bytes] of files) {
  mkdirSync(dirname(join(root, 'src', dir, name)), { recursive: true });
  writeFileSync(join(root, 'src', dir, name), bytes);
}
writeFileSync(join(root, 'sandbox-tools/live-content.json'), JSON.stringify({ headerFooter, landingPageImages: records.map((record, i) => ({ id: i + 1, isPublished: true, ...record })) }, null, 1) + '\n');
console.log(`${records.length} records, ${files.size} images, ${Math.round([...files.values()].reduce((sum, b) => sum + b.length, 0) / 1e6)} MB`);
