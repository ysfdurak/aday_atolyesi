const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
for (const f of ['numeric', 'engine', 'verbal', 'spatial', 'coach', 'discovery', 'assessment', 'pilot'])
  require('../web/modules/zihin/' + f + '.js');
const nodes = new Map(),
  values = new Map(),
  node = () => ({
    innerHTML: '',
    textContent: '',
    style: {},
    classList: { toggle() {} },
    value: '',
    addEventListener() {},
  }),
  storage = {
    getItem: k => values.get(k) || null,
    setItem: (k, v) => values.set(k, v),
    removeItem: k => values.delete(k),
  };
const ctx = {
  window: null,
  Engine,
  Numeric,
  Coach,
  Discovery,
  Assessment,
  Pilot,
  document: {
    querySelector(s) {
      if (!nodes.has(s)) nodes.set(s, node());
      return nodes.get(s);
    },
    querySelectorAll: () => [],
    addEventListener() {},
    hidden: false,
  },
  location: { hash: '#home' },
  localStorage: storage,
  confirm: () => true,
  setInterval: () => 1,
  clearInterval() {},
  setTimeout() {},
  console,
  Blob,
  URL,
  addEventListener() {},
  scrollTo() {},
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('web/position-context.js', 'utf8'), ctx);
vm.runInContext(
  // DOMParser yok; süzme tarayıcıda denenir (tests/ekran/zararli_yedek_testi.py).
  'globalThis.GuvenliHtml = { kayit: x => x };\n' + fs.readFileSync('web/modules/zihin/app.js', 'utf8'),
  ctx
);
vm.runInContext(
  "start('learn','all',null,1,{pattern:['quant','logic'],domainLevels:{quant:1,logic:3}})",
  ctx
);
let s = JSON.parse(values.get('zp-session-v1'));
assert.equal(s.questions.length, 12);
assert(s.questions.every(q => q.level === (q.cat === 'quant' ? 1 : 3)));
vm.runInContext('positionPage()', ctx);
nodes.get('#positionChoice').value = 'data_analyst';
nodes.get('#positionSeniority').value = 'entry';
vm.runInContext('startPositionPark()', ctx);
s = JSON.parse(values.get('zp-session-v1'));
assert.equal(s.positionContext.positionId, 'data_analyst');
assert(s.questions.every(q => ['quant', 'logic', 'num'].includes(q.cat)));
assert(s.questions.every(q => q.level === 1));
assert(ctx.Positions.load(storage).positionId === 'data_analyst');
vm.runInContext("start('exam','all',null,2,profiles.find(p=>p.id==='graded'))", ctx);
s = JSON.parse(values.get('zp-session-v1'));
assert.equal(s.questions.length, 36);
assert.equal(new Set(s.questions.map(q => q.cat)).size, 6);
assert.deepEqual([...new Set(s.questions.map(q => q.level))], [1, 2, 3]);
// Mizaç context uses conditions and positions; raw preference scores are invariant.
const M = require('../web/modules/mizac/engine.js'),
  m = { ...ctx, score: M.score };
m.window = m;
vm.createContext(m);
vm.runInContext(fs.readFileSync('web/modules/mizac/position-review.js', 'utf8'), m);
const record = {
  answers: Object.fromEntries(M.ITEMS.map(q => [q.id, 3])),
  scenarios: {},
  motives: [0, 1],
  positionReviews: {},
};
const before = JSON.stringify(M.score(record.answers)),
  dataPos = ctx.Positions.get('data_analyst'),
  warehouse = ctx.Positions.get('warehouse_ops');
const a = m.MizacPosition.rows(record, dataPos, {
    deadline: 'fixed',
    coordination: 'many',
    uncertainty: 'high',
    autonomy: 'broad',
  }),
  b = m.MizacPosition.rows(record, warehouse, {
    deadline: 'flexible',
    coordination: 'low',
    uncertainty: 'low',
    autonomy: 'supervised',
  });
assert.equal(a.length, 8);
assert.notEqual(a[0].task, b[0].task);
assert.notEqual(a[0].contextual, b[0].contextual);
assert.notEqual(a.find(x => x.id === 'pace').contextual, b.find(x => x.id === 'pace').contextual);
assert.equal(JSON.stringify(M.score(record.answers)), before);
assert(!m.MizacPosition.html(record).includes('uyum yüzdesi:'));
// Switching a position in the real role engine archives and restores the previous answers.
const r = {
  window: null,
  document: { querySelector: () => ({ innerHTML: '', addEventListener() {} }), querySelectorAll: () => [] },
  localStorage: storage,
  console,
};
r.window = r;
vm.createContext(r);
for (const f of ['position-context.js', 'modules/rol/content.js', 'modules/rol/app.js'])
  vm.runInContext(fs.readFileSync('web/' + f, 'utf8'), r);
const profile = id => {
  const p = r.Positions.get(id);
  return {
    positionId: id,
    seniority: 'entry',
    roleType: p.roleType,
    roleTitle: p.name,
    depth: 'standard',
    priorities: r.Positions.priorities(id, r.CONTENT.dimensions),
  };
};
r.A = profile('data_analyst');
r.B = profile('warehouse_ops');
vm.runInContext('activateProfile(A);state.answers={R10:0};activateProfile(B)', r);
assert.equal(vm.runInContext('Object.keys(state.answers).length', r), 0);
vm.runInContext('activateProfile(A)', r);
assert.equal(vm.runInContext('state.answers.R10', r), 0);
console.log(
  'PASS: actual position park has correct domains and per-domain levels; balanced baseline unchanged; Mizaç conditions vary context without rescoring; role position answers archive and restore.'
);
