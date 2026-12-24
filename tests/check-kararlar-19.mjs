// Kullanıcı kararları, 19 Aralık 2026 (tur 2 Y1, Y2):
//   Y1 kişi kendi teslimine atanamaz ve kendi teslimini değerlendiremez (taslak dahil); sunucu reddeder.
//   Y2 yönetici, başkasına atanmış teslimi değerlendirmeden önce kendine atar; atama izi (pilot_assignments) kalır.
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

// --- Y1: değerlendiricinin kendi teslimi ---
const kendi = await teslim('kendi.pdf', 'reviewer');
const r1 = await call('admin', 'assign', { id: kendi, reviewer: 'reviewer' });
assert.equal(r1.status, 400, 'eskiden 200: değerlendirici kendi teslimine atanıyordu');
assert.equal((await r1.json()).code, 'own_submission');
// Eski veride (kararın öncesinden) kendine atanmış kalmış teslim: yine değerlendiremez, taslak da açamaz
sqlite.prepare('UPDATE pilot_submissions SET reviewer_id=? WHERE id=?').run('reviewer', kendi);
const r2 = await call('reviewer', 'review', geri(kendi));
assert.equal(r2.status, 403, 'eskiden 201: kendi teslimine geri bildirim yayımlıyordu');
assert.equal((await r2.json()).code, 'own_submission');
assert.equal((await call('reviewer', 'reviewdraft', taslak(kendi))).status, 403);
// Yönetici de kendi teslimine ne atanır ne değerlendirir
const yonKendi = await teslim('yon.pdf', 'admin');
assert.equal((await call('admin', 'assign', { id: yonKendi, reviewer: 'admin' })).status, 400);
assert.equal((await call('admin', 'review', geri(yonKendi))).status, 403);
// Başka değerlendiriciye atanabilir ve o değerlendirir
assert.equal((await call('admin', 'assign', { id: kendi, reviewer: 'ikinci' })).status, 200);
assert.equal((await call('ikinci', 'review', geri(kendi))).status, 201);

// --- Y2: yönetici, başkasına atanmış teslimi önce kendine atar ---
const baska = await teslim('baska.pdf');
assert.equal((await call('admin', 'assign', { id: baska, reviewer: 'reviewer' })).status, 200);
const r3 = await call('admin', 'review', geri(baska));
assert.equal(r3.status, 409, 'eskiden 201: yönetici atanan kişinin yerine yayımlıyordu');
assert.equal((await r3.json()).code, 'assign_first');
assert.equal(
  (await call('admin', 'reviewdraft', taslak(baska))).status,
  409,
  'taslak da önce devralmayı ister'
);
assert.equal((await call('admin', 'assign', { id: baska, reviewer: 'admin' })).status, 200);
assert.equal(
  (await call('reviewer', 'review', geri(baska))).status,
  403,
  'devredilen değerlendirici artık yayımlayamaz'
);
assert.equal((await call('admin', 'review', geri(baska))).status, 201);
const iz = sqlite
  .prepare(
    'SELECT reviewer_id,previous_reviewer_id,assigned_by FROM pilot_assignments WHERE submission_id=? ORDER BY rowid'
  )
  .all(baska);
assert.deepEqual(
  iz.map(x => [x.reviewer_id, x.previous_reviewer_id, x.assigned_by]),
  [
    ['reviewer', null, 'admin'],
    ['admin', 'reviewer', 'admin'],
  ]
);
const satir = (await json(call('admin', 'submissions'))).find(r => r.id === baska);
assert.equal(satir.previous_reviewer_email, 'reviewer@example.test', 'yönetici ekranında atama izi');
assert.ok(
  (await json(call('reviewer', 'submissions'))).every(r => !('previous_reviewer_email' in r)),
  'iz yalnız yöneticiye'
);

// Atanmamış teslimi yönetici değerlendirebilir; atama ona yazılır ve izde kalır
const atanmamis = await teslim('atanmamis.pdf');
assert.equal((await call('admin', 'review', geri(atanmamis))).status, 201);
assert.equal(
  sqlite.prepare('SELECT reviewer_id FROM pilot_submissions WHERE id=?').get(atanmamis).reviewer_id,
  'admin'
);
assert.equal(
  sqlite.prepare('SELECT COUNT(*) n FROM pilot_assignments WHERE submission_id=?').get(atanmamis).n,
  1
);
// Değerlendirici atanmamış teslimi değerlendiremez (yalnız kendine atanan)
const ucuncu = await teslim('ucuncu.pdf');
assert.equal((await call('reviewer', 'review', geri(ucuncu))).status, 403);

// Ekran: seçim kutusunda teslimin sahibi yok; değerlendirme formu yalnız kapı açıksa
const ui = readFileSync('web/pilot-ui.js', 'utf8');
assert(
  ui.includes("['reviewer', 'admin'].includes(m.role) && m.id !== r.user_id"),
  'atama listesinde teslimin sahibi yok'
);
assert(ui.includes('data-self-assign'), 'yönetici için "Kendime ata"');
assert(
  ui.includes(
    'r.user_id !== me.user.id && (r.reviewer_id === me.user.id || (admin && !r.reviewer_id && !me.blindReview))'
  ),
  'form koşulu sunucuyla aynı'
);
console.log(
  'PASS: kendi teslimine atama ve değerlendirme reddedilir; yönetici başkasınınkini önce kendine atar, iz kalır.'
);
