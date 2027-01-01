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
  // Sayfa yenilenince bellekteki ileti gider; neden cihazda durduğu için yine söylenir.
  vm.runInContext(fs.readFileSync('web/account-sync.js', 'utf8'), ctx);
  assert.match(window.AccountSync.error(), /Başka bir cihazda/);
  window.AccountSync = S;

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

  // Olağan metin (31 Aralık 2026): "Onay = 3 gün" yazınca kayıt sessizce duruyor, etiket "açık" demeyi sürdürüyordu.
  user = 'aday-1';
  AA.keys.forEach(k => store.delete(k));
  S.reset();
  server = { revision: 1, payload: null, updated: '2026-12-31T10:00:00.000Z' };
  const yaz = metin => {
    const x = AA.blank();
    x.examples = [
      { id: 'o', title: 'T', topic: 't', situation: metin, action: 'a', result: 'r', date: '2026-12-31' },
    ];
    localStorage.setItem(AA.KEY, JSON.stringify(x));
    return x;
  };
  yaz('ilk');
  await S.enable(() => true);
  yaz('Onay = 3 gün; JavaScript: en az 2 yıl; <form> etiketi');
  await S.tick();
  assert.match(server.payload.values[AA.KEY], /Onay = 3 gün/, 'olağan metin hesaba gider');
  assert.match(S.label(), /^Otomatik kayıt açık · son gönderim/);

  // Hazırlanamayan ya da sunucunun almadığı kayıt etikette söylenir, "açık" denmez; düzelince kendiliğinden geçer.
  let haber = 0;
  window.addEventListener('account-sync', () => haber++);
  const bozuk = yaz('son');
  bozuk.examples[0].learning = 'x'.repeat(3001);
  localStorage.setItem(AA.KEY, JSON.stringify(bozuk));
  await S.tick();
  assert.match(S.label(), /yapılamıyor: Deneyim ayrıntıları geçersiz\./);
  assert.doesNotMatch(S.label(), /açık/);
  assert.equal(haber, 1, 'açık ekran haber alır');
  await S.tick();
  assert.equal(haber, 1, 'aynı hata ekranı yeniden çizdirmez');
  yaz('düzeldi');
  const oncekiFetch = ctx.fetch;
  ctx.fetch = async (u, i = {}) =>
    i.method === 'PUT'
      ? { ok: false, status: 413, json: async () => ({ error: 'Kayıt çok büyük.' }) }
      : oncekiFetch(u, i);
  await S.tick();
  assert.match(S.label(), /gönderilemedi: Kayıt çok büyük\./);
  ctx.fetch = async () => {
    throw Error('ağ yok');
  };
  await S.tick();
  assert.match(S.label(), /bağlantı gelince yeniden denenecek/);
  ctx.fetch = oncekiFetch;
  await S.tick();
  assert.match(S.label(), /^Otomatik kayıt açık · son gönderim/);
  assert.match(server.payload.values[AA.KEY], /düzeldi/);

  // Açılış ekranında vakaların yalnız özeti vardır (case-index). Alıştırma yanıtı taşıyan kayıt gönderilmeden önce tam
  // metin iner (1 Ocak 2027: kayıt gitmiyor, ekranda "Cannot read properties of undefined" yazıyordu).
  for (const f of ['case-index', 'case-engine', 'learning-engine'])
    vm.runInContext(fs.readFileSync('web/' + f + '.js', 'utf8'), ctx);
  let indirme = 0,
    kopuk = false;
  window.CaseContent = {
    load: async () => {
      if (kopuk) throw Error('Vaka belgeleri yüklenemedi. Bağlantını kontrol edip tekrar dene.');
      if (indirme++) return;
      for (const f of ['case-archive-v1', 'case-data'])
        vm.runInContext(fs.readFileSync('web/' + f + '.js', 'utf8'), ctx);
    },
  };
  const V = window.CaseEngine,
    c = window.CASE_CATALOG.find(x => x.learning),
    gorev = c.tasks?.length || 12;
  let vaka = { ...V.blank(c), answers: {} };
  const tam = vm.createContext({ console });
  tam.window = tam;
  for (const f of ['case-archive-v1', 'case-data', 'case-engine', 'learning-engine'])
    vm.runInContext(fs.readFileSync('web/' + f + '.js', 'utf8'), tam);
  const tc = tam.CASE_CATALOG.find(x => x.id === c.id);
  vaka = {
    ...tam.CaseEngine.blank(tc),
    answers: Object.fromEntries(tc.tasks.map((_, i) => ['task' + i, 'yanıt ' + i])),
  };
  vaka = tam.CaseEngine.submit(tc, vaka, '2026-12-31T10:00:00Z');
  vaka.learning = { ...vaka.learning, practice: { 0: 'alıştırma yanıtım' } };
  assert(gorev);
  const vakali = yaz('vaka çalışması var');
  vakali.assessments = { [tam.CaseEngine.keyFor(tc)]: vaka };
  kopuk = true;
  localStorage.setItem(AA.KEY, JSON.stringify(vakali));
  await S.tick();
  assert.match(S.label(), /yapılamıyor: Vaka belgeleri yüklenemedi/);
  kopuk = false;
  await S.tick();
  assert.match(S.label(), /^Otomatik kayıt açık · son gönderim/, S.label());
  assert.match(server.payload.values[AA.KEY], /alıştırma yanıtım/);
  assert.equal(indirme, 1);
  await S.tick();
  assert.equal(indirme, 1, 'değişmeyen kayıt için vaka metni inmez');

  // Beklenmeyen hatanın ham metni ekrana çıkmaz; otomatik kaydı kapatmak eski hatayı da kaldırır.
  const asil = AA.validateBackup;
  AA.validateBackup = () => null.x;
  const sus = console.error;
  console.error = () => {};
  yaz('ham hata');
  await S.tick();
  assert.match(S.label(), /yapılamıyor: Kayıt okunamadı\./);
  assert.doesNotMatch(S.label(), /Cannot|undefined|null/);
  AA.validateBackup = asil;
  console.error = sus;
  S.disable();
  assert.equal(S.label(), 'Otomatik kayıt kapalı.');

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
