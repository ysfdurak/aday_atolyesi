import { inflateRawSync } from 'node:zlib';

const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc32 = bytes => {
  let c = 0xffffffff;
  for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

// Kör değerlendirmede indirilen kopyadan kimlik özelliklerini siler. Belgenin gövdesine yazılmış ad kalır.
const BLANK_TAGS =
  /(<(dc:creator|cp:lastModifiedBy|Manager|Company|HyperlinkBase|author)(?:\s[^>]*)?>)[^<]*(<\/\2>)/g;
const clean = (path, xml) => {
  if (path === 'docProps/custom.xml') return xml.replace(/<property\b[\s\S]*<\/property>/, '');
  let out = xml.replace(BLANK_TAGS, '$1$3');
  // Word düzeltme ve yorumları, Excel kişi listesi ve dosyayı son kaydedenin klasör yolu.
  if (/^(word|xl)\//.test(path))
    out = out
      .replace(/\b(w:author|w15:author|w15:userId|displayName|userId)="[^"]*"/g, (_, name) =>
        path.startsWith('xl/') && !/persons?\//.test(path) ? _ : `${name}="Aday"`
      )
      .replace(/\bw:initials="[^"]*"/g, 'w:initials="A"')
      .replace(/<x15ac:absPath\b[^>]*\/>/g, '');
  return out;
};
const wanted = path =>
  /^docProps\/(core|app|custom)\.xml$/.test(path) ||
  /^word\/(document|comments|commentsExtended|people|footnotes|endnotes|header\d*|footer\d*)\.xml$/.test(
    path
  ) ||
  /^xl\/(workbook\.xml|comments\d*\.xml|persons\/[^/]+\.xml)$/.test(path);

function office(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--)
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  if (end < 0) throw Error('zip');
  const count = view.getUint16(end + 10, true),
    parts = [],
    central = [];
  let at = view.getUint32(end + 16, true),
    offset = 0;
  for (let i = 0; i < count; i++) {
    const n = view.getUint16(at + 28, true),
      extra = view.getUint16(at + 30, true),
      comment = view.getUint16(at + 32, true),
      method = view.getUint16(at + 10, true),
      packed = view.getUint32(at + 20, true),
      start = view.getUint32(at + 42, true),
      nameBytes = bytes.slice(at + 46, at + 46 + n),
      path = new TextDecoder().decode(nameBytes),
      begin = start + 30 + view.getUint16(start + 26, true) + view.getUint16(start + 28, true);
    let data = bytes.subarray(begin, begin + packed),
      size = view.getUint32(at + 24, true),
      crc = view.getUint32(at + 16, true),
      kind = method;
    if (wanted(path)) {
      const raw = method === 8 ? inflateRawSync(data, { maxOutputLength: 12 * 1024 * 1024 + 65536 }) : data;
      data = new TextEncoder().encode(clean(path, new TextDecoder().decode(raw)));
      size = data.length;
      crc = crc32(data);
      kind = 0;
    }
    // Yerel ve merkezi başlık yeniden yazılır; boyutlar başlıkta olduğu için veri tanımlayıcı bayrağı kalkar.
    const head = new Uint8Array(30 + n),
      h = new DataView(head.buffer),
      row = new Uint8Array(46 + n),
      c = new DataView(row.buffer),
      flags = view.getUint16(at + 8, true) & ~8;
    h.setUint32(0, 0x04034b50, true);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    for (const [target, base] of [
      [h, 4],
      [c, 6],
    ]) {
      target.setUint16(base, 20, true);
      target.setUint16(base + 2, flags, true);
      target.setUint16(base + 4, kind, true);
      target.setUint32(base + 6, view.getUint32(at + 12, true), true);
      target.setUint32(base + 10, crc, true);
      target.setUint32(base + 14, data.length, true);
      target.setUint32(base + 18, size, true);
      target.setUint16(base + 22, n, true);
    }
    c.setUint32(42, offset, true);
    head.set(nameBytes, 30);
    row.set(nameBytes, 46);
    parts.push(head, data);
    central.push(row);
    offset += head.length + data.length;
    at += 46 + n + extra + comment;
  }
  const size = central.reduce((s, x) => s + x.length, 0),
    tail = new Uint8Array(22),
    t = new DataView(tail.buffer);
  t.setUint32(0, 0x06054b50, true);
  t.setUint16(8, count, true);
  t.setUint16(10, count, true);
  t.setUint32(12, size, true);
  t.setUint32(16, offset, true);
  const out = new Uint8Array(offset + size + 22);
  let p = 0;
  for (const x of [...parts, ...central, tail]) {
    out.set(x, p);
    p += x.length;
  }
  return out;
}

// PDF'te bayt konumları değişmemeli: değer aynı uzunlukta boşlukla doldurulur. Sıkıştırılmış nesne
// akışındaki özellikler okunamaz; yönetici ekranı bu sınırı yazar.
function pdf(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  const fill = x => ' '.repeat(x.length),
    out = s
      .replace(/(\/Author\s*\()((?:\\[\s\S]|[^\\()])*)(\))/g, (_, a, v, b) => a + fill(v) + b)
      .replace(/(\/Author\s*<)([0-9A-Fa-f\s]*)(>)/g, (_, a, v, b) => a + fill(v) + b)
      .replace(/(<dc:creator\b[^>]*>)([\s\S]*?)(<\/dc:creator>)/g, (_, a, v, b) => a + fill(v) + b)
      .replace(/(<pdf:Author>)([^<]*)(<\/pdf:Author>)/g, (_, a, v, b) => a + fill(v) + b);
  if (out === s) return bytes;
  return Uint8Array.from(out, c => c.charCodeAt(0));
}

export function anonymizeFile(bytes, mime) {
  return mime === 'application/pdf' ? pdf(bytes) : office(bytes);
}
