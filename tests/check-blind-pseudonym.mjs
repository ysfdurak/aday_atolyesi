// Kör değerlendirmede takma ad, şirket rehberindeki e-postalardan hesaplanıp adaya geri götürülememeli (tur 2, 19 Aralık 2026).
// Eskiden takma ad = SHA-256("aday-atolyesi:" + kimlik) ilk 3 bayt; kurumda kimlik e-posta olduğu için değerlendirici
// meslektaşlarının e-postalarını tek tek deneyerek "A-xxxxxx" adayını buluyordu. Takma ad artık kurulumun gizli anahtarıyla (HMAC).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { handlePilot } from '../server/pilot-service.mjs';

const sqlite = new DatabaseSync(':memory:');
for (const f of readdirSync('drizzle')
  .filter(f => f.endsWith('.sql'))
  .sort())
  sqlite.exec(readFileSync('drizzle/' + f, 'utf8').replaceAll('--> statement-breakpoint', ''));
const objects = new Map();
const env = {
  PILOT_OWNER_EMAIL: 'yonetici@firma.test',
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
// Kurum kurulumunda kullanıcı kimliği e-postadır (kurulum/baslat.sh: AUTH_USER_ID_HEADER=AUTH_EMAIL_HEADER).
const headersFor = user => ({
  'oai-authenticated-user-id': user,
  'oai-authenticated-user-email': user,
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
const ADMIN = 'yonetici@firma.test',
  REVIEWER = 'ik.uzmani@firma.test',
  ADAY = 'ali.yilmaz@firma.test';
// Değerlendiricinin elindeki şirket rehberi (adayın e-postası da içinde).
const REHBER = ['ayse.kaya@firma.test', ADAY, 'mehmet.oz@firma.test', 'zeynep.ak@firma.test'];
const eskiTakmaAd = id =>
  'A-' +
  createHash('sha256')
    .update('aday-atolyesi:' + id)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();

for (const u of [ADMIN, REVIEWER, ADAY]) await call(u, 'me');
assert.equal((await call(ADMIN, 'role', { id: REVIEWER, role: 'reviewer' })).status, 200);
const pdf = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
const r = await handlePilot(
  new Request(
    'https://pilot.test/api/pilot?op=submit&case=kpi-paradoksu&version=3.0.0&confirmed=yes&name=Ali_Yilmaz_cevap.pdf',
    { method: 'POST', headers: headersFor(ADAY), body: pdf }
  ),
  env
);
assert.equal(r.status, 201);
const id = (await r.json()).id;
assert.equal((await call(ADMIN, 'settings', { blindReview: true })).status, 200);
assert.equal((await call(ADMIN, 'assign', { id, reviewer: REVIEWER })).status, 200);

const satir = (await json(call(REVIEWER, 'submissions'))).find(x => x.id === id);
assert.equal(satir.blind, true, 'kör değerlendirme açık');
assert.ok(
  !JSON.stringify(satir).includes('ali.yilmaz') && !/Yilmaz/i.test(JSON.stringify(satir)),
  'satırda ad yok'
);
assert.match(satir.user_id, /^A-[0-9A-F]{6}$/);
const bulunan = REHBER.filter(e => eskiTakmaAd(e) === satir.user_id);
assert.deepEqual(bulunan, [], 'takma ad rehberdeki e-postalardan hesaplanamaz');

// Aynı aday her yerde aynı takma adla görünür (dosya adı da), istemciye anahtar gitmez.
const dosya = await call(REVIEWER, 'file&id=' + id);
assert.equal(dosya.status, 200);
assert.ok(
  dosya.headers.get('content-disposition').includes(encodeURIComponent('teslim-' + satir.user_id + '.pdf'))
);
const ikinci = (await json(call(REVIEWER, 'submissions'))).find(x => x.id === id);
assert.equal(ikinci.user_id, satir.user_id, 'takma ad kararlı');
const me = JSON.stringify(await json(call(REVIEWER, 'me')));
assert.ok(
  !me.includes(sqlite.prepare("SELECT value FROM pilot_settings WHERE key='pseudonym_key'").get().value)
);
console.log(
  'PASS: kör değerlendirmede takma ad e-postadan hesaplanamaz, dosya adı ve liste aynı takma adı taşır.'
);
