// Demo alanının kurulumu (gece yük testi, 25 Aralık 2026: 1000 ziyaretçide %17 hata). Her yeni ziyaretçinin alanı 66 ayrı
// veritabanı gidişiyle kuruluyor, kişi sorguları dizinsiz olduğu için süre alan sayısıyla büyüyordu.
//  1) Kurulumun ve sık uçların gidiş sayısı bütçeyi aşmaz ve alan sayısıyla büyümez.
//  2) Kişiye göre sorgular tabloyu taramaz.
//  3) Toplu yazılan satırlar uygulamanın kendi uçlarının yazdığıyla aynıdır.
//  4) Kurulum sürerken gelen ikinci istek rolü bozmaz; yarıda kalan kurulum satır bırakmaz.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { handlePilot } from '../server/pilot-service.mjs';
import { account, ensureSchema, ensureSeeded, resetSchemaCache, seed } from '../server/vitrin.mjs';
import { SAMPLES } from '../server/vitrin-samples.mjs';

function ortam() {
  const sqlite = new DatabaseSync(':memory:'),
    dosya = new Map(),
    durum = { gidis: 0, sorgular: new Set(), bozuk: null };
  const hazirla = sql => {
    let args = [];
    const kos = tur => {
      durum.sorgular.add(sql);
      if (durum.bozuk?.test(sql)) throw Error('deneme hatası');
      return sqlite.prepare(sql)[tur](...args);
    };
    return {
      bind(...a) {
        args = a;
        return this;
      },
      toplu: () => ({ meta: { changes: Number(kos('run').changes) } }),
      async first() {
        durum.gidis++;
        return kos('get') || null;
      },
      async all() {
        durum.gidis++;
        return { results: kos('all') };
      },
      async run() {
        durum.gidis++;
        return this.toplu();
      },
    };
  };
  const env = {
    AA_VITRIN: '1',
    DB: {
      prepare: hazirla,
      async batch(liste) {
        durum.gidis++;
        sqlite.exec('BEGIN');
        try {
          const out = liste.map(s => s.toplu());
          sqlite.exec('COMMIT');
          return out;
        } catch (err) {
          sqlite.exec('ROLLBACK');
          throw err;
        }
      },
    },
    BUCKET: {
      async put(k, v, o) {
        dosya.set(k, { v, tur: o.httpMetadata.contentType });
      },
      async delete(k) {
        dosya.delete(k);
      },
    },
  };
  return { sqlite, dosya, durum, env };
}
const cagir = async (env, kisi, op, { method = 'GET', body, query = '' } = {}) => {
  const ham = body instanceof Uint8Array,
    res = await handlePilot(
      new Request('https://vitrin.local/api/pilot?op=' + op + query, {
        method,
        headers: {
          'oai-authenticated-user-id': kisi.id,
          'oai-authenticated-user-email': kisi.email,
          origin: 'https://vitrin.local',
        },
        body: ham ? body : body ? JSON.stringify(body) : undefined,
      }),
      env
    );
  assert(res.ok, `${op}: ${res.status} ${await res.clone().text()}`);
  return res.json();
};

// 1) Gidiş bütçesi
resetSchemaCache();
const o = ortam();
await ensureSchema(o.env.DB);
const say = async is => {
  const once = o.durum.gidis;
  await is();
  return o.durum.gidis - once;
};
const kur = () => {
  const alan = crypto.randomUUID();
  return ensureSeeded(o.env, alan, Date.now(), '10.0.0.' + alan).then(r => (assert.equal(r, 'ok'), alan));
};
const uclar = [
  ['candidate', 'me', 4],
  ['candidate', 'progress', 5],
  ['candidate', 'save', 3],
  ['reviewer', 'submissions', 5],
  ['admin', 'submissions', 5],
];
const olc = async () => {
  let alan;
  const out = { kurulum: await say(async () => (alan = await kur())) };
  for (const [rol, op] of uclar) out[rol + ' ' + op] = await say(() => cagir(o.env, account(rol, alan), op));
  return out;
};
const az = await olc();
assert(az.kurulum <= 6, `alan kurulumu ${az.kurulum} veritabanı gidişi (bütçe 6)`);
for (const [rol, op, butce] of uclar)
  assert(az[rol + ' ' + op] <= butce, `${rol} ${op}: ${az[rol + ' ' + op]} gidiş (bütçe ${butce})`);
for (let i = 0; i < 40; i++) await kur();
assert.deepEqual(await olc(), az, 'gidiş sayısı alan sayısıyla büyüyor');

// 2) Sorgu planı: aday ve kurulum sorguları ana tabloları baştan sona taramaz. Alan son ekiyle arayan yönetici ve
// değerlendirici listesi (LIKE '%' || ?) bilerek dışarıda: dizin kullanamaz, kişi başına değil ekran başına çalışır.
const taranan = [...o.durum.sorgular]
  .filter(sql => /^\s*(SELECT|UPDATE|DELETE|INSERT)/i.test(sql) && !sql.includes("LIKE '%' || ?"))
  .filter(sql =>
    o.sqlite
      .prepare('EXPLAIN QUERY PLAN ' + sql)
      .all(...Array((sql.match(/\?/g) || []).length).fill(''))
      .some(p => /^SCAN (?!.*(USING|CONSTANT))/.test(p.detail))
  );
