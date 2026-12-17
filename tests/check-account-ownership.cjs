// Cihazın sahibi ya da hesabın kimliği kesin değilse hiçbir şey kendiliğinden gönderilmez (yeniden denetim N1, N3–N6, N9, N10).
// Her senaryo kendi tarayıcısı ve iki hesaplı küçük bir sunucuyla başlar; web dosyaları gerçektir.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const dir = process.env.ADAY_WEB_DIR || 'web';
const ornek = id => ({
  id,
  title: id,
  topic: '',
  situation: 'S',
  action: 'A',
  result: 'R',
  date: '2026-12-17',
});

function browser(accounts) {
  const store = new Map(),
    listeners = {},
    net = { puts: [], failProgress: false, loseReply: false, cut: false },
    page = { user: null };
  const window = {
    addEventListener: (n, f) => (listeners[n] = (listeners[n] || []).concat(f)),
    dispatchEvent: e => (listeners[e.type] || []).forEach(f => f(e)),
  };
  const reply = (status, body) => ({ ok: status < 400, status, json: async () => structuredClone(body) });
  const ctx = {
    window,
    console,
    Event: class {
      constructor(type) {
        this.type = type;
      }
    },
    AbortController,
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    document: { hidden: false, addEventListener() {}, getElementById: () => null },
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
    },
    fetch: async (url, init = {}) => {
      if (net.cut) throw new TypeError('Failed to fetch');
      const uid = page.user,
        row = accounts[uid];
      if (/op=progress/.test(url)) {
        if (net.failProgress) throw new TypeError('Failed to fetch');
        if (!uid) return reply(200, { guest: true });
        return reply(200, {
          userId: uid,
          cases: [],
          save: row ? { revision: row.revision, updated: row.updated } : null,
        });
      }
      if (!init.method || init.method === 'GET')
        return reply(200, { userId: uid, ...(row || { revision: 0, payload: null }) });
      const body = JSON.parse(init.body);
      net.puts.push({ uid, body });
      if ((row?.revision || 0) !== body.revision) return reply(409, { error: 'çakışma' });
      accounts[uid] = { revision: body.revision + 1, payload: body.payload, updated: '2026-12-17T05:00:00Z' };
      if (net.loseReply) throw new TypeError('Failed to fetch');
      return reply(200, { revision: body.revision + 1, updated: accounts[uid].updated });
    },
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['core', 'pilot-progress', 'account-sync'])
    vm.runInContext(fs.readFileSync(dir + '/' + f + '.js', 'utf8'), ctx);
  const { AA, AccountSync: S, PilotProgress: P } = window;
  const settle = () => new Promise(done => setTimeout(done, 20));
  return {
    store,
    net,
    AA,
    S,
    P,
    // Giriş ve çıkış tam sayfa geçişidir; burada durum isteğinin yenilenmesi yeter.
    async as(user) {
      page.user = user;
      await P.refresh(true);
      await settle();
    },
    write: (...ids) =>
      store.set(AA.KEY, JSON.stringify({ ...AA.blank(), examples: ids.map(ornek), cv: { text: 'CV' } })),
    put: server => {
      accounts[page.user] = server;
    },
  };
}
const ids = row => JSON.parse(row.payload.values['aa-state-v1']).examples.map(x => x.id);
const row = (AA, revision, ...list) => ({
  revision,
  updated: '2026-12-16T05:00:00Z',
  payload: {
    schema: 'aday-atolyesi-backup-v1',
    values: { [AA.KEY]: JSON.stringify({ ...AA.blank(), examples: list.map(ornek), cv: {} }) },
  },
});
const failures = [];
const test = async (name, fn) => {
  try {
    await fn();
  } catch (err) {
    failures.push(name + ': ' + err.message.split('\n')[0]);
  }
};
const yes = () => true;

