// Görsel sorularda tek doğru cevap. Çözücü üreticiden bağımsız yazılmıştır: hücreleri (satır, sütun) olarak okur.
// 1) Kural uzayının tamamı: bütün örnek satırlar (512 × 512) ve bütün kural makinesi girdileri taranır.
// 2) Üretilen sorular ekrandaki çizimden okunup yeniden çözülür; örneklere uyan her kural aynı şıkkı vermeli.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const dir = process.env.ADAY_ZIHIN_DIR || 'web/modules/zihin/';
const ctx = { console };
ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of ['engine.js', 'verbal.js', 'spatial.js', 'numeric.js'])
  vm.runInContext(fs.readFileSync(dir + '/' + f, 'utf8'), ctx);
const Engine = ctx.Engine;

const cellMaps = [
  (r, c) => [r, c],
  (r, c) => [c, 2 - r],
  (r, c) => [2 - r, 2 - c],
  (r, c) => [2 - c, r],
  (r, c) => [r, 2 - c],
  (r, c) => [2 - r, c],
  (r, c) => [c, r],
  (r, c) => [2 - c, 2 - r],
];
const move = map => {
  const table = new Uint16Array(512);
  for (let m = 0; m < 512; m++)
    for (let i = 0; i < 9; i++)
      if (m & (1 << i)) {
        const [r, c] = map(Math.floor(i / 3), i % 3);
        table[m] |= 1 << (r * 3 + c);
      }
  return table;
};
const moves = cellMaps.map(move);
// Birleştirmeler hücre doğruluk tablosu olarak: yalnız a, yalnız b, ikisi.
const truth = [
  [1, 1, 1],
  [1, 1, 0],
  [0, 0, 1],
  [1, 0, 0],
  [0, 1, 0],
];
const join = ([x, y, both], a, b) => {
  let o = 0;
  for (let i = 0; i < 9; i++) {
    const p = (a >> i) & 1,
      q = (b >> i) & 1;
    if ((p && q && both) || (p && !q && x) || (!p && q && y)) o |= 1 << i;
  }
  return o;
};
const joined = truth.map(t => {
  const out = new Uint16Array(512 * 512);
  for (let a = 0; a < 512; a++) for (let b = 0; b < 512; b++) out[a * 512 + b] = join(t, a, b);
  return out;
});
const rules = moves.flatMap(g =>
  joined.flatMap(j => [(a, b) => j[g[a] * 512 + b], (a, b) => j[a * 512 + g[b]], (a, b) => g[j[a * 512 + b]]])
);
const solveMatrix = (rows, s, t) => [
  ...new Set(rules.filter(f => rows.every(([a, b, c]) => f(a, b) === c)).map(f => f(s, t))),
];
const solveMachine = (pairs, v) => [
  ...new Set(moves.filter(g => pairs.every(([i, o]) => g[i] === o)).map(g => g[v])),
];

const read = html =>
  [...html.matchAll(/aria-label="([01]{9}) desenli kare"/g)].map(x =>
    [...x[1]].reduce((n, d, i) => n | (Number(d) << i), 0)
  );
let twoAnswers = { matrix: 0, machine: 0 };
const N = 2000;
for (const type of [0, 3, 4, 5])
  for (let level = 1; level <= 3; level++)
    for (let n = 0; n < N / 4; n++) {
      const q = Engine.question('shape', type, level),
        m = read(q.visual),
        [key] = read(q.answer),
        machine = type === 5,
        found = machine
          ? solveMachine([m.slice(0, 2), m.slice(2, 4)], m[4])
          : solveMatrix([m.slice(0, 3), m.slice(3, 6)], m[6], m[7]);
      assert(found.includes(key), 'anahtar örneklere uymalı');
      assert.equal(new Set(q.options).size, q.options.length, 'şıklar birbirinden farklı olmalı');
      if (found.length > 1) twoAnswers[machine ? 'machine' : 'matrix']++;
    }
assert.deepEqual(twoAnswers, { matrix: 0, machine: 0 }, 'iki doğru cevaplı görsel soru üretildi');

// Kural makinesi: bir desenin cevabı etkilemesi yalnız hangi simetrilerin onu değiştirmediğine bağlıdır.
// Bu yüzden her simetri sınıfından bir temsilci ile 512 girdinin tamamı bütün uzayı kapsar.
const classes = new Map();
for (let m = 0; m < 512; m++) {
  const k = moves.map(g => +(g[m] === m)).join('');
  if (!classes.has(k)) classes.set(k, m);
}
let machineCases = 0;
for (const g of moves)
  for (const a of classes.values())
    for (const b of classes.values())
      for (let v = 0; v < 512; v++) {
        const pairs = [
          [a, g[a]],
          [b, g[b]],
        ];
        assert.equal(Engine.uniqueMachine(pairs, v, g[v]), solveMachine(pairs, v).length === 1);
        machineCases++;
      }

// Desen matrisi: dokuz anahtar kuralın (üç ön işlem × üç birleştirme) her biri için bütün örnek satırlar.
// Tek satırın bıraktığı rakipler üçüncü satırda ayrışıyorsa denetim soruyu reddetmeli, ayrışmıyorsa kabul etmeli.
let matrixCases = 0;
const probes = [
  [0b000000001, 0b100000010],
  [0b001101111, 0b011101001],
];
for (const pre of [0, 1, 4])
  for (const op of [0, 1, 2]) {
    const keyRule = (a, b) => joined[op][moves[pre][a] * 512 + b];
    for (let a = 0; a < 512; a++)
      for (let b = 0; b < 512; b++) {
        const row = [a, b, keyRule(a, b)],
          [s, t] = probes[(a + b) % 2];
        assert.equal(Engine.uniqueMatrix([row], s, t, keyRule(s, t)), solveMatrix([row], s, t).length === 1);
        matrixCases++;
      }
  }
console.log(
  `PASS: ${N * 3} üretilen görsel soruda tek cevap; ${machineCases} kural makinesi ve ${matrixCases} örnek satır durumu bağımsız çözücüyle aynı.`
);
