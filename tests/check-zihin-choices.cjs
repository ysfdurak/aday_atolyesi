// Şıklar soruyu okumadan ele verilmemeli: en uzun şık hep doğru olmaz, bütün sonuçlar doğru cevap olabilir,
// sayım sorusunda eksi şık bulunmaz, aynı veri yeterliliği kalıbı aynı denemede yinelenmez.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const dir = process.env.ADAY_ZIHIN_DIR || 'web/modules/zihin/';
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['engine.js', 'verbal.js', 'spatial.js', 'numeric.js'])
  vm.runInContext(fs.readFileSync(dir + '/' + f, 'utf8'), ctx);
const { Engine } = ctx;
const make = (cat, type, n, variant) =>
  Array.from({ length: n }, (_, i) => Engine.question(cat, type, (i % 3) + 1, variant));

for (const type of [3, 5]) {
  const texts = new Map(make('verbal', type, 600).map(q => [q.visual, q]));
  assert(texts.size >= 6);
  const longest = [...texts.values()].filter(q =>
    q.options.every(o => o === q.answer || o.length < q.answer.length)
  );
  assert(
    longest.length <= texts.size * 0.6,
    `sözel ${type}: ${longest.length}/${texts.size} metinde doğru cevap en uzun şık`
  );
  for (const q of texts.values()) {
    const rival = Math.max(...q.options.filter(o => o !== q.answer).map(o => o.length));
    assert(rival >= q.answer.length * 0.6, 'çeldirici boyu doğru cevaba yakın olmalı: ' + q.answer);
    assert.equal(new Set(q.options).size, 5);
  }
}
const share = (qs, options) =>
  Object.fromEntries(options.map(o => [o, qs.filter(q => q.answer === o).length / qs.length]));
for (const [o, v] of Object.entries(share(make('verbal', 0, 1200), ['Doğru', 'Yanlış', 'Belirlenemez'])))
  assert(v > 0.2, `politika sorusunda “${o}” yeterince çıkmıyor: ${v}`);
const data = make('quant', 5, 2400),
  verdicts = [...new Set(data.flatMap(q => q.options))];
assert.equal(verdicts.length, 5);
for (const [o, v] of Object.entries(share(data, verdicts)))
  assert(v > 0.05, `veri yeterliliğinde “${o}”: ${v}`);
const kinds = new Set(
  Array.from(
    { length: Engine.sufficiencyCount },
    (_, i) => /<b>(.*?)<\/b>/.exec(make('quant', 5, 1, i)[0].visual)[1]
  )
);
assert.equal(kinds.size, 12, 'her kalıp ayrı bir soru');
for (const type of [1, 3, 2])
  for (const q of make('attention', type, 600)) {
    assert(
      q.options.every(o => Number(o) >= 0),
      'kayıt sayısı eksi olamaz: ' + q.options
    );
    assert.equal(q.options.length, 5);
  }
console.log('PASS: şık uzunluğu, sonuç dağılımı, veri yeterliliği kalıpları ve eksi sayım şıkkı denetlendi.');
