const assert = require('node:assert/strict');
const A = require('../web/core.js');
const store = values => ({ getItem: k => (values[k] === undefined ? null : JSON.stringify(values[k])) });
let p = {
  role: 'analyst',
  title: 'Süreç Analisti',
  start: '2026-10-30',
  deadline: '2026-11-13',
  minutes: 45,
  people: false,
  employed: false,
  job: '',
};
assert(A.validProfile(p));
assert(!A.validProfile({ ...p, deadline: '2026-10-29' }));
assert(!A.validProfile({ ...p, role: 'unknown' }));
let state = { ...A.blank(), profile: p };
let s = A.snapshot(store({}));
let ts = A.tasks(state, s, '2026-10-30');
assert.equal(ts[0].id, 'baseline');
assert.equal(ts.length, 1);
assert(!ts[0].done);
let report = {
  sample: false,
  overall: { correct: 4, total: 10, answered: 10 },
  domains: [
    { id: 'quant', answered: 6, correct: 5, total: 6 },
    { id: 'verbal', answered: 6, correct: 1, total: 6 },
    { id: 'logic', answered: 1, correct: 0, total: 6 },
  ],
};
s = A.snapshot(
  store({
    'zp-data-v1': { sessions: [{ mode: 'exam' }], reports: [report], answers: [] },
    'mizac-v2': { complete: true },
  })
);
assert.equal(A.focus(s, p), 'verbal');
assert(A.tasks(state, s, '2026-10-30')[0].href.endsWith('/verbal'));
assert.equal(A.snapshot(store({ 'zp-data-v1': { reports: [{ ...report, sample: true }] } })).report, null);
assert(!A.tasks(state, s, '2026-10-30').some(t => t.id.startsWith('role')));
assert(
  A.tasks({ ...state, profile: { ...p, people: true, minutes: 90 } }, s, '2026-10-30').some(t =>
    t.id.startsWith('role')
  )
);
const short = A.tasks({ ...state, profile: { ...p, minutes: 15 } }, A.snapshot(store({})), '2026-10-30');
assert.equal(short[0].id, 'orientation');
assert.equal(A.today(new Date('2026-10-30T22:00Z')), '2026-10-31');
assert.equal(A.days('2026-10-30', '2026-11-01'), 2);
let b = { schema: 'aday-atolyesi-backup-v1', values: { [A.KEY]: JSON.stringify(state) } };
assert.deepEqual(A.validateBackup(b), b.values);
assert.throws(() => A.validateBackup({ ...b, values: { ...b.values, 'not-allowed': '{}' } }));
// Kullanıcının yazdığı metin süzülmez (31 Aralık 2026): "JavaScript: 3 yıl" yazan CV'nin kendi yedeği geri yüklenmiyordu.
// Ekranda çalışmadığını tests/ekran/zararli_yedek_testi.py gösterir.
const yedek = (deger, modul = {}) => ({ ...b, values: { [A.KEY]: JSON.stringify(deger), ...modul } });
const ornek = { id: 'o1', title: '', topic: '', situation: '', action: '', result: '', date: '2026-12-31' };
const zihin = e => ({
  'zp-data-v1': JSON.stringify({ answers: [], sessions: [], seen: [], reports: [], ...e }),
});
const not = m => ({
  reportId: 'r',
  itemId: 'q',
  reason: 'rule',
  method: m,
  check: m,
  at: '2026-12-31T10:00Z',
});
for (const metin of [
  'JavaScript: React, Node',
  'Onay = 3 gün, onaylanan=120',
  'Online = evet',
  'one = 1',
  '<form action="x"> etiketi, <style>, <link>',
  '<script>alert(1)</script>',
  'data: text/html',
]) {
  const st = {
    ...state,
    cv: { text: metin, requirements: metin },
    profile: { ...p, title: metin, job: metin },
    examples: [{ ...ornek, title: metin, situation: metin, action: metin, result: metin, source: metin }],
    drafts: { example: { title: metin } },
  };
  assert(A.validateBackup(yedek(st)), metin);
  assert(A.validateBackup(yedek(st, zihin({ errorReviews: { 'r|q': not(metin) } }))), metin);
}
// CV alanlarının türü (1 Ocak 2027): nesne ya da sayı kabul edilince CV ekranı açılmıyordu.
for (const cv of [{ text: { a: 1 } }, { text: 'x', requirements: 5 }, [], 'metin'])
  assert.throws(() => A.validateBackup(yedek({ ...state, cv })), /CV kaydı geçersiz/);
