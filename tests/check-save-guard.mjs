// Hesap kaydının sunucu koruması (boş kayıt dolu kaydı silmez, Mizaç saklanmaz) ve kör indirmede yazar adı.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { handlePilot, validateFile } from '../server/pilot-service.mjs';
import { DEVICE_ONLY, hasWork } from '../server/save-guard.mjs';
import { anonymizeFile } from '../server/anonymize.mjs';
const require = createRequire(import.meta.url),
  AA = require('../web/core.js');

const sqlite = new DatabaseSync(':memory:');
for (const f of readdirSync('drizzle')
  .filter(f => f.endsWith('.sql'))
  .sort())
  sqlite.exec(readFileSync('drizzle/' + f, 'utf8'));
const objects = new Map(),
  env = {
    PILOT_OWNER_EMAIL: 'admin@example.test',
    DB: {
      prepare(sql) {
        let args = [];
        return {
          bind(...a) {
            args = a;
            return this;
          },
          first: async () => sqlite.prepare(sql).get(...args) || null,
          all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
          run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
        };
      },
    },
    BUCKET: {
      put: async (k, v) => void objects.set(k, v),
      get: async k => (objects.has(k) ? { body: objects.get(k) } : null),
      delete: async k => void objects.delete(k),
    },
  };
const send = (user, query, method = 'GET', body, type = 'application/json') =>
  handlePilot(
    new Request('https://pilot.test/api/pilot?op=' + query, {
      method,
      headers: {
        'oai-authenticated-user-id': user,
        'oai-authenticated-user-email': user + '@example.test',
        ...(method === 'GET' ? {} : { origin: 'https://pilot.test', 'Content-Type': type }),
      },
      body: body instanceof Uint8Array ? body : body && JSON.stringify(body),
    }),
    env
  );
const json = async r => {
  const p = await r;
  return { status: p.status, body: await p.json() };
};
const pack = values => ({ schema: 'aday-atolyesi-backup-v1', values });
const blank = { 'aa-state-v1': JSON.stringify(AA.blank()) },
  work = {
    'aa-state-v1': JSON.stringify({
      ...AA.blank(),
      examples: [
        { id: 'x', title: 'A', topic: '', situation: 'S', action: 'E', result: 'R', date: '2026-12-17' },
      ],
    }),
  };

// İki tarafın "çalışma var mı" kuralı aynı.
const samples = [
  [{}, false],
  [blank, false],
  [work, true],
  [{ ...blank, 'zp-data-v1': '{"answers":[],"sessions":[],"xp":0,"seen":[],"coachState":{"a":"b"}}' }, false],
  [{ ...blank, 'zp-data-v1': '{"answers":[{"cat":"num","at":1}],"sessions":[]}' }, true],
  [{ ...blank, 'zp-session-v1': 'null' }, false],
  [{ ...blank, 'zp-session-v1': '{"questions":[{"q":"1"}]}' }, true],
  [{ ...blank, 'mizac-v2': '{"answers":{},"role":"general"}' }, false],
  [{ ...blank, 'mizac-v2': '{"answers":{"c1":3}}' }, true],
  [{ ...blank, 'rol-atolyesi-v1': '{"answers":{"q":0}}' }, true],
  [{ ...blank, 'rol-atolyesi-v1': '{"answers":{},"profile":{"roleType":"team"}}' }, false],
  [{ 'aa-state-v1': '{bozuk' }, true],
];
for (const [values, expected] of samples) {
  assert.equal(hasWork(values), expected, JSON.stringify(values));
  assert.equal(AA.hasWork(values), expected, 'istemci: ' + JSON.stringify(values));
}
assert.deepEqual([...AA.deviceOnly], DEVICE_ONLY);

// Boş kayıt ilk kez yazılabilir, dolu kaydın yerine geçemez; doğru sürümle bile.
assert.equal(
  (await json(send('yeni', 'save', 'PUT', { userId: 'yeni', revision: 0, payload: pack(blank) }))).status,
  200
);
assert.equal(
  (await json(send('aday', 'save', 'PUT', { userId: 'aday', revision: 0, payload: pack(work) }))).status,
  200
);
const refused = await json(
  send('aday', 'save', 'PUT', { userId: 'aday', revision: 1, payload: pack(blank) })
);
assert.equal(refused.status, 409);
assert.match(refused.body.error, /korundu/);
const kept = await json(send('aday', 'save'));
assert.equal(kept.body.revision, 1);
assert.match(kept.body.payload.values['aa-state-v1'], /"situation":"S"/);