(async () => {
  await test('N1 eski sürümün açık otomatik kaydı ilk giriş yapana yazmaz', async () => {
    const acc = {},
      b = browser(acc);
    acc.ik = row(b.AA, 1, 'IK1');
    b.write('A1', 'A-YENI');
    b.store.set('aa-autosync-v1', JSON.stringify({ on: true, revision: 1, hash: 'eski', at: '2026-12-15' }));
    await b.as('ik');
    assert.equal(b.net.puts.length, 0);
    assert.deepEqual(ids(acc.ik), ['IK1']);
    assert.equal(b.S.settings().on, false);
    assert.match(b.S.label(), /bilinmiyor/);
    const sorular = [];
    await b.S.push((_, kind) => (sorular.push(kind), kind === 'owner'), 'ik');
    assert.deepEqual(sorular, ['owner', 'replace'], 'önce sahibi, sonra hesaptaki kayıt sorulur');
    assert.equal(b.net.puts.length, 0);
  });
  await test('N3 durum isteği kesikken başka hesaba gönderilmez', async () => {
    const acc = {},
      b = browser(acc);
    await b.as('aday');
    b.write('A1');
    const c = browser(acc);
    for (const [k, v] of b.store) c.store.set(k, v);
    c.net.failProgress = true;
    await c.as('yonetici');
    await assert.rejects(c.S.push(yes, 'yonetici'), /başka bir hesapla/);
    assert.equal(c.net.puts.length, 0);
    // Ekrandaki hesap ile tarayıcının girişli hesabı farklıysa da gönderilmez.
    c.net.failProgress = false;
    c.store.clear();
    c.write('X');
    await assert.rejects(c.S.push(yes, 'aday'), /doğrulanamadı/);
    assert.equal(c.net.puts.length, 0);
  });
  await test('N4 otomatik kayıt onayı hesapla birlikte gider', async () => {
    const acc = {},
      b = browser(acc);
    await b.as('aday');
    b.write('A1');
    await b.S.enable(yes, 'aday');
    assert.equal(b.S.isOn(), true);
    acc.ik = row(b.AA, 4, 'IK1');
    await b.as('ik');
    assert.equal(b.S.isOn(), false);
    assert.equal(b.S.label(), 'Otomatik kayıt kapalı.');
    b.store.set(b.AA.KEY, acc.ik.payload.values[b.AA.KEY]);
    b.S.remember({ ...acc.ik, userId: 'ik' });
    assert.equal(b.S.settings().on, false);
    b.write('IK1', 'IK2');
    const once = b.net.puts.length;
    await b.S.tick();
    assert.equal(b.net.puts.length, once);
  });
  await test('N5 kayıttan sonra hesap bilgisi güncel', async () => {
    const acc = {},
      b = browser(acc);
    await b.as('aday');
    b.write('A1');
    await b.S.enable(yes, 'aday');
    assert.equal(b.P.save().revision, b.S.settings().revision);
    b.write('A1', 'A2');
    await b.S.tick();
    assert.equal(b.S.settings().revision, 2);
    assert.equal(b.P.save().revision, 2);
  });
  await test('N6 girişsiz çalışma kaybolmaz, sorularak hesaba bağlanır', async () => {
    const acc = {},
      b = browser(acc);
    await b.as('ik');
    await b.as(null);
    b.write('BENIM');
    await b.as('aday');
    assert.equal(b.S.ownership('aday'), 'unknown');
    assert.equal(await b.S.push(() => false, 'aday'), null);
    assert.equal(b.net.puts.length, 0);
    assert.equal(await b.S.push((_, kind) => kind === 'owner', 'aday'), 1);
    assert.deepEqual(ids(acc.aday), ['BENIM']);
  });
  await test('N9 yanıtı kaybolan kayıt başka cihaz sanılmaz', async () => {
    const acc = {},
      b = browser(acc);
    await b.as('aday');
    b.write('A1');
    b.net.loseReply = true;
    await assert.rejects(b.S.push(yes, 'aday'), /Bağlantı kurulamadı/);
    b.net.loseReply = false;
    const hayir = () => assert.fail('kendi kaydı için sorulmamalı');
    assert.equal(await b.S.push(hayir, 'aday'), 1);
    assert.equal(b.net.puts.length, 1, 'aynı kayıt ikinci kez gönderilmez');
    await b.S.enable(hayir, 'aday');
    b.write('A1', 'A2');
    b.net.loseReply = true;
    await b.S.tick();
    b.net.loseReply = false;
    b.write('A1', 'A2', 'A3');
    await b.S.tick();
    assert.equal(b.S.isOn(), true, 'otomatik kayıt kapanmaz');
    assert.deepEqual(ids(acc.aday), ['A1', 'A2', 'A3']);
    // Gerçek çakışma yine durdurur.
    acc.aday = row(b.AA, 9, 'B-CIHAZ');
    b.write('A1', 'A4');
    await b.S.tick();
    assert.equal(b.S.isOn(), false);
    assert.deepEqual(ids(acc.aday), ['B-CIHAZ']);
  });
  await test('N10 gönderilecek çalışma yoksa boş kayıt yazılmaz', async () => {
    const acc = {},
      b = browser(acc);
    await b.as('aday');
    b.store.set('mizac-v2', JSON.stringify({ answers: { c1: 4 }, scenarios: {}, motives: [], step: 1 }));
    await assert.rejects(b.S.push(yes, 'aday'), /Mizaç yanıtları yalnız bu cihazda/);
    assert.equal(b.net.puts.length, 0);
    await b.S.enable(yes, 'aday');
    assert.equal(b.net.puts.length, 0);
    assert.equal(b.S.isOn(), true, 'onay verilir, ilk çalışmada gönderilir');
    b.write('A1');
    await b.S.tick();
    assert.deepEqual(ids(acc.aday), ['A1']);
  });
  assert.deepEqual(failures, []);
  console.log(
    'PASS: sahip ve kimlik belirsizken gönderim yok; onay hesaba bağlı; kaybolan yanıt ve boş kayıt doğru.'
  );
})().catch(err => {
  console.error(err);
  process.exit(1);
});
