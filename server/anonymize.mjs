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

// Kör değerlendirmede indirilen kopyadan kimlik özelliklerini siler. Başlık, konu ve anahtar sözcükler de
// silinir: adaylar dosyaya kendi adını başlık olarak yazar. Belgenin gövdesine yazılmış ad kalır.
const PROPS =
  /<((?:[\w-]+:)?(?:creator|lastModifiedBy|title|subject|description|keywords|category|contentStatus|identifier|Manager|Company|HyperlinkBase))(\s[^>]*)?>(?<!\/>)[\s\S]*?<\/\1>/g;
// Dışarıya bağlanan ilişkilerde (Word'ün iliştirilmiş şablonu, Excel'in dış bağlantısı) Windows kullanıcı klasörünün yolu
// durur: file:///C:\\Users\\ali.yilmaz\\… SharePoint'ten gelen dosyada customXml'de düzenleyenin adı ve hesabı yazar.
// Tur 2 (19 Aralık 2026): ikisi de kör değerlendirme kopyasında kalıyordu.
const FILE_TARGET = /\bTarget=("|')file:[^"']*\1/gi;
const clean = (path, xml) => {
  if (path.endsWith('.rels')) return xml.replace(FILE_TARGET, (_, q) => `Target=${q}file:///gizlendi${q}`);
  if (path.startsWith('customXml/'))
    return xml.replace(
      /<((?:[\w-]+:)?(?:DisplayName|AccountId|AccountType|LookupValue|Email|UserInfo\w*))(\s[^>]*)?>(?<!\/>)[^<]*<\/\1>/g,
      '<$1$2></$1>'
    );
  if (path === 'docProps/custom.xml') return xml.replace(/<property\b[\s\S]*<\/property>/, '');
  if (path.startsWith('docProps/')) return xml.replace(PROPS, '<$1$2></$1>');
  if (path.startsWith('word/'))
    return xml
      .replace(/\b(w\d*:(?:author|userId))=("[^"]*"|'[^']*')/g, '$1="Aday"')
      .replace(/\bw:initials=("[^"]*"|'[^']*')/g, 'w:initials="A"');
  return xml
    .replace(/<((?:\w+:)?author)(\s[^>]*)?>(?<!\/>)[^<]*<\/\1>/g, '<$1$2></$1>')
    .replace(/\b(userName|displayName|userId|lastEdited(?:By)?User)=("[^"]*"|'[^']*')/g, '$1="Aday"')
    .replace(/<x15ac:absPath\b[^>]*\/>/g, '');
};
const wanted = path =>
  /^docProps\/(core|app|custom)\.xml$/.test(path) ||
  /^(word|xl)\/(.+\/)?_rels\/[^/]+\.rels$/.test(path) ||
  /^customXml\/item\d+\.xml$/.test(path) ||
  /^word\/[^/]+\.xml$/.test(path) ||
  // Yorumların yolu programa göre değişir (xl/comments1.xml, xl/comments/comment1.xml).
  /^xl\/(workbook\.xml|(.+\/)?comments?\d*\.xml|persons\/[^/]+\.xml|revisions\/[^/]+\.xml)$/.test(path);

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
const blankText = x => ' '.repeat(x.length);
/** "(…)" metninin kapandığı yer: iç içe parantez ve ters eğik çizgi PDF kuralına göre sayılır. */
function literalEnd(s, start) {
  let depth = 0;
  for (let i = start; i < s.length; i++) {
    if (s[i] === '\\') i++;
    else if (s[i] === '(') depth++;
    else if (s[i] === ')' && --depth === 0) return i;
  }
  return -1;
}
function blankValues(s, names) {
  const key = new RegExp(`/(?:${names})\\s*([(<])(?!<)`, 'g');
  let out = '',
    at = 0;
  for (let m; (m = key.exec(s));) {
    const start = key.lastIndex - 1,
      end = m[1] === '(' ? literalEnd(s, start) : s.indexOf('>', start);
    if (end < 0) break;
    out += s.slice(at, start + 1) + blankText(s.slice(start + 1, end));
    at = key.lastIndex = end;
  }
  return out + s.slice(at);
}
function pdf(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  let out = blankValues(s, 'Author');
  // Başlık ve konu yalnız belge bilgisi nesnesinde silinir; yer imleri de /Title kullanır.
  for (const [, id, gen] of s.matchAll(/\/Info\s+(\d+)\s+(\d+)\s+R/g))
    out = out.replace(new RegExp(`(?<!\\d)${id}\\s+${gen}\\s+obj\\b[\\s\\S]*?endobj`, 'g'), x =>
      blankValues(x, 'Title|Subject|Keywords|Author')
    );
  out = out
    .replace(
      /(<(dc:(?:creator|title|description|subject)|pdf:(?:Author|Keywords)|xmp:Author|photoshop:AuthorsPosition)\b[^>]*>)([\s\S]*?)(<\/\2>)/g,
      (_, open, _name, value, close) =>
        open +
        value.replace(/>[^<]+|^[^<]+/g, t => (t[0] === '>' ? '>' + blankText(t.slice(1)) : blankText(t))) +
        close
    )
    .replace(
      /\b((?:dc:(?:creator|title|description|subject)|pdf:(?:Author|Keywords))=)("[^"]*"|'[^']*')/g,
      (_, name, v) => name + v[0] + blankText(v.slice(1, -1)) + v[0]
    );
  if (out === s) return bytes;
  return Uint8Array.from(out, c => c.charCodeAt(0));
}

export function anonymizeFile(bytes, mime) {
  return mime === 'application/pdf' ? pdf(bytes) : office(bytes);
}
