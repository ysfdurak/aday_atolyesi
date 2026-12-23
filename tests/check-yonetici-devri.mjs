// Yönetici devri (denetim ADY-03, 24 Aralık 2026): tek yönetici ayrılınca atama yapılamıyor, ayar değişikliği işe yaramıyordu.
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
const rol = id => sqlite.prepare('SELECT role FROM pilot_members WHERE id=?').get(id)?.role;
for (const u of ['admin', 'yeni', 'aday']) await call(u, 'me');
assert.equal((await call('aday', 'role', { id: 'yeni', role: 'admin' })).status, 403, 'aday yönetici atayamaz');
assert.equal((await call('admin', 'role', { id: 'admin', role: 'candidate' })).status, 400, 'kendi rolünü değiştiremez');
assert.equal((await call('admin', 'role', { id: 'yeni', role: 'sahip' })).status, 400, 'bilinmeyen rol');
assert.equal((await call('admin', 'role', { id: 'yok', role: 'admin' })).status, 404);
assert.equal((await call('admin', 'role', { id: 'yeni', role: 'admin' })).status, 200);
assert.equal(rol('yeni'), 'admin');
assert.equal((await call('yeni', 'members')).status, 200, 'ikinci yönetici yönetir');
assert.equal((await call('yeni', 'role', { id: 'admin', role: 'candidate' })).status, 409, 'kurulum ayarındaki yönetici düşürülemez');
// BT ayarı yeni kişiye çevirir: daha önce aday olarak girmiş kişi bir sonraki istekte yönetici olur, eskisi düşürülebilir
env.PILOT_OWNER_EMAIL = ' Aday@example.test ';
assert.equal((await json(call('aday', 'me'))).user.role, 'admin');
assert.equal((await call('aday', 'role', { id: 'admin', role: 'candidate' })).status, 200);
assert.equal((await call('admin', 'members')).status, 403, 'ayrılan kişi artık yönetemez');
assert.equal((await call('aday', 'role', { id: 'yeni', role: 'reviewer' })).status, 200);
// Son yönetici: koşul SQL'de; ayar boşken bile en az bir yönetici kalır
env.PILOT_OWNER_EMAIL = '';
await call('aday', 'role', { id: 'yeni', role: 'admin' });
const [a, b] = await Promise.all([call('aday', 'role', { id: 'yeni', role: 'candidate' }), call('yeni', 'role', { id: 'aday', role: 'candidate' })]);
assert.ok(sqlite.prepare("SELECT COUNT(*) n FROM pilot_members WHERE role='admin'").get().n >= 1, `yönetici kalmadı (${a.status}, ${b.status})`);
console.log('Yönetici devri: ikinci yönetici, ayarla devir ve son yönetici koruması çalışıyor.');
