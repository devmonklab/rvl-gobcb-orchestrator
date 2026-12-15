// The files the real app downloads (ticket PDF, all-tickets ZIP, invoice PDF), built in the browser.
// The server renders the real ones; these use its ticket artwork with demo data and a DEMO stamp.

const bytesOf = (s) => new TextEncoder().encode(s);
function concat(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
  return out;
}

/** One-page PDF showing one JPEG full page. */
function jpegPdf(jpeg, width, height) {
  const content = `q ${width} 0 0 ${height} 0 0 cm /I Do Q`;
  const objects = [
    [bytesOf('<</Type/Catalog/Pages 2 0 R>>')],
    [bytesOf('<</Type/Pages/Kids[3 0 R]/Count 1>>')],
    [bytesOf(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${width} ${height}]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>`)],
    [bytesOf(`<</Length ${content.length}>>stream\n${content}\nendstream`)],
    [bytesOf(`<</Type/XObject/Subtype/Image/Width ${width}/Height ${height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.length}>>stream\n`), jpeg, bytesOf('\nendstream')],
  ];
  const parts = [bytesOf('%PDF-1.4\n')];
  let size = parts[0].length;
  const offsets = objects.map((body, i) => {
    const object = concat([bytesOf(`${i + 1} 0 obj\n`), ...body, bytesOf('\nendobj\n')]);
    parts.push(object);
    size += object.length;
    return size - object.length;
  });
  parts.push(bytesOf(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${size}\n%%EOF\n`));
  return concat(parts);
}

function crc32(bytes) {
  let c = -1;
  for (const b of bytes) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ -1) >>> 0;
}

/** Uncompressed ZIP of [{ name, bytes }]; names are ASCII ticket ids. */
function zipFiles(files) {
  const record = (size, fields) => {
    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    for (const [at, value, width] of fields) width === 2 ? view.setUint16(at, value, true) : view.setUint32(at, value, true);
    return bytes;
  };
  const local = [];
  const central = [];
  let offset = 0;
  for (const file of files) {
    const name = bytesOf(file.name);
    const crc = crc32(file.bytes);
    const n = file.bytes.length;
    local.push(record(30, [[0, 0x04034b50], [4, 20, 2], [14, crc], [18, n], [22, n], [26, name.length, 2]]), name, file.bytes);
    central.push(record(46, [[0, 0x02014b50], [4, 20, 2], [6, 20, 2], [16, crc], [20, n], [24, n], [28, name.length, 2], [42, offset]]), name);
    offset += 30 + name.length + n;
  }
  const directory = concat(central);
  return concat([...local, directory, record(22, [[0, 0x06054b50], [8, files.length, 2], [10, files.length, 2], [12, directory.length], [16, offset]])]);
}

/* ---------- drawing (browser only) ---------- */
function canvasFile(canvas) {
  const url = canvas.toDataURL('image/jpeg', 0.92);
  const jpeg = Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0));
  return { url, bytes: jpegPdf(jpeg, canvas.width, canvas.height) };
}
function pen(width, height) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const g = canvas.getContext('2d');
  const write = (text, x, y, { size = 20, bold = false, color = '#00201f', max, align = 'left' } = {}) => {
    g.font = `${bold ? 700 : 400} ${size}px Roboto, sans-serif`;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(String(text), x, y, max);
  };
  return { canvas, g, write };
}
/** Placeholder squares, deliberately not a scannable code. */
function fakeCode(g, seed, x, y, side) {
  const cell = side / 21;
  let h = crc32(bytesOf(seed));
  g.fillStyle = '#111';
  for (let row = 0; row < 21; row++) {
    for (let col = 0; col < 21; col++) {
      h = (Math.imul(h, 1103515245) + 12345) >>> 0;
      if (h & 0x10000) g.fillRect(x + col * cell, y + row * cell, cell, cell);
    }
  }
}
function demoStamp(g, write, x, y, width) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.25);
  g.fillStyle = '#ba1a1ae6';
  g.fillRect(-width / 2, -26, width, 40);
  write('DEMO · NOT VALID FOR ENTRY', 0, 2, { size: 22, bold: true, color: '#fff', align: 'center', max: width - 16 });
  g.restore();
}

