// Plan günleri: yapılan iş yinelenmez, başlangıç ve hedef tarihi plana yansır, son iki gün prova önceliklidir,
// hiç yanıtlanmamış deneme başlangıç denemesinin yerine geçmez.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const dir = process.env.ADAY_WEB_DIR || 'web';
const x = { console, localStorage: { getItem: () => null }, addEventListener() {} };
x.window = x;
x.self = x;
vm.createContext(x);
for (const f of [
  'case-archive-v1',
  'case-data',
  'case-engine',
  'learning-engine',
  'core',
  'preparation-plan',
])
  vm.runInContext(fs.readFileSync(dir + '/' + f + '.js', 'utf8'), x);
const A = x.AA,
  empty = { z: { sessions: [] }, m: {}, r: {}, report: null },
  start = '2026-12-17',
  make = (minutes, over = {}) => ({
    ...A.blank(),
    profile: {
      role: 'analyst',
      title: 'Veri analisti',
      start,
      deadline: '2026-12-27',
      minutes,
      people: false,
      employed: false,
      job: '',
      ...over,
    },
  }),
  ids = rows => Array.from(rows, t => t.id);

// Üç iş bugün işaretlendi: yarın yinelenmez, vaka sıraya girer.
const state = make(90);
for (const t of A.tasks(state, empty, start)) state.checks[t.id] = start;
assert(
  A.tasks(state, empty, start).every(t => t.done),
  'bugünün işaretleri bugün görünür'
);
const tomorrow = ids(A.tasks(state, empty, '2026-12-18'));
assert(!tomorrow.some(id => /^(baseline|preferences|role-)/.test(id)), 'yapılan iş yinelendi: ' + tomorrow);
assert(
  tomorrow.some(id => id.startsWith('case-')),
  'boşalan yere vaka gelmeli: ' + tomorrow
);
// Eski sürüm işaretleri true olarak saklıyordu; onlar da geçmiş sayılır.
assert(
  !ids(A.tasks({ ...make(90), checks: { preferences: true } }, empty, '2026-12-18')).includes('preferences')
);

// Takvim: aynı tek seferlik iş iki güne yazılmaz, kısa günlerde de vakaya yer kalır.
for (const minutes of [15, 30, 45, 60, 90]) {
  const days = A.forecast(make(minutes), empty, start);
  assert.equal(days.length, 7);
  const all = days.flatMap(d => ids(d.rows));
  assert(all.filter(id => id === 'baseline').length <= 1);
  assert(all.filter(id => id === 'orientation').length <= 1);
  assert(all.filter(id => id.startsWith('role-')).length <= 1);
  if (minutes >= 30)
    assert(
      all.some(id => id.startsWith('case-')),
      minutes + ' dk: hiç vaka yok'
    );
  for (const d of days) assert(d.rows.reduce((n, t) => n + t.minutes, 0) <= minutes);
}

// Başlangıç tarihi gelecekteyse plan o gün başlar; hedefi geçmiş planda gün yoktur.
const later = make(45, { start: '2026-12-20' });
assert.equal(A.tasks(later, empty, start).length, 0);
assert.equal(A.forecast(later, empty, start)[0].date, '2026-12-20');
assert.equal(A.forecast(make(45), empty, '2026-12-28').length, 0);

// Görüşmeye bir gün kala: deneyim örneği ve mülakat dosyası; yeni vaka ya da sınav yönergesi değil.
for (const date of ['2026-12-17', '2026-12-18']) {
  const last = ids(A.tasks(make(30, { deadline: '2026-12-18' }), empty, date));
  assert(last[0].startsWith('example-') && last[1].startsWith('dossier-'), 'son gün planı: ' + last);
}

// Boş bırakılan deneme
const blank = { ...empty, z: { sessions: [{ mode: 'exam', total: 6, answered: 0 }] } };
assert.equal(A.tasks(make(60), blank, start)[0].id, 'baseline');
assert(
  !ids(A.tasks(make(60), { ...empty, z: { sessions: [{ mode: 'exam' }] } }, start)).includes('baseline')
);
console.log('PASS: tek seferlik işler, takvim, başlangıç ve hedef tarihi, son iki gün ve boş deneme.');
