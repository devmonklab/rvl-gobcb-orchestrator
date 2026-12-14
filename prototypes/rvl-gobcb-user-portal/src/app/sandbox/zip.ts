// SANDBOX-ONLY. Just enough PDF and ZIP writing for the downloads (no DOM, so it is checked in Node).
const bytesOf = (text: string) => new TextEncoder().encode(text);

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
  return out;
}

/** One-page PDF showing one JPEG full page. */
export function jpegPdf(jpeg: Uint8Array, width: number, height: number): Uint8Array {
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

function crc32(bytes: Uint8Array): number {
  let c = -1;
  for (const b of bytes) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ -1) >>> 0;
}

/** Uncompressed ZIP; names must be ASCII. */
export function zipFiles(files: Array<{ name: string; bytes: Uint8Array }>): Uint8Array {
  const record = (size: number, fields: number[][]): Uint8Array => {
    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    for (const [at, value, width] of fields) width === 2 ? view.setUint16(at, value, true) : view.setUint32(at, value, true);
    return bytes;
  };
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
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