/** Single-segment events use the app's portrait artwork, multi-segment ones the landscape artwork. */
async function drawTicket(b, ticket, e) {
  const multi = e.subEvents.length > 1;
  const art = new Image();
  art.src = TICKET_ART[multi ? 'multi' : 'single'];
  await art.decode();
  const { canvas, g, write } = pen(art.width, art.height);
  g.drawImage(art, 0, 0);
  const price = `BDT ${(b.pricePerSeat * (1 + chargesFor(b.eventId).vatPct / 100)).toFixed(2)}`;
  const details = [['Ticket ID', ticket.ticketId], ['Gallery', b.gallery], ['Block / Row', `${b.block} / ${b.row}`], ['Seat', ticket.seat], ['Price', price]];
  const when = `${fmtDayDate(e.startTime)} ${fmtTime(e.startTime)}`;
  const venue = `${e.location.venueLocation}, ${e.location.district}`;
  if (multi) {
    write(ticket.holderName || b.userName, 615, 254, { max: 215 });
    write(ticket.holderPhone || b.userContact, 863, 254, { max: 215 });
    write(e.eventName, 615, 330, { size: 26, bold: true, max: 460 });
    write(when, 615, 364, { max: 460 });
    write(e.subEvents[0].title, 617, 462, { bold: true, max: 320 });
    write(e.subEvents.length > 1 ? `+ ${e.subEvents.length - 1} more segment(s)` : '', 617, 494, { size: 16, max: 320 });
    write(fmtTime(e.subEvents[0].startTime), 971, 472, { bold: true });
    details.forEach(([k, v], i) => {
      write(k, 50, 180 + i * 56, { size: 16, color: '#6b7280' });
      write(v, 50, 204 + i * 56, { bold: true, max: 420 });
    });
    write(venue, 50, 490, { size: 16, max: 500 });
    fakeCode(g, ticket.ticketId, 1166, 233, 250);
    demoStamp(g, write, 1291, 358, 330);
  } else {
    write(ticket.holderName || b.userName, 58, 198, { max: 230 });
    write(ticket.holderPhone || b.userContact, 320, 198, { max: 230 });
    write(venue, 85, 666, { size: 17, max: 480 });
    details.forEach(([k, v], i) => {
      write(k, 53, 778 + i * 52, { size: 18, color: '#6b7280' });
      write(v, 555, 778 + i * 52, { bold: true, align: 'right', max: 360 });
    });
    write(e.eventName, 304, 1108, { size: 24, bold: true, align: 'center', max: 500 });
    write(when, 304, 1138, { size: 18, align: 'center' });
    write(e.subEvents[0].title, 66, 1205, { bold: true, max: 320 });
    write(fmtTime(e.subEvents[0].startTime), 442, 1232, { bold: true });
    fakeCode(g, ticket.ticketId, 157, 284, 294);
    demoStamp(g, write, 304, 431, 420);
  }
  return canvasFile(canvas);
}

/** The invoice layout is server-side and not in the repo: same rows as the Payment details screen. */
function drawInvoice(orderId, rows) {
  const { canvas, g, write } = pen(800, 1131);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 800, 1131);
  g.fillStyle = '#005b96';
  g.fillRect(0, 0, 800, 110);
  write('GoBCB · Invoice', 40, 68, { size: 34, bold: true, color: '#fff' });
  write(`${orderId} · DEMO, not a real receipt`, 40, 160, { size: 20, color: '#ba1a1a', bold: true });
  rows.forEach(([label, value], i) => {
    const y = 220 + i * 48;
    write(label, 40, y, { color: '#6b7280', max: 340 });
    write(value, 760, y, { bold: true, align: 'right', max: 360 });
    g.fillStyle = '#919eab3d';
    g.fillRect(40, y + 16, 720, 1);
  });
  return canvasFile(canvas);
}

function saveFile(name, bytes, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
