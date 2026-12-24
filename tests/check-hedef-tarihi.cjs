// Denetim ADY-05 ve ADY-07 (24 Aralık 2026).
// ADY-05: hedef tarihi bir yıldan uzaksa plan oluşmuyor, ileti yalnız "tarihi kontrol et" diyordu; sınır hiçbir yerde yazmıyordu.
// ADY-07: ilk ekrandaki kart aynı süreyi iki kez yazıyordu ("yaklaşık 2 dakika" ve altta "2 dk çalışma bloğu").
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const depo = new Map(),
  ogeler = {},
  oge = id =>
    (ogeler[id] ??= {
      textContent: '',
      dinle: {},
      addEventListener(tur, fn) {
        this.dinle[tur] = fn;
      },
      contains: () => false,
      querySelector: () => oge(id + ' tarih'),
    });
const c = {
  localStorage: {
    getItem: k => depo.get(k) ?? null,
    setItem: (k, v) => depo.set(k, String(v)),
    removeItem: k => depo.delete(k),
  },
  document: {
    getElementById: id => (id.startsWith('quick-start') ? oge(id) : null),
    querySelector: () => null,
    querySelectorAll: () => [],
    activeElement: null,
  },
  location: { hash: '' },
  FormData: class {
    *[Symbol.iterator]() {
      yield* Object.entries(c.form);
    }
  },
};
c.window = c;
vm.createContext(c);
for (const f of [
  'case-index',
  'case-engine',
  'learning-engine',
  'position-context',
  'module-contracts',
  'core',
  'preparation-plan',
  'evidence-engine',
  'workspace-ux',
])
  vm.runInContext(fs.readFileSync('web/' + f + '.js', 'utf8'), c);
vm.runInContext('var state = AA.blank(), kayit = 0; function save() { kayit++; return true; }', c);
const A = c.AA,
  bugun = A.today(),
  pos = c.Positions.positions[0].id;

const ekran = c.WorkspaceUX.start(),
  alan = /<input name="deadline"[^>]*>/.exec(ekran)[0];
assert(alan.includes(`max="${A.plusDay(bugun, 365)}"`), 'tarih alanında en geç tarih (max) yok: ' + alan);
assert(/en çok 1 yıl/i.test(ekran), 'bir yıl sınırı formda yazmıyor');

c.WorkspaceUX.bind();
const gonder = deadline => {
  oge('quick-start-status').textContent = '';
  vm.runInContext('kayit = 0; state = AA.blank()', c);
  c.form = { positionId: pos, seniority: 'mid', minutes: '30', deadline };
  if (!c.Positions.levels.mid) c.form.seniority = Object.keys(c.Positions.levels)[0];
  oge('quick-start').dinle.submit({ preventDefault() {}, currentTarget: {} });
  return { ileti: oge('quick-start-status').textContent, kayit: vm.runInContext('kayit', c) };
};
for (const uzak of [A.plusDay(bugun, 366), '2036-12-31']) {
  const r = gonder(uzak);
  assert.equal(r.kayit, 0, uzak + ' ile plan oluşmamalı');
  assert(/en çok 1 yıl/i.test(r.ileti), `${uzak}: ileti nedeni söylemiyor: "${r.ileti}"`);
}
assert(/geçmiş/i.test(gonder(A.plusDay(bugun, -1)).ileti), 'geçmiş tarihte neden söylenmiyor');
assert(/tarih/i.test(gonder('').ileti), 'boş tarihte neden söylenmiyor');
assert.equal(gonder(A.plusDay(bugun, 365)).kayit, 1, 'tam bir yıl sonrası kabul edilir');

// İlk adım kartı: süre bir kez.
const ilk = c.WorkspaceUX.home(A.blank(), A.snapshot(c.localStorage)),
  kart = /<article class="next-action"[\s\S]*?<\/article>/.exec(ilk)[0];
assert.equal(
  (kart.match(/\d+\s*(dk|dakika)/g) || []).length,
  1,
  'ilk adım kartında süre bir kez yazmalı: ' + kart
);
const kutu = (ogeler['dashboard-next'] = { contains: () => false, innerHTML: '' });
c.document.getElementById = id => (id === 'dashboard-next' ? kutu : null);
c.WorkspaceUX.refreshProgress(A.blank());
assert.equal(
  (kutu.innerHTML.match(/\d+\s*(dk|dakika)/g) || []).length,
  1,
  'yenilenen kartta süre bir kez yazmalı'
);
const cizim = fs.readFileSync('web/index.html', 'utf8');
assert(!/2 dk çalışma bloğu/.test(cizim), 'önceden çizilmiş ilk ekranda süre iki kez');
console.log('Hedef tarihi: sınır formda ve iletide yazıyor; ilk adım kartında süre bir kez.');
