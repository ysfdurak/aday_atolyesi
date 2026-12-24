// Aday yanlış gönderdiği dosyayı değerlendirme başlamadan geri çeker (ADY-06, 24 Aralık 2026). Eskiden tek yol revizyondu;
// ilk dosya (ör. başka şirkete ait belge) değerlendiricide kalıyordu. Dosya silinir, dosya adı olmadan iz kalır.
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

const kayit = id => sqlite.prepare('SELECT * FROM pilot_submissions WHERE id=?').get(id);
const izler = id => sqlite.prepare('SELECT * FROM pilot_withdrawals WHERE submission_id=?').all(id);
const say = objects.size;

// Yetkisiz: girişsiz, başka aday, değerlendirici ve yönetici başkasının teslimini çekemez
const id = await teslim('Baska_Sirket_Sozlesme.pdf');
assert.equal((await call('admin', 'assign', { id, reviewer: 'reviewer' })).status, 200);
await call('veli', 'me');
for (const kim of ['veli', 'reviewer', 'admin'])
  assert.equal((await call(kim, 'withdraw', { id })).status, 404, kim);
assert.equal(
  (
    await handlePilot(
      new Request('https://pilot.test/api/pilot?op=withdraw', {
        method: 'POST',
        headers: { origin: 'https://pilot.test' },
        body: JSON.stringify({ id }),
      }),
      env
    )
  ).status,
  401
);
assert.ok(kayit(id) && objects.size === say + 1);

// Atanmış ama başlanmamış teslim çekilir: kayıt, dosya ve dosya notu gider, iz dosya adı olmadan kalır
assert.deepEqual(await json(call('aday', 'withdraw', { id })), { ok: true, fileDeleted: true });
assert.equal(kayit(id), undefined);
assert.equal(objects.size, say, 'dosya depodan silindi');
assert.equal(izler(id).length, 1);
assert.doesNotMatch(JSON.stringify(izler(id)), /Sozlesme/);
assert.equal((await call('reviewer', 'file&id=' + id)).status, 404);
assert.equal((await json(call('reviewer', 'submissions'))).length, 0, 'değerlendiricinin listesinden düştü');
assert.equal((await call('aday', 'withdraw', { id })).status, 404, 'ikinci kez çekilemez');
assert.equal((await call('reviewer', 'review', geri(id))).status, 403, 'çekilen teslim değerlendirilemez');
// İzi yalnız yönetici görür; aday kendi izini hesap dökümünde görür
assert.equal((await json(call('admin', 'withdrawals')))[0].email, 'aday@example.test');
for (const kim of ['reviewer', 'aday']) assert.equal((await call(kim, 'withdrawals')).status, 403);
assert.equal((await json(call('aday', 'export'))).withdrawals.length, 1);
assert.equal((await json(call('veli', 'export'))).withdrawals.length, 0);

// Değerlendirme başladıysa (taslak) ya da bittiyse çekilemez
const basladi = await teslim('b.pdf');
await call('admin', 'assign', { id: basladi, reviewer: 'reviewer' });
assert.equal((await call('reviewer', 'reviewdraft', taslak(basladi))).status, 200);
let r = await call('aday', 'withdraw', { id: basladi });
assert.equal(r.status, 409);
assert.equal((await r.json()).code, 'review_started');
assert.equal((await call('reviewer', 'review', geri(basladi))).status, 201);
assert.equal((await call('aday', 'withdraw', { id: basladi })).status, 409);
assert.ok(kayit(basladi) && !izler(basladi).length, 'reddedilen istekte iz ve kayıp yok');

// Revizyon zinciri: önce son revizyon
const ilk = await teslim('ilk.pdf');
const rev = await json(
  handlePilot(
    new Request(
      'https://pilot.test/api/pilot?op=submit&case=kpi-paradoksu&version=3.0.0&confirmed=yes&name=rev.pdf&parent=' +
        ilk +
        '&note=x',
      { method: 'POST', headers: headersFor('aday'), body: pdf }
    ),
    env
  )
);
assert.equal((await call('aday', 'withdraw', { id: ilk })).status, 409, 'revizyonu olan teslim');
assert.equal((await call('aday', 'withdraw', { id: rev.id })).status, 200);
assert.equal((await call('aday', 'withdraw', { id: ilk })).status, 200);

// Yarış: aday çekerken değerlendirici taslak açtı → silinmez, iz kalmaz
const yaris = await teslim('yaris.pdf');
await call('admin', 'assign', { id: yaris, reviewer: 'reviewer' });
const hazirla = env.DB.prepare;
env.DB.prepare = sql => {
  if (sql.startsWith('DELETE FROM pilot_submissions'))
    sqlite
      .prepare('INSERT INTO pilot_review_drafts VALUES (?,?,?,?,?)')
      .run('reviewer/' + yaris, 'reviewer', yaris, '{}', 'x');
  return hazirla(sql);
};
assert.equal((await call('aday', 'withdraw', { id: yaris })).status, 409);
env.DB.prepare = hazirla;
assert.ok(kayit(yaris) && !izler(yaris).length);
// Ters yarış: değerlendirici yayımlarken teslim çekildi → sahipsiz geri bildirim kalmaz
const ters = await teslim('ters.pdf');
await call('admin', 'assign', { id: ters, reviewer: 'reviewer' });
env.DB.prepare = sql => {
  if (sql.startsWith('INSERT INTO pilot_reviews'))
    sqlite.prepare('DELETE FROM pilot_submissions WHERE id=?').run(ters);
  return hazirla(sql);
};
r = await call('reviewer', 'review', geri(ters));
env.DB.prepare = hazirla;
assert.equal(r.status, 409);
assert.equal((await r.json()).code, 'withdrawn');
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM pilot_reviews WHERE submission_id=?').get(ters).n, 0);

// Depo silemezse aday "silindi" iletisi almaz
const kalan = await teslim('kalan.pdf');
const sil = env.BUCKET.delete;
env.BUCKET.delete = async () => {
  throw Error('depo');
};
const hata = console.error;
console.error = () => {};
assert.deepEqual(await json(call('aday', 'withdraw', { id: kalan })), { ok: true, fileDeleted: false });
env.BUCKET.delete = sil;
console.error = hata;

// Eski veritabanı: 0005'te kalan kurulum son göçü alınca veri kaybetmeden çalışır
const eski = new DatabaseSync(':memory:');
const { MIGRATIONS } = await import('../server/migrations.mjs');
for (const m of MIGRATIONS.filter(m => m.tag < '0006')) for (const s of m.statements) eski.exec(s);
eski.exec("INSERT INTO pilot_members VALUES ('u','u@x','candidate','2026-12-01')");
for (const m of MIGRATIONS.filter(m => m.tag >= '0006')) for (const s of m.statements) eski.exec(s);
assert.equal(eski.prepare('SELECT COUNT(*) n FROM pilot_members').get().n, 1);
assert.equal(eski.prepare('SELECT COUNT(*) n FROM pilot_withdrawals').get().n, 0);

const ui = readFileSync('web/pilot-ui.js', 'utf8');
assert(ui.includes('data-withdraw=') && ui.includes('geri alınamaz'), 'ekranda düğme ve onay');
console.log(
  'PASS: teslim yalnız sahibi tarafından ve değerlendirme başlamadan geri çekilir; dosya silinir, adsız iz kalır.'
);
