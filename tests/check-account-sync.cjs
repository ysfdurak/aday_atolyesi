// Otomatik hesap kaydı: CV gönderilmez, değişmeyen kayıt tekrar gönderilmez,
// başka cihazdaki daha yeni kaydın üzerine yazılmaz (409 → otomatik kayıt kapanır).
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');

const store = new Map();
const localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};
const listeners = {};
const window = {
  addEventListener: (n, f) => (listeners[n] = (listeners[n] || []).concat(f)),
  dispatchEvent: e => (listeners[e.type] || []).forEach(f => f(e)),
};
let user = 'aday-1',
  server = { revision: 3, payload: null, updated: '2026-12-17T04:05:00.000Z' },
  puts = [];
const ctx = {
  window,
  localStorage,
  console,
  Event: class {
    constructor(type) {
      this.type = type;
    }
  },
  document: { hidden: false, addEventListener() {} },
  setInterval: () => 0,
  fetch: async (url, init = {}) => {
    const method = init.method || 'GET';
    if (method === 'GET') return { ok: true, status: 200, json: async () => ({ ...server, userId: user }) };
    const body = JSON.parse(init.body);
    puts.push(body);
    assert.equal(body.userId, user, 'kayıt girişli hesabın kimliğiyle gider');
    if (body.revision !== server.revision)
      return { ok: false, status: 409, json: async () => ({ error: 'conflict' }) };
    server.revision++;
    server.payload = body.payload;
    return { ok: true, status: 200, json: async () => ({ revision: server.revision }) };
  },
};
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('web/core.js', 'utf8'), ctx);
vm.runInContext(fs.readFileSync('web/account-sync.js', 'utf8'), ctx);
const AA = window.AA,
  S = window.AccountSync;
window.PilotProgress = { status: () => 'ready', userId: () => user };

(async () => {
  const st = AA.blank();
  st.cv = { text: 'GİZLİ CV' };
  st.checks = { 'gun-0': true };
  localStorage.setItem('mizac-v2', JSON.stringify({ answers: { c1: 5 }, alias: 'K-001' }));
  localStorage.setItem(AA.KEY, JSON.stringify(st));

  const p = S.payload();
  assert.ok(!JSON.stringify(p).includes('GİZLİ CV'), 'CV metni hesaba gönderilmemeli');
  assert.ok(!('mizac-v2' in p.values), 'Mizaç yanıtları hesaba gönderilmemeli: ekran böyle söz veriyor');

  // Sahibi bilinmeyen çalışma sorulur.
  assert.equal(await S.enable(() => false), null);
  assert.equal(puts.length, 0);
  await S.enable((_, kind) => kind === 'owner');
  assert.equal(puts.length, 1);
  assert.equal(puts[0].revision, 3, 'açılışta güncel sunucu sürümüyle yazılır');
  assert.equal(S.settings().on, true);
  assert.equal(S.settings().revision, 4);

  await S.tick();
  assert.equal(puts.length, 1, 'değişmeyen kayıt yeniden gönderilmez');

  const changed = JSON.parse(localStorage.getItem(AA.KEY));
  changed.checks = { ...changed.checks, 'gun-1': true };
  localStorage.setItem(AA.KEY, JSON.stringify(changed));
  await S.tick();
  assert.equal(puts.length, 2, 'değişen kayıt gönderilir');
  assert.equal(S.settings().revision, 5);

  server.revision = 9; // başka cihaz kaydetti
  server.payload = { values: { [AA.KEY]: JSON.stringify({ ...st, checks: { b: true } }) } };
  changed.checks['gun-2'] = true;
  localStorage.setItem(AA.KEY, JSON.stringify(changed));
  await S.tick();
  assert.equal(puts.at(-1).revision, 5, 'bilinen sürümle denenir, sunucu sürümü kopyalanmaz');
  assert.equal(S.settings().on, false, 'çakışmada otomatik kayıt kapanır');
  assert.match(S.label(), /Başka bir cihazda/);

  // Elle kayıt: bilinmeyen sürüm sorulur, hayır denince hiçbir şey yazılmaz.
  let asked = 0,
    sent = puts.length;
  assert.equal(await S.push(() => (asked++, false)), null);
  assert.equal(asked, 1, 'hesaptaki yeni kayıt sorulmadan ezilmez');
  assert.equal(puts.length, sent, 'vazgeçince gönderim yok');
  assert.equal(await S.push(() => true), 10);
  assert.equal(await S.push(() => assert.fail('bilinen sürümde sorulmaz')), 10);
  assert.equal(puts.length, sent + 1, 'hesapta aynısı duran kayıt yeniden gönderilmez');

  // Boş cihaz dolu hesabın yerine geçemez.
  const keep = new Map(store);
  store.clear();
  sent = puts.length;
  await assert.rejects(
    S.enable(() => true),
    /çalışma yok/
  );
  await assert.rejects(
    S.push(() => true),
    /çalışma yok/
  );
  assert.equal(puts.length, sent);
  for (const [k, v] of keep) store.set(k, v);

  // Başka hesapla yapılmış çalışma yeni girişli hesaba gönderilmez; sahibi dönünce sürer.
  user = 'ik-1';
  window.dispatchEvent({ type: 'pilot-progress' });
  assert.equal(S.foreign(), true);
  await assert.rejects(
    S.push(() => true),
    /başka bir hesapla/
  );
  assert.equal(puts.length, sent);
  user = 'aday-1';
  assert.equal(S.foreign(), false);
  // Cihaz temizlenince sonraki çalışma yeni hesabındır.
  user = 'ik-1';
  AA.keys.forEach(k => store.delete(k));
  S.reset();
  assert.equal(S.settings().owner, 'ik-1');
  for (const [k, v] of keep) if (k === AA.KEY) store.set(k, v);
  assert.equal(S.foreign(), false);

  window.PilotProgress = { status: () => 'guest' };
  const before = puts.length;
  await S.tick();
  assert.equal(puts.length, before, 'misafirken gönderim yapılmaz');
  console.log(
    'PASS: otomatik hesap kaydı CV dışlama, Mizaç dışlama, değişiklik algılama, boş cihaz, başka hesap, sürüm çakışması ve misafir korumasını geçti.'
  );
})().catch(err => {
  console.error(err);
  process.exit(1);
});
