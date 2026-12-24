// Kör değerlendirme yöneticiyi de kapsar (ADY-04, 24 Aralık 2026). Küçük kurumda yönetici aynı zamanda İK değerlendiricisidir;
// eskiden kör ayar açıkken bile teslimi e-posta ve dosya adını görerek puanlıyordu.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { handlePilot } from '../server/pilot-service.mjs';

// --- Servis (check-review.mjs ile aynı küçük sunucu) ---
const sqlite = new DatabaseSync(':memory:');
for (const f of readdirSync('drizzle')
  .filter(f => f.endsWith('.sql'))
  .sort())
  sqlite.exec(readFileSync('drizzle/' + f, 'utf8').replaceAll('--> statement-breakpoint', ''));
const objects = new Map();
const env = {
  PILOT_OWNER_EMAIL: 'admin@example.test',
  DB: {
    prepare(sql) {
      let args = [];
      return {
        bind(...a) {
          args = a;
          return this;
        },
        async first() {
          return sqlite.prepare(sql).get(...args) || null;
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...args) };
        },
        async run() {
          return { meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } };
        },
      };
    },
  },
  BUCKET: {
    async put(k, v) {
      objects.set(k, v);
    },
    async get(k) {
      return objects.has(k) ? { body: objects.get(k) } : null;
    },
    async delete(k) {
      objects.delete(k);
    },
  },
};
const headersFor = user => ({
  'oai-authenticated-user-id': user,
  'oai-authenticated-user-email': user + '@example.test',
  origin: 'https://pilot.test',
});
const call = (user, op, body) =>
  handlePilot(
    new Request('https://pilot.test/api/pilot?op=' + op, {
      method: body ? 'POST' : 'GET',
      headers: { ...headersFor(user), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env
  );
const json = async r => (await r).json();
for (const u of ['admin', 'reviewer', 'ikinci', 'aday']) await call(u, 'me');
assert.equal((await call('admin', 'role', { id: 'reviewer', role: 'reviewer' })).status, 200);
assert.equal((await call('admin', 'role', { id: 'ikinci', role: 'reviewer' })).status, 200);
const pdf = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
const teslim = async (ad, kim = 'aday') => {
  const r = await handlePilot(
    new Request(
      'https://pilot.test/api/pilot?op=submit&case=kpi-paradoksu&version=3.0.0&confirmed=yes&name=' + ad,
      { method: 'POST', headers: headersFor(kim), body: pdf }
    ),
    env
  );
  assert.equal(r.status, 201);
  return (await r.json()).id;
};
const outputs = JSON.parse(readFileSync('server/pilot-catalog.json'))[0].outputs;
const geri = id => ({
  id,
  summary: 'Genel',
  items: outputs.map(() => ({ observation: 'G', evidence: 'D', next: 'S' })),
});
const taslak = id => ({
  id,
  summary: 'Taslak',
  items: outputs.map(() => ({ observation: '', evidence: '', next: '' })),
});

const listede = async (kim, id, ek = '') =>
  (await json(call(kim, 'submissions&liste=1' + ek))).rows.find(r => r.id === id);
const id = await teslim('Ali_Yilmaz.pdf');
const onceki = await teslim('Ali_Yilmaz_v2.pdf'); // aynı aday, aynı vaka: zincirden kimlik sızmasın

// Kör ayar kapalıyken davranış eskisi gibi
assert.equal((await listede('admin', id)).email, 'aday@example.test');
assert.equal((await call('admin', 'settings', { blindReview: true })).status, 200);
assert.equal(
  (await call('reviewer', 'settings', { blindReview: false })).status,
  403,
  'ayarı yalnız yönetici değiştirir'
);

// Atanmamış teslimi yönetici kimliği görerek puanlayamaz; önce kendine atar
for (const [op, govde] of [
  ['review', geri(id)],
  ['reviewdraft', taslak(id)],
]) {
  const r = await call('admin', op, govde);
  assert.equal(r.status, 409, op + ': eskiden kabul ediliyordu');
  assert.equal((await r.json()).code, 'assign_first');
}
assert.equal((await listede('admin', id)).email, 'aday@example.test', 'atama için kimlik görünür kalır');
assert.equal((await call('admin', 'assign', { id, reviewer: 'admin' })).status, 200);

const gizli = async neden => {
  for (const t of [id, onceki]) {
    const satir = await listede('admin', t);
    assert.equal(satir.blind, true, neden);
    assert.doesNotMatch(JSON.stringify(satir), /aday@|Yilmaz/i, neden + ': satırda kimlik var');
    const dosya = await call('admin', 'file&id=' + t);
    assert.doesNotMatch(
      dosya.headers.get('content-disposition'),
      /Yilmaz/i,
      neden + ': dosya adında kimlik var'
    );
    assert.doesNotMatch(
      await (await call('admin', 'file-workspace&id=' + t)).text(),
      /Yilmaz/i,
      neden + ': çalışma alanında'
    );
  }
};
await gizli('yönetici kendine atadı');
for (const q of ['aday@', 'yilmaz'])
  assert.equal(await listede('admin', id, '&q=' + q), undefined, q + ' araması kimliği ele veriyor');
assert.ok(await listede('admin', id, '&q=' + id), 'teslim koduyla aranınca bulunur');
assert.equal((await call('admin', 'reviewdraft', taslak(id))).status, 200);
await gizli('taslak kaydedildi');

// Başka adayın, yöneticiye atanmamış teslimi açık kalır: yönetici atama yapabilmeli
const baska = await teslim('Veli.pdf', 'veli');
assert.equal((await listede('admin', baska)).email, 'veli@example.test');
// Yayımlandıktan sonra yönetim için kimlik geri gelir; değerlendirici ise hiç görmez
assert.equal((await call('admin', 'review', geri(id))).status, 201);
assert.equal((await listede('admin', id)).email, 'aday@example.test');
assert.equal((await call('admin', 'assign', { id: baska, reviewer: 'reviewer' })).status, 200);
assert.equal((await call('reviewer', 'review', geri(baska))).status, 201);
assert.equal((await listede('reviewer', baska)).blind, true);
// Kendi teslimi kendisine kör değildir
const kendi = await teslim('benim.pdf', 'admin');
assert.equal((await listede('admin', kendi)).name, 'benim.pdf');
console.log(
  'PASS: kör değerlendirmede yönetici de önce kendine atar; kendine atadığı zincirde kimlik, dosya adı ve arama kapalı.'
);