for (const cv of [{}, { text: '' }, { text: 'x', requirements: 'y' }])
  assert(A.validateBackup(yedek({ ...state, cv })));
// Uygulamanın yazdığı alanlar ve HTML olarak basılan atölye kayıtları korunur.
const etkin = '<img src=x onerror=alert(1)>';
for (const [deger, modul] of [
  [{ ...state, examples: [{ ...ornek, id: etkin }] }],
  [{ ...state, examples: [{ ...ornek, date: etkin }] }],
  [{ ...state, dossier: { exampleIds: [etkin], caseKeys: [], includeModules: false } }],
  [state, { 'zp-session-v1': JSON.stringify({ questions: [{ visual: etkin }] }) }],
  [state, { 'zp-previous-session': JSON.stringify({ questions: [{ options: [etkin] }] }) }],
  [state, zihin({ sessions: [{ name: etkin }] })],
  [state, zihin({ reports: [{ overall: {}, domains: [{ id: 'num', total: 1, name: etkin }] }] })],
  [state, zihin({ errorReviews: { 'r|q': { ...not('yöntem'), itemId: etkin } } })],
])
  assert.throws(() => A.validateBackup(yedek(deger, modul)), /etkin HTML/);
assert.throws(() => A.validateBackup({ ...b, values: { ...b.values, 'zp-data-v1': '{"answers":null}' } }));
console.log(
  'PASS: profile validation, Istanbul dates, time budget, latest real report priorities, sparse data, leadership scope, synthetic isolation and safe backup validation.'
);
// CV kontrolü (hoyrat test, 1 Ocak 2027): büyük harfli beceri bulunamıyor, tek harfli "R" her metinde geçiyor görünüyordu.
require('../web/ortak-metin.js'); // globalThis.OrtakMetin
{
  const cv =
    "MICROSOFT EXCEL, SIX SIGMA, Raporlama. Müşteri ilişkileri yönetimi; JavaScript, C++, R&D, ASP.NET.\nSQL’i, Excel'de ve İK'da kullandım. Süreç\n iyileştirmelerinde analiz; Google, e-ticaret. müşterilerimizle görüşme, süreçlerimizin, vardiyamızda, analizlerimizi, Python3, Office365, ISO9001, reports, MySQL";
  for (const w of ['Microsoft Excel', 'Six Sigma', 'six  sigma', 'raporlama', 'Müşteri ilişkileri yönetim', 'musteri iliskileri', 'C++', 'R&D', '.NET', 'SQL', 'İK', 'süreç iyileştirme', 'E-TİCARET', 'müşteri', 'süreç', 'vardiya', 'analiz', 'Python', 'Office', 'ISO', 'report', 'mysql', 'Java'])
    assert.equal(A.inText(cv, w), true, 'CV metninde geçmeli: ' + w);
  for (const w of ['R', 'C', 'Go', 'My', 'Tableau', '(', '', ' ']) assert.equal(A.inText(cv, w), false, 'CV metninde geçmemeli: ' + w);
  assert.equal(A.inText("R, C; R'da model", 'R'), true);
  const t = Date.now();
  A.inText('rapor' + 'na'.repeat(14000) + '9', 'rapor');
  assert.ok(Date.now() - t < 1000, 'uzun metinde arama takılmamalı');
}