// Kayıt yalnız hazırlandığı hesaba yazılır; kimliği yazmayan eski sekme de reddedilir.
for (const extra of [{}, { userId: 'baska' }]) {
  const r = await json(send('aday', 'save', 'PUT', { revision: 1, payload: pack(work), ...extra }));
  assert.equal(r.status, 409);
  assert.equal(r.body.code, 'account');
}
assert.equal((await json(send('aday', 'save'))).body.userId, 'aday');

// Eski sekme Mizaç gönderse de saklanmaz.
await send('aday', 'save', 'PUT', {
  userId: 'aday',
  revision: 1,
  payload: pack({ ...work, 'mizac-v2': '{"answers":{"c1":5}}' }),
});
assert(
  !sqlite.prepare("SELECT payload FROM pilot_saves WHERE user_id='aday'").get().payload.includes('mizac')
);
// Ana sayfa hesapta kayıt olduğunu bu bilgiden öğrenir.
const progress = await json(send('aday', 'progress'));
assert.equal(progress.body.save.revision, 2);
assert.equal((await json(send('baska', 'progress'))).body.save, null);

// Kör değerlendirme: dosya özelliklerinde ad kalmaz, dosya geçerli kalır, özgün dosya değişmez.
const NAME = 'Ayşe Yılmaz';
function zip(files) {
  const { crc32, deflateRawSync } = require('node:zlib');
  let offset = 0;
  const local = [],
    central = [];
  for (const [path, text] of Object.entries(files)) {
    const raw = Buffer.from(text),
      data = deflateRawSync(raw),
      name = Buffer.from(path),
      h = Buffer.alloc(30),
      c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0);
    c.writeUInt32LE(0x02014b50, 0);
    for (const [b, at] of [
      [h, 4],
      [c, 6],
    ]) {
      b.writeUInt16LE(20, at);
      b.writeUInt16LE(8, at + 4);
      b.writeUInt32LE(crc32(raw), at + 10);
      b.writeUInt32LE(data.length, at + 14);
      b.writeUInt32LE(raw.length, at + 18);
      b.writeUInt16LE(name.length, at + 22);
    }
    c.writeUInt32LE(offset, 42);
    local.push(h, name, data);
    central.push(c, name);
    offset += 30 + name.length + data.length;
  }
  const dir = Buffer.concat(central),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...local, dir, end]));
}
const names = bytes => {
  // Bütün parçaları açıp ad geçiyor mu diye bakar.
  const { inflateRawSync } = require('node:zlib'),
    b = Buffer.from(bytes);
  let out = '',
    at = b.readUInt32LE(b.length - 6);
  for (let i = 0; i < b.readUInt16LE(b.length - 12); i++) {
    const start = b.readUInt32LE(at + 42),
      begin = start + 30 + b.readUInt16LE(start + 26) + b.readUInt16LE(start + 28),
      data = b.subarray(begin, begin + b.readUInt32LE(at + 20));
    out += (b.readUInt16LE(at + 10) ? inflateRawSync(data) : data).toString('utf8');
    at += 46 + b.readUInt16LE(at + 28) + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return out;
};
const core = `<cp:coreProperties><dc:title>${NAME} teslim</dc:title><dc:subject>${NAME}</dc:subject><dc:description>${NAME}\nnot</dc:description><cp:keywords>${NAME}, vaka</cp:keywords><cp:revision>7</cp:revision><dc:creator>${NAME}</dc:creator><cp:lastModifiedBy>${NAME}</cp:lastModifiedBy></cp:coreProperties>`,
  xlsx = zip({
    '[Content_Types].xml': 'spreadsheetml.sheet.main+xml',
    'docProps/core.xml': core,
    'docProps/app.xml': `<Properties><Manager>${NAME}</Manager><Company>${NAME} Ltd</Company></Properties>`,
    'xl/workbook.xml': `<workbook><fileSharing userName="${NAME}"/><x15ac:absPath url="C:\\Users\\${NAME}\\"/><sheets/></workbook>`,
    'xl/comments1.xml': `<comments><authors><author>${NAME}</author></authors></comments>`,
    'xl/comments/comment1.xml': `<comments><authors><author>${NAME}</author></authors></comments>`,
    'xl/persons/person.xml': `<personList><person displayName="${NAME}" id="1"/></personList>`,
    'xl/worksheets/sheet1.xml': '<worksheet><v>42</v></worksheet>',
    // Tur 2 (19 Aralık 2026): dış bağlantının yolunda Windows kullanıcı klasörü kalıyordu.
    'xl/externalLinks/_rels/externalLink1.xml.rels': `<Relationships><Relationship Id="rId1" Target="file:///C:\\Users\\${NAME}\\Desktop\\kaynak.xlsx" TargetMode="External"/></Relationships>`,
    'xl/_rels/workbook.xml.rels':
      '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
  }),
  docx = zip({
    '[Content_Types].xml': 'wordprocessingml.document.main+xml',
    'docProps/core.xml': core,
    'word/document.xml': `<w:document><w:ins w:id="1" w:author="${NAME}"><w:t>Cevap</w:t></w:ins></w:document>`,
    'word/comments.xml': `<w:comments><w:comment w:author="${NAME}" w:initials="AY"/></w:comments>`,
    // Tur 2: iliştirilmiş şablonun yolu ve SharePoint'in customXml'indeki düzenleyen adı kalıyordu.
    'word/_rels/settings.xml.rels': `<Relationships><Relationship Id="rId1" Type="attachedTemplate" Target="file:///C:\\Users\\${NAME}\\Documents\\Rapor.dotx" TargetMode="External"/></Relationships>`,
    'customXml/item1.xml': `<p:properties><Editor><UserInfo><DisplayName>${NAME}</DisplayName><AccountId>12</AccountId></UserInfo></Editor></p:properties>`,
    'word/_rels/document.xml.rels':
      '<Relationships><Relationship Id="rId1" Target="styles.xml"/></Relationships>',
  }),
  pdfFile = new TextEncoder().encode(
    `%PDF-1.4\n11 0 obj<</Title (Ayse (aday\\) Yilmaz) vaka)/Subject <4179736520596c6d617a>/Author (Ayse (A) Yilmaz)/Keywords (Yilmaz)>>endobj\n2 0 obj<</Title (1. Karar)/Parent 3 0 R>>endobj\n<dc:creator><rdf:Seq><rdf:li>Ayse Yilmaz</rdf:li></rdf:Seq></dc:creator><dc:title><rdf:Alt><rdf:li xml:lang="x-default">Ayse Yilmaz</rdf:li></rdf:Alt></dc:title>\n<rdf:Description pdf:Keywords="Yilmaz"/>\ntrailer<</Info 11 0 R>>\n%%EOF`
  );
assert(names(xlsx).includes(NAME));
for (const [bytes, name, text] of [
  [xlsx, 'a.xlsx', '<v>42</v>'],
  [docx, 'a.docx', 'Cevap'],
]) {
  const mime = validateFile(bytes, name),
    out = anonymizeFile(bytes, mime);
  assert.equal(validateFile(out, name), mime, name + ' geçerli kalmalı');
  assert(!names(out).includes('Ayşe'), name + ' yazar adı taşımamalı');
  assert(names(out).includes(text) && names(out).includes('<cp:revision>7'), name + ' içeriği değişmemeli');
  assert(/Target="(worksheets\/sheet1|styles)\.xml"/.test(names(out)), name + ' iç ilişkiler değişmez');
}
const pdfOut = anonymizeFile(pdfFile, 'application/pdf');
assert.equal(pdfOut.length, pdfFile.length, 'PDF bayt konumları değişmez');
const pdfText = new TextDecoder().decode(pdfOut);
assert(!/Yilmaz|Ayse|4179/.test(pdfText), pdfText);
assert(
  pdfText.includes('(1. Karar)') && pdfText.includes('<rdf:li xml:lang="x-default">'),
  'yer imi ve yapı değişmez'
);

// Uçtan uca: aynı dosya kör değerlendirmede adsız, yöneticiye özgün iner.
for (const u of ['admin', 'ik']) await send(u, 'me');
sqlite.prepare("UPDATE pilot_members SET role='reviewer' WHERE id='ik'").run();
const me = await json(send('aday', 'me')),
  c = me.body.cases[0];
const sent = await json(
  send(
    'aday',
    `submit&request=${crypto.randomUUID()}&case=${c.id}&version=${c.version}&name=a.xlsx&parent=&note=&confirmed=yes`,
    'POST',
    xlsx,
    'application/octet-stream'
  )
);
assert.equal(sent.status, 201, JSON.stringify(sent.body));
await send('admin', 'assign', 'POST', { id: sent.body.id, reviewer: 'ik' });
const get = async u => new Uint8Array(await (await send(u, 'file&id=' + sent.body.id)).arrayBuffer());
assert(names(await get('ik')).includes(NAME), 'kör değerlendirme kapalıyken özgün dosya iner');
await send('admin', 'settings', 'POST', { blindReview: true });
assert(!names(await get('ik')).includes('Ayşe'));
assert(names(await get('admin')).includes(NAME));
assert(names(await get('aday')).includes(NAME));
console.log('PASS: boş kayıt koruması, Mizaç dışlama ve kör indirmede yazar adı temizliği geçti.');
