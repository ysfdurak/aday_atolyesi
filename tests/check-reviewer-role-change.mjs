// Değerlendiricinin rolü adaya düşürülünce ona atanmış bekleyen teslimler sahipsiz kalmamalı (ön test, 18 Aralık 2026).
// Eskiden: atama satırı eski kişide kalıyor, yönetici ekranı onu "atanmamış" saymıyor ve seçim kutusu başka bir
// değerlendiriciyi seçili gösteriyordu; aday geri bildirimi süresiz bekliyordu. Kişinin müsaitliği değişince ona bağlı
// bekleyen iş gösterilir (hata defteri #254).
import assert from 'node:assert/strict';
import vm from 'node:vm';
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
const teslim = async ad => {
  const r = await handlePilot(
    new Request(
      'https://pilot.test/api/pilot?op=submit&case=kpi-paradoksu&version=3.0.0&confirmed=yes&name=' + ad,
      { method: 'POST', headers: headersFor('aday'), body: pdf }
    ),
    env
  );
  assert.equal(r.status, 201);
  return (await r.json()).id;
};
const bekleyen = await teslim('a.pdf'),
  biten = await teslim('b.pdf');
for (const id of [bekleyen, biten])
  assert.equal((await call('admin', 'assign', { id, reviewer: 'reviewer' })).status, 200);
const outputs = JSON.parse(readFileSync('server/pilot-catalog.json'))[0].outputs;
assert.equal(
  (
    await call('reviewer', 'review', {
      id: biten,
      summary: 'Genel',
      items: outputs.map(() => ({ observation: 'G', evidence: 'D', next: 'S' })),
    })
  ).status,
  201
);

const ctx = { window: {}, Event: class {} };
vm.runInNewContext(readFileSync('web/review-ui.js', 'utf8'), ctx);
const R = ctx.window.ReviewUI;
assert.equal(
  typeof R.needsReviewer,
  'function',
  'ekranın "değerlendirici bekliyor" kararı tek yardımcıdan gelir'
);
const satir = async id => (await json(call('admin', 'submissions'))).find(r => r.id === id);
assert.equal(R.needsReviewer(await satir(bekleyen)), false, 'atanmış değerlendirici varken teslim sahipli');

// Rol düşürülür: yanıt bekleyen işi sayar (geri bildirimi verilmiş teslim sayılmaz).
const yanit = await json(call('admin', 'role', { id: 'reviewer', role: 'candidate' }));
assert.equal(yanit.pending, 1, 'rol değişince bekleyen teslim sayısı söylenir');
const sonra = await satir(bekleyen);
assert.equal(sonra.reviewer_id, 'reviewer', 'atama izi silinmez');
assert.equal(sonra.reviewer_role, 'candidate');
assert.equal(R.needsReviewer(sonra), true, 'rolü düşen kişideki teslim yeniden atanmayı bekler');
assert.equal(R.needsReviewer(await satir(biten)), false, 'geri bildirimi verilmiş teslim kuyruğa dönmez');

// Yeniden atanabilir ve yeni değerlendirici geri bildirim verebilir.
assert.equal((await call('admin', 'assign', { id: bekleyen, reviewer: 'ikinci' })).status, 200);
assert.equal(R.needsReviewer(await satir(bekleyen)), false);
assert.equal((await json(call('admin', 'role', { id: 'ikinci', role: 'reviewer' }))).pending, 0);

// Ekran: bekleyen sayım ve toplu atama aynı yardımcıyı kullanır.
const ui = readFileSync('web/pilot-ui.js', 'utf8');
assert(ui.includes('unassigned = pending.filter(r => root.ReviewUI.needsReviewer(r))'));
assert(
  ui.includes('rows.filter(r => root.ReviewUI.needsReviewer(r))'),
  'toplu atama sahipsiz teslimleri de alır'
);
console.log(
  'PASS: rolü düşen değerlendiricinin bekleyen teslimleri sayılır, atanmamış sayılır ve yeniden atanır.'
);