assert.deepEqual(taranan, [], 'tabloyu baştan sona tarayan sorgu');

// 3) Toplu kurulum ile uygulama uçları aynı satırları yazar (kimlik, zaman ve dosya anahtarı dışında).
const alan = crypto.randomUUID(),
  yonetici = account('admin', alan),
  degerlendirici = account('reviewer', alan);
const toplu = ortam(),
  uctan = ortam();
for (const x of [toplu, uctan]) {
  resetSchemaCache();
  await ensureSchema(x.env.DB);
}
await seed(toplu.env, alan);
for (const m of [yonetici, degerlendirici])
  uctan.sqlite.prepare('INSERT INTO pilot_members VALUES (?,?,?,?)').run(m.id, m.email, m.role, 'x');
const vakalar = (await cagir(uctan.env, yonetici, 'me')).cases,
  ids = [];
for (const [i, s] of SAMPLES.entries()) {
  const c = vakalar.find(x => x.id === s.case),
    kisi = { id: `vitrin-ornek-${i + 1}-${alan}`, email: `ornek-${i + 1}@ornek.vitrin.aday-atolyesi` };
  const r = await cagir(uctan.env, kisi, 'submit', {
    method: 'POST',
    query: `&case=${c.id}&version=${encodeURIComponent(c.version)}&name=${encodeURIComponent(s.name)}&confirmed=yes`,
    body: Uint8Array.from(Buffer.from(s.base64, 'base64')),
  });
  ids.push(r.id);
}
for (const id of ids.slice(0, 2))
  await cagir(uctan.env, yonetici, 'assign', { method: 'POST', body: { id, reviewer: degerlendirici.id } });
const yazilan = JSON.parse(toplu.sqlite.prepare('SELECT payload FROM pilot_reviews').get().payload);
await cagir(uctan.env, degerlendirici, 'review', {
  method: 'POST',
  body: {
    id: ids[0],
    summary: yazilan.summary,
    items: yazilan.items.map(({ observation, evidence, next }) => ({ observation, evidence, next })),
    criteria: yazilan.criteria.map(({ level, note }) => ({ level, note })),
  },
});
const satirlar = x => ({
  uyeler: x.sqlite.prepare('SELECT id,email,role FROM pilot_members ORDER BY id').all(),
  teslimler: x.sqlite
    .prepare(
      'SELECT user_id,case_id,version,name,size,mime,parent_id,revision_note,reviewer_id,outputs FROM pilot_submissions ORDER BY user_id'
    )
    .all(),
  atamalar: x.sqlite
    .prepare(
      'SELECT s.user_id,a.reviewer_id,a.previous_reviewer_id,a.assigned_by FROM pilot_assignments a JOIN pilot_submissions s ON s.id=a.submission_id ORDER BY s.user_id'
    )
    .all(),
  degerlendirmeler: x.sqlite
    .prepare(
      'SELECT s.user_id,r.reviewer_id,r.payload FROM pilot_reviews r JOIN pilot_submissions s ON s.id=r.submission_id'
    )
    .all(),
  dosyalar: x.sqlite
    .prepare('SELECT user_id,file_key FROM pilot_submissions ORDER BY user_id')
    .all()
    .map(r => {
      const f = x.dosya.get(r.file_key);
      assert(f, 'teslimin dosyası yok: ' + r.user_id);
      return [r.user_id, f.tur, Buffer.from(f.v).toString('base64')];
    }),
});
assert.deepEqual(satirlar(toplu), satirlar(uctan));

// 4) Kurulum sürerken değerlendirici hesabı 'candidate' açılmışsa rolü düzelir; hata olursa alan yarım kalmaz.
const yaris = ortam();
resetSchemaCache();
await ensureSchema(yaris.env.DB);
await cagir(yaris.env, degerlendirici, 'me');
yaris.durum.bozuk = /INSERT INTO pilot_reviews/;
await assert.rejects(ensureSeeded(yaris.env, alan), /deneme hatası/);
for (const t of ['pilot_submissions', 'pilot_assignments', 'pilot_settings'])
  assert.equal(yaris.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n, 0, t + ' yarım kaldı');
yaris.durum.bozuk = null;
assert.equal(await ensureSeeded(yaris.env, alan), 'ok');
assert.equal(
  yaris.sqlite.prepare('SELECT role FROM pilot_members WHERE id=?').get(degerlendirici.id).role,
  'reviewer'
);
console.log(`Demo alanı kurulumu ${az.kurulum} gidiş; satırlar uygulama uçlarıyla aynı.`);
